// Image sources whose API states the licence itself. An adapter only turns that metadata into
// candidates; whether a candidate may be used is decided in rights.mjs.
import { safeFetch } from "../research/net.mjs";
import { decodeEntities } from "../research/extract.mjs";

const plain = (html) => decodeEntities(String(html ?? "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

async function getJson(url, { deps, signal, retries = 2 }) {
  for (let attempt = 0; ; attempt++) {
    // `deps.fetch` replaces the transport in tests only.
    const res = await (deps?.fetch ?? safeFetch)(url, { maxBytes: 4e6, retries: 2, accept: "application/json", signal }, deps);
    const data = JSON.parse(res.bytes.toString("utf8"));
    if (!data.error) return data;
    const why = String(data.error.info ?? data.error.code ?? data.error);
    // A "too busy" answer arrives as HTTP 200 with an error inside.
    if (attempt >= retries || !/busy|try again|maxlag|ratelimit/i.test(why)) throw Object.assign(new Error(`API trả lỗi: ${why}`), { code: "API_ERROR" });
    await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
  }
}

export function commons({ deps, signal } = {}) {
  return {
    name: "wikimedia-commons",
    async search(query, { limit = 10, width = 1920 } = {}) {
      const url = new URL("https://commons.wikimedia.org/w/api.php");
      url.search = new URLSearchParams({ action: "query", format: "json", formatversion: "2", generator: "search", gsrnamespace: "6", gsrlimit: String(limit), gsrsearch: query, prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: String(width) });
      const pages = (await getJson(url.href, { deps, signal })).query?.pages ?? [];
      return pages.sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).flatMap((p) => {
        const info = p.imageinfo?.[0];
        if (!info) return [];
        const m = Object.fromEntries(Object.entries(info.extmetadata ?? {}).map(([k, v]) => [k, plain(v.value)]));
        return [{
          provider: "wikimedia-commons", title: m.ObjectName || p.title.replace(/^File:/, ""), sourcePage: info.descriptionurl, originalUrl: info.url, downloadUrl: info.thumburl || info.url,
          author: m.Artist ?? "", credit: m.Credit ?? "", license: m.LicenseShortName ?? "", licenseUrl: m.LicenseUrl ?? "", restrictions: m.Restrictions ?? "",
          width: info.width, height: info.height, mime: info.mime, date: m.DateTimeOriginal ?? "",
          description: [p.title, m.ImageDescription, m.Categories?.replaceAll("|", " ; ")].filter(Boolean).join(" ; "),
        }];
      });
    },
  };
}

export function openverse({ deps, signal } = {}) {
  return {
    name: "openverse",
    async search(query, { limit = 10 } = {}) {
      const url = new URL("https://api.openverse.org/v1/images/");
      // The anonymous API allows 20 results a page.
      url.search = new URLSearchParams({ q: query, license: "cc0,pdm,by,by-sa", page_size: String(Math.min(limit, 20)) });
      const results = (await getJson(url.href, { deps, signal })).results ?? [];
      return results.map((r) => ({
        provider: "openverse", title: r.title ?? "", sourcePage: r.foreign_landing_url ?? "", originalUrl: r.url, downloadUrl: r.url,
        author: r.creator ?? "", credit: r.attribution ?? "", license: r.license === "pdm" ? "Public Domain Mark" : r.license === "cc0" ? "CC0" : `CC ${String(r.license ?? "").toUpperCase()} ${r.license_version ?? ""}`.trim(),
        licenseUrl: r.license_url ?? "", restrictions: r.mature ? "mature" : "", width: r.width ?? 0, height: r.height ?? 0, mime: r.filetype ? `image/${r.filetype === "jpg" ? "jpeg" : r.filetype}` : "", date: "",
        // Openverse indexes other sites' claims; the landing page stays the authority.
        aggregator: true, description: [r.title, ...(r.tags ?? []).map((t) => t.name)].join(" ; "),
      }));
    },
  };
}

export function nasa({ deps, signal } = {}) {
  return {
    name: "nasa",
    async search(query, { limit = 10 } = {}) {
      const url = new URL("https://images-api.nasa.gov/search");
      url.search = new URLSearchParams({ q: query, media_type: "image", page_size: String(limit) });
      const items = (await getJson(url.href, { deps, signal })).collection?.items ?? [];
      return items.slice(0, limit).flatMap((item) => {
        const d = item.data?.[0];
        const links = (item.links ?? []).filter((l) => /\.(jpe?g|png)$/i.test(l.href ?? ""));
        const best = ["~large", "~orig", "~medium"].map((s) => links.find((l) => l.href.includes(s))).find(Boolean) ?? links.sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0];
        if (!d || !best) return [];
        const original = links.find((l) => l.href.includes("~orig")) ?? best;
        const author = d.photographer || d.secondary_creator || (d.center ? `NASA/${d.center}` : "NASA");
        const thirdParty = /©|copyright|courtesy of|all rights reserved/i.test(`${d.description} ${d.title} ${author}`) || !/nasa|jpl|esa\/hubble/i.test(`${author} ${d.center}`);
        return [{
          provider: "nasa", title: d.title ?? d.nasa_id, sourcePage: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`, originalUrl: original.href, downloadUrl: best.href,
          author, credit: author, license: thirdParty ? "" : "NASA media (US Government work)", licenseUrl: "https://www.nasa.gov/nasa-brand-center/images-and-media/", restrictions: "",
          width: best.width ?? 0, height: best.height ?? 0, mime: "", date: d.date_created ?? "", description: [d.title, d.description, d.location, ...(d.keywords ?? [])].filter(Boolean).join(" ; "),
        }];
      });
    },
  };
}

export const defaultAdapters = (options) => [commons(options), openverse(options), nasa(options)];
