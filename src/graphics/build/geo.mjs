// Natural Earth GeoJSON → src/assets/geo/world.json (xem SOURCE.md).
// Chạy: node src/graphics/build/geo.mjs <ne_110m…geojson> <ne_50m…geojson>
import { readFileSync, writeFileSync } from "node:fs";

const round = (v) => Math.round(v * 100) / 100;
const area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y; }, 0)) / 2;

function countries(file) {
  return JSON.parse(readFileSync(file, "utf8")).features.map(({ properties: p, geometry: g }) => {
    const iso3 = [p.ISO_A3_EH, p.ADM0_A3].find((v) => v && v !== "-99");
    const rings = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).flatMap((poly) => poly.map((ring) => {
      const out = [];
      for (const [x, y] of ring) { const q = [round(x), round(y)]; if (!out.length || out.at(-1)[0] !== q[0] || out.at(-1)[1] !== q[1]) out.push(q); }
      if (out.length > 1 && out[0][0] === out.at(-1)[0] && out[0][1] === out.at(-1)[1]) out.pop();
      return out;
    })).filter((r) => r.length >= 3).sort((a, b) => area(b) - area(a));
    const xs = rings[0].map((q) => q[0]), ys = rings[0].map((q) => q[1]);
    return { iso3, name: p.NAME_LONG || p.NAME, bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], rings };
  });
}

const [big, fine] = process.argv.slice(2);
if (!big || !fine) throw new Error("cần đường dẫn GeoJSON 110m và 50m");
const main = countries(big), have = new Set(main.map((c) => c.iso3)), seen = new Set();
// Nước không có ở 1:110m (Singapore…): lấy từ 1:50m để còn đánh dấu được vị trí.
const tiny = countries(fine).filter((c) => !have.has(c.iso3) && !seen.has(c.iso3) && seen.add(c.iso3)).map((c) => ({ ...c, tiny: true }));
writeFileSync(new URL("../../assets/geo/world.json", import.meta.url), JSON.stringify({ countries: [...main, ...tiny] }));
console.log(`110m: ${main.length}, thêm từ 50m: ${tiny.length}`, ["VNM", "SGP", "FRA", "NOR", "USA"].map((i) => [i, [...main, ...tiny].find((c) => c.iso3 === i)?.bbox]));
