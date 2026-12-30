// Phong cách: tên preset hoặc bộ token, cùng phép đo tương phản WCAG.
import STYLES from "./styles.js";

export { STYLES };
export const DEFAULT_STYLE = "neutral-professional";

export function resolveStyle(style) {
  if (style && typeof style === "object") {
    const base = STYLES[style.id] ?? STYLES[DEFAULT_STYLE];
    return { ...base, ...style, colors: { ...base.colors, ...style.colors }, type: { ...base.type, ...style.type } };
  }
  return STYLES[style ?? DEFAULT_STYLE] ?? null;
}

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const luminance = (hex) => rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const alpha = (hex, a) => `rgba(${rgb(hex).join(",")},${a})`;
/** Chữ đen hay trắng trên nền `hex`, cái nào rõ hơn. */
export const inkOn = (hex) => (contrast(hex, "#ffffff") >= contrast(hex, "#000000") ? "#ffffff" : "#000000");

export const STYLE_PAIRS = [["text", "bgTop"], ["text", "bgBottom"], ["text", "surface"], ["muted", "bgTop"], ["muted", "bgBottom"], ["muted", "surface"], ["accent", "surface"], ["onAccent", "accent"], ["subtitleText", "subtitleBg"], ["text", "water"]];
