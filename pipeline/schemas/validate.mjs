// The JSON Schema subset the project needs, so no dependency has to be installed. Keywords not
// listed here are ignored; schemas in this folder use only these.
const typeOf = (value) => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value);
const isType = (value, type) =>
  type === "integer" ? Number.isInteger(value) : type === "number" ? Number.isFinite(value) : typeOf(value) === type;
const same = (a, b) => a === b || (typeof a === "object" && typeof b === "object" && JSON.stringify(a) === JSON.stringify(b));

export function validate(schema, data) {
  const errors = [];
  walk(schema, data, "", schema, errors);
  return errors;
}

function walk(schema, data, path, root, errors) {
  const fail = (message, at = path) => errors.push({ path: at || "/", message });
  if (schema === true) return;
  if (schema === false) return fail("không được phép");
  if (schema.$ref) {
    const target = root.$defs?.[schema.$ref.replace("#/$defs/", "")];
    if (!target) return fail(`không tìm thấy ${schema.$ref}`);
    walk(target, data, path, root, errors);
  }
  if (schema.type) {
    const types = [schema.type].flat();
    if (!types.some((t) => isType(data, t))) return fail(`phải là ${types.join("|")}, nhận ${typeOf(data)}`);
  }
  if (schema.enum && !schema.enum.some((v) => same(v, data))) fail(`phải thuộc ${JSON.stringify(schema.enum)}`);
  if (schema.const !== undefined && !same(schema.const, data)) fail(`phải bằng ${JSON.stringify(schema.const)}`);
  if (schema.anyOf) {
    let best = null;
    for (const branch of schema.anyOf) {
      const own = [];
      walk(branch, data, path, root, own);
      if (!own.length) { best = null; break; }
      // Report the branch the author most likely meant: matching discriminator first, then fewest faults.
      const score = own.length + (own.some((e) => e.message.startsWith("phải bằng")) ? 1000 : 0);
      if (!best || score < best.score) best = { score, own };
    }
    if (best) errors.push(...best.own);
  }
  if (typeof data === "string") {
    const length = [...data].length;
    if (schema.minLength !== undefined && length < schema.minLength) fail(`ngắn hơn ${schema.minLength} ký tự`);
    if (schema.maxLength !== undefined && length > schema.maxLength) fail(`dài hơn ${schema.maxLength} ký tự`);
    if (schema.pattern !== undefined && !new RegExp(schema.pattern, "u").test(data)) fail(`không khớp mẫu ${schema.pattern}`);
  }
  if (typeof data === "number") {
    if (schema.minimum !== undefined && data < schema.minimum) fail(`nhỏ hơn ${schema.minimum}`);
    if (schema.maximum !== undefined && data > schema.maximum) fail(`lớn hơn ${schema.maximum}`);
  }
  if (Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) fail(`cần ít nhất ${schema.minItems} phần tử`);
    if (schema.maxItems !== undefined && data.length > schema.maxItems) fail(`tối đa ${schema.maxItems} phần tử`);
    if (schema.items !== undefined) data.forEach((item, i) => walk(schema.items, item, `${path}/${i}`, root, errors));
  }
  if (typeOf(data) === "object") {
    for (const key of schema.required ?? []) if (data[key] === undefined) fail("thiếu trường bắt buộc", `${path}/${key}`);
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) continue;
      const own = schema.properties && Object.hasOwn(schema.properties, key) ? schema.properties[key] : undefined;
      if (own !== undefined) walk(own, value, `${path}/${key}`, root, errors);
      else if (schema.additionalProperties === false) fail("trường không được khai báo", `${path}/${key}`);
      else if (typeof schema.additionalProperties === "object") walk(schema.additionalProperties, value, `${path}/${key}`, root, errors);
    }
  }
}
