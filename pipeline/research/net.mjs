// The only door to the Internet for data. URLs come from search results and web pages, so every
// one is treated as hostile: only public addresses, checked on every hop and connected to exactly
// as checked, with a ceiling on size and time, and nothing of the user's sent along.
import { BlockList, isIP } from "node:net";
import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import zlib from "node:zlib";

export const USER_AGENT = "NTL-2D-Research/4.0 (https://github.com/laivannha0202/NTL-2D-Animation-Engine; no crawling)";
export class NetError extends Error {
  constructor(code, message, detail = {}) { super(message); this.name = "NetError"; this.code = code; Object.assign(this, detail); }
}
const fail = (code, message, detail) => { throw new NetError(code, message, detail); };

const blocked = new BlockList();
for (const [ip, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4], ["168.63.129.16", 32]]) blocked.addSubnet(ip, bits, "ipv4");
// IPv6: only global unicast (2000::/3) is ever public; inside it, documentation, Teredo and 6to4
// tunnels can carry a private IPv4 address.
const global6 = new BlockList();
global6.addSubnet("2000::", 3, "ipv6");
for (const [ip, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]]) blocked.addSubnet(ip, bits, "ipv6");

export function isPublicAddress(address) {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  // IPv4-mapped, loopback, link-local and unique-local addresses all sit outside 2000::/3.
  return family === 6 && !address.includes("%") && global6.check(address, "ipv6") && !blocked.check(address, "ipv6");
}

export function parseUrl(input, base) {
  let url;
  try { url = new URL(input, base); } catch { fail("NET_URL", `Địa chỉ không hợp lệ: ${String(input).slice(0, 200)}`); }
  if (url.protocol !== "http:" && url.protocol !== "https:") fail("NET_SCHEME", `Chỉ cho phép http/https, không phải ${url.protocol}`);
  if (url.username || url.password) fail("NET_BLOCKED", "Địa chỉ chứa tên đăng nhập hoặc mật khẩu.");
  if (url.port && url.port !== "80" && url.port !== "443") fail("NET_BLOCKED", `Cổng ${url.port} không được phép (chỉ 80/443).`);
  url.hash = "";
  return url;
}

const resolveAll = (host) => lookup(host, { all: true, verbatim: true });

/** The address to connect to. One private answer condemns the whole name (DNS rebinding). */
async function vetted(url, resolve) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/(^|\.)(localhost|local|internal|home\.arpa|onion)\.?$/i.test(host)) fail("NET_BLOCKED", `Tên máy nội bộ bị chặn: ${host}`);
  let addresses;
  if (isIP(host)) addresses = [host];
  else {
    try { addresses = (await resolve(host)).map((a) => (typeof a === "string" ? a : a.address)); }
    catch (error) { fail("NET_DNS", `Không phân giải được ${host}: ${error.code ?? error.message}`); }
  }
  if (!addresses?.length) fail("NET_DNS", `Không phân giải được ${host}`);
  const bad = addresses.find((a) => !isPublicAddress(a));
  if (bad) fail("NET_BLOCKED", `${host} trỏ tới địa chỉ không công khai (${bad}).`);
  return { host, address: addresses[0] };
}

const MAGIC = [
  ["application/pdf", "%PDF-"], ["image/png", "\x89PNG\r\n\x1a\n"], ["image/jpeg", "\xff\xd8\xff"], ["image/gif", "GIF8"], ["image/tiff", "II*\0"], ["image/tiff", "MM\0*"],
  ["application/zip", "PK\x03\x04"], ["application/gzip", "\x1f\x8b"], ["application/x-msdownload", "MZ"], ["application/x-elf", "\x7fELF"], ["application/postscript", "%!PS"],
];

/** What the bytes are, whatever the server claims. */
export function sniff(bytes) {
  const head = bytes.subarray(0, 4096).toString("latin1");
  for (const [mime, magic] of MAGIC) if (head.startsWith(magic)) return mime;
  if (head.startsWith("RIFF") && head.slice(8, 12) === "WEBP") return "image/webp";
  if (head.slice(4, 12) === "ftypavif") return "image/avif";
  if (head.includes("\0") && !head.startsWith("\xff\xfe") && !head.startsWith("\xfe\xff")) return "application/octet-stream";
  const text = head.replace(/^\xef\xbb\xbf/, "").trimStart().toLowerCase();
  if (/^(<\?xml[\s\S]*?\?>\s*)?(<!--[\s\S]*?-->\s*)*(<!doctype svg[\s\S]*?>\s*)?<svg[\s>]/.test(text)) return "image/svg+xml";
  if (/^(<!--[\s\S]*?-->\s*)*<(!doctype html|html|head|body|meta|title|script)[\s>]/.test(text)) return "text/html";
  if (/^[[{]/.test(text)) return "application/json";
  return "text/plain";
}

const TEXTUAL = /^(text\/|application\/(json|[a-z.+-]*\+json|xml|[a-z.+-]*\+xml|csv|xhtml\+xml|javascript)$)/;
/** The type to treat the bytes as, or an error when the server's claim and the bytes disagree. */
export function checkMime(declared, bytes) {
  const actual = sniff(bytes);
  if (!declared || declared === "application/octet-stream" || declared === "binary/octet-stream") return actual;
  const textualBytes = actual.startsWith("text/") || actual === "application/json" || actual === "image/svg+xml";
  if (TEXTUAL.test(declared) && declared !== "image/svg+xml") {
    if (!textualBytes) fail("NET_MIME", `Máy chủ khai ${declared} nhưng nội dung là ${actual}.`);
    return declared;
  }
  const same = declared === actual || (declared === "image/jpg" && actual === "image/jpeg") || (declared === "application/x-pdf" && actual === "application/pdf") || (declared === "image/svg+xml" && textualBytes);
  if (!same) fail("NET_MIME", `Máy chủ khai ${declared} nhưng nội dung là ${actual}.`);
  return declared === "image/svg+xml" ? declared : actual;
}

const DECODERS = { gzip: zlib.createGunzip, "x-gzip": zlib.createGunzip, deflate: zlib.createInflate, br: zlib.createBrotliDecompress };

function hop(url, target, { maxBytes, deadline, accept, signal }) {
  return new Promise((ok, no) => {
    const tls = url.protocol === "https:";
    let timer, req;
    const done = (fn, value) => { clearTimeout(timer); signal?.removeEventListener("abort", onAbort); fn(value); };
    const stop = (error) => { req?.destroy(); done(no, error); };
    const onAbort = () => stop(new NetError("NET_ABORTED", "Đã hủy tải."));
    req = (tls ? https : http).request({
      host: target.host, port: target.port, path: `${url.pathname}${url.search}`, method: "GET", agent: false,
      servername: isIP(url.hostname.replace(/^\[|\]$/g, "")) ? "" : url.hostname,
      headers: { host: url.host, "user-agent": USER_AGENT, accept, "accept-encoding": "gzip, deflate, br" },
    }, (res) => {
      const status = res.statusCode, location = res.headers.location;
      if (status >= 300 && status < 400 && location) { req.destroy(); return done(ok, { status, location }); }
      if (status !== 200) {
        const why = status === 401 || status === 402 || status === 403 || status === 451 ? " (cần quyền truy cập hoặc bị giới hạn; không vượt)" : status === 429 ? " (bị giới hạn tần suất)" : "";
        return stop(new NetError("NET_STATUS", `HTTP ${status}${why}: ${url.href}`, { status, retryAfter: Number(res.headers["retry-after"]) || 0 }));
      }
      const tooBig = () => stop(new NetError("NET_TOO_LARGE", `Quá ${maxBytes} byte: ${url.href}`));
      if (Number(res.headers["content-length"]) > maxBytes) return tooBig();
      const encoding = (res.headers["content-encoding"] ?? "identity").toLowerCase();
      if (encoding !== "identity" && !DECODERS[encoding]) return stop(new NetError("NET_ERROR", `Kiểu nén lạ: ${encoding}`));
      const decoder = encoding === "identity" ? null : DECODERS[encoding]();
      const stream = decoder ? res.pipe(decoder) : res;
      const chunks = [];
      // Both the wire and the unpacked size are capped, against compression bombs.
      let wire = 0, size = 0;
      res.on("data", (d) => { if ((wire += d.length) > maxBytes) tooBig(); });
      stream.on("data", (d) => { if ((size += d.length) > maxBytes) return tooBig(); chunks.push(d); });
      stream.on("end", () => done(ok, { status, bytes: Buffer.concat(chunks, size), headers: res.headers }));
      stream.on("error", (e) => stop(new NetError("NET_ERROR", `Tải dở: ${e.message}`)));
      res.on("aborted", () => stop(new NetError("NET_ERROR", `Máy chủ ngắt giữa chừng: ${url.href}`)));
    });
    // One deadline for the whole request: a server that trickles bytes cannot hold it open.
    timer = setTimeout(() => stop(new NetError("NET_TIMEOUT", `Quá thời gian tải: ${url.href}`)), Math.max(1, deadline - Date.now()));
    signal?.addEventListener("abort", onAbort, { once: true });
    req.on("error", (e) => done(no, new NetError("NET_ERROR", `Lỗi mạng ${e.code ?? e.message}: ${url.href}`)));
    req.end();
  });
}

/**
 * GET one public resource. No cookies, no authorisation, no caller headers beyond `accept`.
 * `deps` exists for tests only (never filled from configuration): `resolve` names, and `connect`
 * maps a vetted address to the socket to open. The address checks run either way.
 * @returns {{ url, finalUrl, status, mime, declaredMime, charset, bytes, redirects, requests, retrievedAt, lastModified }}
 */
export async function safeFetch(input, { maxBytes = 5e6, timeoutMs = 20000, maxRedirects = 5, retries = 0, accept = "*/*", signal, onRequest } = {}, deps = {}) {
  const resolve = deps.resolve ?? resolveAll, connect = deps.connect ?? ((address, port) => ({ host: address, port }));
  let requests = 0;
  for (let attempt = 0; ; attempt++) {
    const deadline = Date.now() + timeoutMs;
    try {
      let url = parseUrl(input);
      for (let redirects = 0; ; redirects++) {
        if (signal?.aborted) fail("NET_ABORTED", "Đã hủy tải.");
        const { address } = await vetted(url, resolve);
        onRequest?.(url.href);
        requests++;
        const res = await hop(url, connect(address, Number(url.port) || (url.protocol === "https:" ? 443 : 80)), { maxBytes, deadline, accept, signal });
        if (res.location !== undefined) {
          if (redirects >= maxRedirects) fail("NET_REDIRECT", `Chuyển hướng quá ${maxRedirects} lần: ${input}`);
          const next = parseUrl(res.location, url);
          if (url.protocol === "https:" && next.protocol === "http:") fail("NET_REDIRECT", "Chuyển hướng từ https xuống http bị chặn.");
          url = next;
          continue;
        }
        const [declaredMime = "", ...params] = (res.headers["content-type"] ?? "").toLowerCase().split(";").map((s) => s.trim());
        return {
          url: String(input), finalUrl: url.href, status: res.status, mime: checkMime(declaredMime, res.bytes), declaredMime,
          charset: params.find((p) => p.startsWith("charset="))?.slice(8).replaceAll('"', "") ?? "", bytes: res.bytes, redirects, requests,
          retrievedAt: new Date().toISOString(), lastModified: res.headers["last-modified"] ?? "",
        };
      }
    } catch (error) {
      const passing = error.code === "NET_TIMEOUT" || error.code === "NET_ERROR" || error.status >= 500 || error.status === 429;
      if (!passing || attempt >= retries || error.retryAfter > 10) throw error;
      await new Promise((r) => setTimeout(r, Math.max(error.retryAfter * 1000 || 0, 500 * 2 ** attempt)));
    }
  }
}
