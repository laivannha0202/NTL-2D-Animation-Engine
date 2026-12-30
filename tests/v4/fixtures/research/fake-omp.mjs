// Stands in for `omp -p --mode json`: DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ.
import { writeFileSync } from "node:fs";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const mode = process.env.FAKE_MODE ?? "ok";
if (process.env.FAKE_OUT) writeFileSync(process.env.FAKE_OUT, JSON.stringify({ argv: process.argv.slice(2), input, cwd: process.cwd(), child: process.env.NTL_OMP_CHILD }));

const out = (e) => process.stdout.write(`${JSON.stringify(e)}\n`);
const assistant = (extra = {}) => out({ type: "message_end", message: { role: "assistant", model: "fake-model", provider: "fake", usage: { totalTokens: 100, cost: { total: 0.001 } }, stopReason: "toolUse", ...extra } });
const yielded = (data) => out({ type: "tool_execution_end", toolName: "yield", toolCallId: "y", isError: false, result: { details: { status: "success", data } } });
const search = (response, extra = {}, query = "q1") => {
  out({ type: "tool_execution_start", toolName: "web_search", toolCallId: query, args: { query } });
  out({ type: "tool_execution_end", toolName: "web_search", toolCallId: query, result: { content: [{ type: "text", text: extra.error ?? "[1] x" }], details: { response, ...extra } } });
};
const good = { sources: [{ title: "Nguồn mô phỏng", url: "https://stats.example.gov/kinh-te-2024", snippet: "s" }], provider: "parallel" };

out({ type: "session", version: 3 });
switch (mode) {
  case "ok": assistant(); yielded({ answer: 4 }); break;
  case "nousage": out({ type: "message_end", message: { role: "assistant", stopReason: "toolUse" } }); yielded({ answer: 4 }); break;
  case "badjson": process.stdout.write('{"type":"message_end", đây không phải JSON\nxin chào\n'); break;
  case "stringdata": assistant(); yielded("{answer: 4"); break;
  case "noyield": assistant({ stopReason: "stop" }); break;
  case "missing": assistant(); yielded({ note: "x" }); break;
  case "wrongtype": assistant(); yielded({ answer: "bốn" }); break;
  case "exit": process.stderr.write("boom token=abcdef123456\n"); process.exit(7); break;
  case "schemaexit": assistant(); process.stderr.write("no valid result\n"); process.exit(4); break;
  case "provider": assistant({ stopReason: "error", errorMessage: "500 upstream failed for key sk-abcdefgh12345678" }); process.exit(1); break;
  case "recovered": assistant({ stopReason: "error", errorMessage: "529 overloaded" }); assistant(); yielded({ answer: 4 }); break;
  case "quota": assistant({ stopReason: "error", errorMessage: "You have hit your usage limit (429)" }); process.exit(1); break;
  case "budget": process.stderr.write("max cost reached\n"); process.exit(3); break;
  case "body": assistant(); yielded({ answer: 4, error: "upstream returned 503 inside a 200" }); break;
  case "fallback": out({ type: "retry_fallback_applied", from: "a/x", to: "b/y" }); assistant(); yielded({ answer: 4 }); break;
  case "search": assistant(); search(good); yielded({ answer: 4 }); break;
  case "nosources": assistant(); search({ sources: [], provider: "parallel" }); yielded({ answer: 4 }); break;
  case "nosearch": assistant(); yielded({ answer: 4 }); break;
  case "searcherror": assistant(); search({ sources: [], provider: "none" }, { error: "Error: All web search providers failed" }); yielded({ answer: 4 }); break;
  case "searchquota": assistant(); search({ sources: [], provider: "none" }, { error: "Error: rate limit exceeded" }); yielded({ answer: 4 }); break;
  case "otherengine": assistant(); search({ ...good, provider: "duckduckgo" }); yielded({ answer: 4 }); break;
  case "hang": setInterval(() => {}, 1000); break;
  default: process.exit(9);
}
