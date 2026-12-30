// Recalculates a claim's `calculation` over dataset cells. A parser of its own: the text comes
// from a model or a web page, so it is never run as code.
//   pp([ds-001:2020], [ds-001:2025])    pct(a, b)    cagr(a, b, years)    sum([d:x], [d:y]) / 2
import { cagr, percentChange, percentagePoints, ratio, sum } from "./numbers.mjs";

const FUNCTIONS = {
  sum: { run: (...v) => sum(v) }, avg: { run: (...v) => sum(v) / v.length }, min: { run: Math.min }, max: { run: Math.max },
  abs: { args: 1, run: Math.abs }, ratio: { args: 2, run: ratio }, diff: { args: 2, run: (a, b) => b - a },
  pct: { args: 2, run: percentChange }, pp: { args: 2, run: percentagePoints }, cagr: { args: 3, run: cagr },
};
const TOKEN = /\s*(\[[^\]:]+:[^\]]+\]|\d+(?:\.\d+)?|[a-z]+|[()+\-*/,])/y;

export function evaluate(expression, datasets = []) {
  const text = String(expression);
  if (text.length > 500) throw new Error("phép tính quá dài");
  const tokens = [], refs = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.trimEnd().length) {
    const at = TOKEN.lastIndex, m = TOKEN.exec(text);
    if (!m) throw new Error(`ký tự không hợp lệ trong phép tính tại vị trí ${at}`);
    tokens.push(m[1]);
  }
  let i = 0, depth = 0;
  const take = (want) => {
    if (tokens[i] !== want) throw new Error(`phép tính thiếu "${want}"`);
    i++;
  };
  const cell = (token) => {
    const [datasetId, rowId] = token.slice(1, -1).split(":").map((s) => s.trim());
    const value = datasets.find((d) => d.datasetId === datasetId)?.rows.find((r) => r.id === rowId)?.value;
    if (!Number.isFinite(value)) throw new Error(`thiếu số liệu ${datasetId}:${rowId}`);
    refs.push({ datasetId, rowId });
    return value;
  };
  const factor = () => {
    if (++depth > 40) throw new Error("phép tính lồng quá sâu");
    const token = tokens[i++];
    let value;
    if (token === "-") value = -factor();
    else if (token === "(") { value = expr(); take(")"); }
    else if (token?.startsWith("[")) value = cell(token);
    else if (/^\d/.test(token ?? "")) value = Number(token);
    else if (Object.hasOwn(FUNCTIONS, token ?? "")) {
      const fn = FUNCTIONS[token], args = [];
      take("(");
      do args.push(expr()); while (tokens[i] === "," && ++i);
      take(")");
      if (fn.args && args.length !== fn.args) throw new Error(`${token} cần ${fn.args} đối số`);
      value = fn.run(...args);
    } else throw new Error(`phép tính sai tại "${token ?? "cuối"}"`);
    depth--;
    return value;
  };
  const term = () => {
    let value = factor();
    while (tokens[i] === "*" || tokens[i] === "/") value = tokens[i++] === "*" ? value * factor() : value / factor();
    return value;
  };
  const expr = () => {
    let value = term();
    while (tokens[i] === "+" || tokens[i] === "-") value = tokens[i++] === "+" ? value + term() : value - term();
    return value;
  };
  const value = expr();
  if (i !== tokens.length) throw new Error(`phép tính thừa "${tokens[i]}"`);
  if (!Number.isFinite(value)) throw new Error("phép tính không cho ra số (chia cho 0?)");
  return { value, refs };
}
