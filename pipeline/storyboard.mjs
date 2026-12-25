// Generates the shot list, timeline, storyboard document and boards from
// episodes/<id>/storyboard.js, plus the animatic's scene files.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, config, tools, run } from "./env.mjs";
import { openRenderer } from "./chrome.mjs";
import { loadEpisode } from "./episode.mjs";

export async function storyboard(id) {
  const dir = join(ROOT, "episodes", id), animaticDir = join(ROOT, "episodes", `${id}-animatic`);
  const { SCENES, EPISODE, timeline } = await import(pathToFileURL(join(dir, "storyboard.js")).href);
  const shots = timeline();
  const code = EPISODE.code;
  const total = shots.at(-1).end;
  const write = (name, text) => writeFileSync(join(dir, name), text.endsWith("\n") ? text : `${text}\n`);
  const describe = (items, f) => items.map(f).join("; ") || "—";
  const positions = (s) => describe(s.actors, ([who, x, o]) => `${who.toUpperCase()} x=${x}${o.to !== undefined ? `→${o.to}` : ""}`);
  const faces = (s) => describe(s.actors, ([who, , o]) => `${who.toUpperCase()}: ${o.face ?? "normal"}`);
  const transition = (s) => s.out ?? s.in ?? "cắt";

  const list = shots.map((s) => ({
    shotId: s.id, sceneId: s.scene, start: s.start, end: s.end, duration: s.dur, cameraAngle: s.size, cameraMovement: s.move ?? (s.to ? "Đẩy/lia chậm" : "Giữ, đẩy rất nhẹ"),
    camera: { from: s.cam, to: s.to ?? null }, characterPositions: positions(s), characterActions: s.action, facialExpressions: faces(s), background: s.env,
    props: s.props.map((p) => p[0]), lighting: s.light, soundCues: s.sfx, transition: transition(s), animationNotes: s.anim,
    ...(s.purpose && { purpose: s.purpose, gaze: s.gaze, secondaryAction: s.secondary, comedyBeat: s.beat }),
  }));
  write(`${code}_SHOT_LIST.json`, JSON.stringify(list, null, 2));
  write(`${code}_TIMELINE.json`, JSON.stringify({
    episode: code, fps: config.fps, duration: total, frames: Math.round(total * config.fps),
    scenes: SCENES.map((scene) => {
      const own = shots.filter((s) => s.scene === scene.id);
      return { id: scene.id, name: scene.name, start: own[0].start, end: own.at(-1).end, music: scene.music, ambience: scene.ambience, shots: own.map((s) => s.id), ...(scene.built && { animated: scene.built }) };
    }),
  }, null, 2));
  write(`${code}_STORYBOARD.md`, [
    `# ${code} – ${EPISODE.title} (${EPISODE.titleVi}) — Storyboard`,
    "", `${EPISODE.series}. ${shots.length} shot, ${total} giây. Sinh từ \`storyboard.js\` bằng \`npm run storyboard -- ${id}\`; không sửa tay.`,
    ...SCENES.flatMap((scene, n) => [
      "", `## ${scene.id.toUpperCase()} – ${scene.name}`, "",
      `Ánh sáng: ${scene.light}. Nhạc: ${scene.music}.`, "",
      `![Bảng storyboard trang ${Math.floor(n / 4) + 1}](storyboard/board-${Math.floor(n / 4) + 1}.png)`, "",
      "| Shot | Thời gian | Cỡ cảnh | Hành động | Ghi chú diễn hoạt | Âm thanh |", "|---|---|---|---|---|---|",
      ...shots.filter((s) => s.scene === scene.id).map((s) => `| ${s.id} | ${s.start}–${s.end} | ${s.size} | ${s.action} | ${s.anim} | ${s.sfx.join(", ")} |`),
    ]),
  ].join("\n"));

  mkdirSync(join(animaticDir, "scenes"), { recursive: true });
  for (const scene of SCENES) writeFileSync(join(animaticDir, "scenes", `${scene.id}.js`), `import { animatic } from "../../../src/story/animatic.js";\nimport * as board from "../../${id}/storyboard.js";\nexport default animatic(board, "${scene.id}");\n`);
  writeFileSync(join(animaticDir, "episode.json"), `${JSON.stringify({ title: `${code} animatic`, scenes: SCENES.map((s) => s.id) }, null, 2)}\n`);

  // Boards: the middle frame of every shot, four scenes to a page.
  const out = join(dir, "storyboard"), work = join(ROOT, "cache", "storyboard");
  rmSync(out, { recursive: true, force: true });
  rmSync(work, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const renderer = await openRenderer();
  const pages = [];
  try {
    for (const [n, scene] of SCENES.entries()) {
      const page = Math.floor(n / 4);
      pages[page] ??= [];
      await renderer.load(join(animaticDir, "scenes", `${scene.id}.js`), 960, 540, config.fps);
      for (const shot of shots.filter((s) => s.scene === scene.id)) {
        mkdirSync(join(work, String(page)), { recursive: true });
        const file = join(work, String(page), `${String(pages[page].length).padStart(3, "0")}.png`);
        // Past the opening iris, before the closing wipe.
        writeFileSync(file, await renderer.frame(Math.round((shot.local + Math.max(shot.dur * 0.6, 0.7)) * config.fps)));
        pages[page].push(file);
      }
    }
  } finally {
    await renderer.close();
  }
  for (const [i, files] of pages.entries()) {
    const file = join(out, `board-${i + 1}.png`);
    if (files.length === 1) copyFileSync(files[0], file);
    else await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", join(work, String(i), "%03d.png"), "-vf", `scale=640:-1,tile=3x${Math.ceil(files.length / 3)}:padding=6:color=white`, "-frames:v", "1", file]);
  }
  rmSync(work, { recursive: true, force: true });
  // Final boards need the built scenes and one action line per shot.
  const built = existsSync(join(dir, "shot-notes.json")) ? await finalBoards(id, code) : null;
  return { dir, shots: shots.length, seconds: total, pages: pages.length, ...(built && { final: built }) };
}

// Final shot list, storyboard and boards, read from the built scenes themselves.
// `shot-notes.json` holds one line of action per shot, in scene order.
async function finalBoards(id, code) {
  // The end card is the same for every episode, so it is not part of the boards.
  const episode = await loadEpisode(id, config.fps, { endcard: false }), dir = episode.dir;
  const notes = JSON.parse(readFileSync(join(dir, "shot-notes.json"), "utf8"));
  const out = join(dir, "storyboard-final"), work = join(ROOT, "cache", "storyboard-final");
  rmSync(out, { recursive: true, force: true });
  rmSync(work, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  mkdirSync(work, { recursive: true });
  const round = (v) => Math.round(v * 100) / 100;
  const rounded = (view) => Object.fromEntries(Object.entries(view).map(([k, v]) => [k, round(v)]));

  const list = [], files = [], formats = [["landscape", 640, 360], ["portrait", 360, 640]];
  for (const { name, scene, start } of episode.scenes) {
    const text = notes[name];
    if (text?.length !== scene.shots.length) throw new Error(`${name}: shot-notes.json needs ${scene.shots.length} lines`);
    for (const [i, shot] of scene.shots.entries()) {
      const end = scene.shots[i + 1]?.t ?? scene.duration, mid = shot.t + (end - shot.t) * 0.6;
      const at = start / config.fps;
      list.push({
        shotId: `${name.slice(0, 3)}-${String(i + 1).padStart(2, "0")}`, sceneId: name,
        start: round(at + shot.t), end: round(at + end), duration: round(end - shot.t), action: text[i],
        camera: { from: rounded(scene.camera(shot.t)), to: rounded(scene.camera(end - 0.05)) },
        verticalCamera: { from: rounded(scene.vertical(shot.t)), to: rounded(scene.vertical(end - 0.05)) },
        onScreen: scene.subjects(mid, false).map((s) => s.name),
        soundCues: [...new Set(scene.sfx.filter(([t]) => t >= shot.t && t < end).map(([, sound]) => sound))],
        boardFrame: Math.round((at + Math.min(Math.max(mid, 0.7), scene.duration - 0.05)) * config.fps),
        local: Math.min(Math.max(mid, 0.7), scene.duration - 0.05),
      });
    }
  }
  for (const [format, width, height] of formats) {
    const renderer = await openRenderer();
    try {
      for (const { name, path } of episode.scenes) {
        await renderer.load(path, width, height, config.fps);
        for (const shot of list.filter((s) => s.sceneId === name)) {
          writeFileSync(join(work, `${format}-${String(list.indexOf(shot)).padStart(3, "0")}.png`), await renderer.frame(Math.round(shot.local * config.fps)));
        }
      }
    } finally {
      await renderer.close();
    }
    const columns = format === "landscape" ? 4 : 8, rows = format === "landscape" ? 6 : 3, per = columns * rows;
    for (let page = 0; page * per < list.length; page++) {
      const file = join(out, `board-${format}-${page + 1}.png`);
      await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-start_number", String(page * per), "-i", join(work, `${format}-%03d.png`),
        "-vf", `scale=${width / 2 * (format === "landscape" ? 1 : 0.8)}:-1,tile=${columns}x${rows}:padding=6:color=white`, "-frames:v", "1", file]);
      files.push(file);
    }
  }
  rmSync(work, { recursive: true, force: true });

  const shots = list.map(({ local, boardFrame, ...shot }) => shot);
  writeFileSync(join(dir, `${code}_FINAL_SHOT_LIST.json`), `${JSON.stringify(shots, null, 2)}\n`);
  writeFileSync(join(dir, `${code}_FINAL_STORYBOARD.md`), [
    `# ${code} – ${episode.title} — Storyboard bản dựng`,
    "", `${shots.length} shot, ${episode.frames / config.fps} giây. Sinh từ các scene đã dựng bằng \`npm run storyboard -- ${id}\`; không sửa tay.`,
    "", ...files.map((f) => `![${f.slice(out.length + 1)}](storyboard-final/${f.slice(out.length + 1)})`),
    "", "| Shot | Thời gian (s) | Hành động | Trên hình | Âm thanh |", "|---|---|---|---|---|",
    ...shots.map((s) => `| ${s.shotId} | ${s.start}–${s.end} | ${s.action} | ${s.onScreen.join(", ") || "—"} | ${s.soundCues.join(", ") || "—"} |`),
    "",
  ].join("\n"));
  return { shots: shots.length, seconds: episode.frames / config.fps, boards: files.length };
}
