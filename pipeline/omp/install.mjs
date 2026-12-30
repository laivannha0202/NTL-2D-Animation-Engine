// `.omp/` is ignored by git, so the slash command is kept in templates/ and copied in. A file the
// user has changed is theirs: it is reported, never overwritten.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "../env.mjs";

export const TEMPLATE = join(ROOT, "templates", "omp", "thegioi.md");
const same = (a, b) => a.replace(/\r\n/g, "\n") === b.replace(/\r\n/g, "\n");

/** `{ status: "installed" | "unchanged" | "conflict", path }`; `root` is the project to install into. */
export function installCommand({ root = ROOT, template = TEMPLATE } = {}) {
  const path = join(root, ".omp", "commands", "thegioi.md"), wanted = readFileSync(template, "utf8");
  if (existsSync(path)) return { status: same(readFileSync(path, "utf8"), wanted) ? "unchanged" : "conflict", path };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, wanted, { flag: "wx" });
  return { status: "installed", path };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const r = installCommand();
  console.log({ installed: `Đã cài lệnh /thegioi: ${r.path}`, unchanged: `Lệnh /thegioi đã đúng: ${r.path}`, conflict: `${r.path} khác bản mẫu nên được giữ nguyên. So sánh với templates/omp/thegioi.md rồi xóa nếu muốn cài lại.` }[r.status]);
  process.exitCode = r.status === "conflict" ? 1 : 0;
}
