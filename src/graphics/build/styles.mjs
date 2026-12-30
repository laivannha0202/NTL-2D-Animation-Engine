// config/styles/*.json → src/graphics/styles.js, vì src/ không được đọc file lúc vẽ.
// Chạy: node src/graphics/build/styles.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const dir = new URL("../../../config/styles/", import.meta.url);
const all = readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
writeFileSync(new URL("../styles.js", import.meta.url), `// Sinh bởi build/styles.mjs từ config/styles; không sửa tay.\nexport default ${JSON.stringify(Object.fromEntries(all.map((s) => [s.id, s])))};\n`);
console.log(`${all.length} phong cách`);
