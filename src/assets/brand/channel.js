// The channel's own artwork for the end card: name, round logo and three hand-drawn icons.
// Nothing here imitates a platform's buttons or logo: no pills, no red, no play sign.
import { blob, oval, stroke, taper } from "../../engine/rig.js";
import { INK } from "../characters/toon.js";

export const CHANNEL = ["Thung Lũng", "Hạt Dẻ"];
const BROWN = "#9a5b33", TEAL = "#2f8d7f", CREAM = "#fff3dc", CARAMEL = "#d79a5f", CORAL = "#e58a6d";
const FONT = "'Segoe UI', sans-serif";

// The browser draws the picture; Node only reads the scene's timing.
const picture = typeof Image === "undefined" ? null : new Image();
if (picture) {
  picture.src = new URL("./thung-lung-hat-de-logo.png", import.meta.url).href;
  await picture.decode();
}

// Colour on white on ink, so Vietnamese marks stay apart from their letters.
function lettering(c, text, x, y, size, color, { align = "center", rim = 0.13 } = {}) {
  c.font = `900 ${size}px ${FONT}`;
  c.textAlign = align; c.textBaseline = "alphabetic"; c.lineJoin = "round";
  c.lineWidth = size * (rim + 0.06); c.strokeStyle = INK; c.strokeText(text, x, y);
  c.lineWidth = size * rim; c.strokeStyle = "#fff"; c.strokeText(text, x, y);
  c.fillStyle = color; c.fillText(text, x, y);
}

/** Channel name centred on (x, y), on one line or stacked. */
export function channelName(c, x, y, size, { stacked = false, scale = 1 } = {}) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  if (stacked) CHANNEL.forEach((line, i) => lettering(c, line, 0, size * (i * 1.12 - 0.2), size, [BROWN, TEAL][i]));
  else {
    c.font = `900 ${size}px ${FONT}`;
    const gap = size * 0.28, widths = CHANNEL.map((line) => c.measureText(line).width);
    let at = -(widths[0] + gap + widths[1]) / 2;
    CHANNEL.forEach((line, i) => { lettering(c, line, at, size * 0.35, size, [BROWN, TEAL][i], { align: "left" }); at += widths[i] + gap; });
  }
  c.restore();
}

/** The round channel logo, `r` px in radius. */
export function channelLogo(c, x, y, r) {
  blob(c, oval(x, y, r + 7, r + 7), "#fff", { ink: INK, line: 5, shade: false });
  c.drawImage(picture, x - r, y - r, r * 2, r * 2);
}

const badge = (c) => blob(c, oval(0, 0, 80, 80), CREAM, { ink: INK, line: 6, size: 150 });

const GLYPHS = {
  // A bear's thumb: round paw, teal cuff like BRUNO's scarf.
  like(c) {
    badge(c);
    taper(c, [[-4, 8], [-6, -22], [12, -46]], (u) => 17 - 3 * u, CARAMEL, { ink: INK });
    blob(c, (g) => g.roundRect(-26, -10, 66, 54, 22), CARAMEL, { ink: INK, size: 50 });
    for (const y of [8, 25]) stroke(c, [[14, y], [37, y]], INK, 5);
    blob(c, (g) => g.roundRect(-52, -8, 27, 50, 9), "#48a99a", { ink: INK, size: 26 });
  },
  subscribe: (c) => channelLogo(c, 0, 0, 73),
  // An arrow swinging up and away.
  share(c) {
    badge(c);
    const swing = [[-42, 36], [-34, -16], [10, -14]];
    taper(c, swing, () => 11, CORAL, { ink: INK });
    blob(c, (g) => { g.moveTo(6, -46); g.lineTo(50, -13); g.lineTo(8, 20); g.closePath(); }, CORAL, { ink: INK, size: 40 });
    taper(c, swing, () => 8, CORAL, { ink: INK, line: 0 });
  },
};

export const ICONS = { like: "Thích", subscribe: "Đăng ký", share: "Chia sẻ" };

/** Icon `id`, `r` px in radius. */
export function icon(c, id, x, y, r, { rot = 0, scale = 1 } = {}) {
  if (scale <= 0) return;
  c.save(); c.translate(x, y); c.rotate(rot); c.scale((r / 80) * scale, (r / 80) * scale);
  GLYPHS[id](c);
  c.restore();
}

export const iconLabel = (c, id, x, y, size) => lettering(c, ICONS[id], x, y, size, INK, { rim: 0.2 });

/** Chunky arrow centred on (x, y); `angle` 0 points right. */
export function pointer(c, x, y, angle, size = 1) {
  c.save(); c.translate(x, y); c.rotate(angle); c.scale(size, size);
  blob(c, (g) => { g.moveTo(-40, -15); g.lineTo(2, -15); g.lineTo(2, -38); g.lineTo(44, 0); g.lineTo(2, 38); g.lineTo(2, 15); g.lineTo(-40, 15); g.closePath(); }, "#f3c969", { ink: INK, size: 40 });
  c.restore();
}
