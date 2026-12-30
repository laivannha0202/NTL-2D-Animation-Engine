// Minimal Chrome DevTools Protocol client over pipes: no npm dependency, no open TCP port.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, config, tools, lowPriority, track } from "./env.mjs";

const TIMEOUT = config.timeouts.browser * 1000;

export async function openRenderer() {
  const profile = mkdtempSync(join(tmpdir(), "anim-chrome-")), forget = track(profile);
  const child = lowPriority(spawn(tools().chrome, [
    "--headless=new", "--remote-debugging-pipe", `--user-data-dir=${profile}`,
    "--allow-file-access-from-files", // ES modules over file://
    "--host-resolver-rules=MAP * ~NOTFOUND", "--disable-background-networking", // the renderer never needs the network
    "--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-extensions",
    "--disable-component-update", "--force-color-profile=srgb", "--mute-audio",
    "about:blank",
  ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"], windowsHide: true }));

  const pending = new Map(), errors = [];
  let id = 0, buffer = [], dead = null;
  const die = (error) => {
    dead ??= error;
    for (const p of pending.values()) p.fail(dead);
    pending.clear();
  };
  child.on("error", die);
  child.on("exit", (code) => die(new Error(`Chrome exited (${code})`)));
  child.stdio[3].on("error", die);
  child.stdio[4].on("data", (chunk) => {
    let start = 0, end;
    while ((end = chunk.indexOf(0, start)) !== -1) {
      buffer.push(chunk.subarray(start, end));
      const msg = JSON.parse(Buffer.concat(buffer).toString("utf8"));
      buffer = [];
      start = end + 1;
      if (msg.id) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? p?.fail(new Error(msg.error.message)) : p?.ok(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
      }
    }
    if (start < chunk.length) buffer.push(chunk.subarray(start));
  });

  const send = (method, params = {}, sessionId) =>
    new Promise((ok, fail) => {
      if (dead) return fail(dead);
      // A hung browser is as dead as a crashed one: fail everything and kill it.
      const timer = setTimeout(() => {
        die(new Error(`Chrome timed out on ${method}`));
        child.kill("SIGKILL");
      }, TIMEOUT);
      pending.set(++id, {
        ok: (value) => { clearTimeout(timer); ok(value); },
        fail: (error) => { clearTimeout(timer); fail(error); },
      });
      child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });

  const close = async () => {
    if (child.pid !== undefined && child.exitCode === null && child.signalCode === null) {
      const exited = new Promise((ok) => child.once("exit", ok));
      if (dead) child.kill("SIGKILL");
      else send("Browser.close").catch(() => {});
      const timer = setTimeout(() => child.kill("SIGKILL"), config.timeouts.close * 1000);
      await exited;
      clearTimeout(timer);
    }
    // Chrome can hold profile files briefly after exit.
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    forget();
  };

  try {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Runtime.enable", {}, sessionId);
    await send("Page.navigate", { url: pathToFileURL(join(ROOT, "src", "player.html")).href }, sessionId);

    const evaluate = async (expression) => {
      const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const deadline = Date.now() + 20000;
    while (!(await evaluate("window.ready === true").catch(() => false))) {
      if (dead || Date.now() > deadline) throw dead ?? new Error(`render page did not load: ${errors.join("; ")}`);
      await new Promise((ok) => setTimeout(ok, 50));
    }
    return {
      get dead() { return Boolean(dead); },
      evaluate,
      // `extra`: { previous: path of the scene a dissolve comes from, tuning, previousTuning:
      // camera corrections of either, render: settings of modes.js for a 2.5D picture,
      // data, previousData: what a module with `fromData` builds its scene from }.
      load: (file, width, height, fps, { previous, tuning, previousTuning, render, data, previousData } = {}) =>
        evaluate(`window.loadScene(${JSON.stringify(pathToFileURL(file).href)}, ${width}, ${height}, ${fps}, ${JSON.stringify({ previous: previous && pathToFileURL(previous).href, tuning, previousTuning, render, data, previousData })})`),
      gaps: (i) => evaluate(`window.gaps(${i})`),
      timeFrames: (list) => evaluate(`window.timeFrames(${JSON.stringify(list)})`),
      frame: async (i, type = "png") => Buffer.from(await evaluate(`window.frame(${i}, "${type}")`), "base64"),
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}
