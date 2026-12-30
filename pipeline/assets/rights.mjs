// May this picture be used, and is it the picture that was asked for. Anything not plainly on the
// allow list is refused; metadata that says nothing counts against the candidate.

/** `{ rightsStatus: "APPROVED" | "NEEDS_REVIEW" | "REJECTED", licenseId, conditions, reasons }` */
export function evaluateRights(c) {
  const name = String(c.license ?? "").trim(), url = String(c.licenseUrl ?? "");
  const text = `${name} ${url}`.toLowerCase();
  const out = (rightsStatus, licenseId, reasons = [], conditions = []) => ({ rightsStatus, licenseId, reasons, conditions });
  if (!name) return out("REJECTED", "", ["không có thông tin giấy phép"]);
  if (/\bnc\b|-nc[-/ ]|noncommercial|non-commercial/.test(text)) return out("REJECTED", name, ["cấm dùng thương mại (NC)"]);
  if (/\bnd\b|-nd[-/ ]|noderiv|no derivative/.test(text)) return out("REJECTED", name, ["cấm chỉnh sửa (ND)"]);
  if (/fair use|all rights reserved|non-free|copyrighted free use provided/.test(text)) return out("REJECTED", name, ["giấy phép không tự do"]);

  let licenseId = null;
  const by = /^cc[ -]?by(-sa|[ -]sa)?[ -]?(\d\.\d)?/i.exec(name);
  if (/^cc[ -]?(0|zero)\b/i.test(name)) licenseId = "CC0-1.0";
  else if (by) licenseId = `CC-BY${by[1] ? "-SA" : ""}${by[2] ? `-${by[2]}` : ""}`;
  else if (/^(public domain|pd)\b/i.test(name)) licenseId = "PD";
  else if (c.provider === "nasa" && /^NASA media/.test(name)) licenseId = "NASA-PD-USGov";
  if (!licenseId) return out("REJECTED", name, [`giấy phép "${name}" không nằm trong danh sách cho phép`]);

  const conditions = [], reasons = [];
  if (licenseId.startsWith("CC-BY")) {
    conditions.push("ghi công tác giả, giấy phép và liên kết; nêu rõ đã chỉnh sửa");
    if (licenseId.startsWith("CC-BY-SA")) conditions.push("bản phái sinh của ảnh phải phát hành cùng giấy phép (SA)");
    if (!c.author) reasons.push("thiếu tên tác giả để ghi công");
    if (!/creativecommons\.org\/licenses\//.test(url)) reasons.push("thiếu liên kết giấy phép CC");
  }
  if (licenseId === "NASA-PD-USGov") conditions.push("không dùng logo NASA, không ngụ ý NASA bảo trợ; người nhận diện được cần quyền riêng", "ghi nguồn NASA");
  if (/trademark|personality|insignia|currency|fop|de minimis|mature/i.test(c.restrictions ?? "")) reasons.push(`có hạn chế khác: ${c.restrictions}`);
  if (c.aggregator && licenseId !== "CC0-1.0") conditions.push("giấy phép lấy qua trang tổng hợp: đối chiếu trang gốc khi duyệt");
  return out(reasons.length ? "NEEDS_REVIEW" : "APPROVED", licenseId, reasons, conditions);
}

export const fold = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();
const has = (text, phrase) => new RegExp(`(?<![\\p{L}\\p{N}])${fold(phrase).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").test(text);
export const yearOf = (s) => Number(/(?<!\d)(1[5-9]\d\d|20\d\d)(?!\d)/.exec(String(s ?? ""))?.[1]) || null;

/**
 * Subject, place and time against the need, judged from the source's own description (the pixels
 * are not looked at). `need`: { subject, keywords?, location?, locationAliases?, year? | period: { from, to } }
 * @returns {{ code, reason } | null}
 */
export function checkNeed(c, need) {
  const text = fold(`${c.title} ; ${c.description}`);
  const words = (need.keywords?.length ? need.keywords : [need.subject]).filter(Boolean);
  if (words.length && !words.some((w) => has(text, w))) return { code: "wrong-subject", reason: `mô tả không nhắc tới ${words.join(" / ")}` };
  if (need.location && ![need.location, ...(need.locationAliases ?? [])].some((w) => has(text, w))) return { code: "wrong-place", reason: `không có dấu hiệu ảnh chụp ở ${need.location}` };
  const period = need.period ?? (need.year ? { from: need.year, to: need.year } : null);
  if (period) {
    const year = yearOf(c.date);
    if (!year) return { code: "date-unknown", reason: "cảnh cần đúng thời gian nhưng ảnh không ghi ngày chụp" };
    if (year < period.from || year > period.to) return { code: "wrong-year", reason: `ảnh năm ${year}, cần ${period.from}–${period.to}` };
  }
  return null;
}
