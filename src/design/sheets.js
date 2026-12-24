// Model sheets and the approval board, drawn by the normal render page (`npm run design`).
// globalThis.DESIGN_SHEET selects "lineup" or a character id.
import { draw, EXPRESSIONS, INK } from "../assets/characters/toon.js";
import { view, stroke } from "../engine/rig.js";
import { CAST, SERIES } from "../assets/characters/cast.js";
import { SETS } from "../assets/environments/sets.js";
import * as furniture from "../assets/props/furniture.js";
import * as story from "../assets/props/story.js";
import * as outdoor from "../assets/props/outdoor.js";

const SIZE = { width: 2400, height: 1800 };
const UNIT = 3.6; // px per height unit at scale 1
const PAPER = "#fbf6ec", PANEL = "#f3ead9", RULE = "#d9ccb4";

function text(c, value, x, y, size = 26, { align = "center", weight = 600, color = INK } = {}) {
  c.font = `${weight} ${size}px 'Segoe UI', sans-serif`;
  c.textAlign = align; c.textBaseline = "alphabetic"; c.fillStyle = color;
  c.fillText(value, x, y);
}

function panel(c, x, y, w, h, title) {
  c.beginPath(); c.roundRect(x, y, w, h, 18); c.fillStyle = PANEL; c.fill();
  if (title) text(c, title, x + 20, y + 34, 24, { align: "left", weight: 800 });
}

const floor = (c, x0, x1, y) => stroke(c, [[x0, y], [x1, y]], RULE, 4);

function shadow(c, x, y, rx) {
  c.beginPath(); c.ellipse(x, y + 2, rx, rx * 0.13, 0, 0, Math.PI * 2);
  c.fillStyle = "rgba(80,50,40,0.14)"; c.fill();
}

function ruler(c, x, x1, ground, scale, max) {
  for (let u = 0; u <= max; u += 25) {
    const y = ground - u * UNIT * scale;
    if (y < 140) break;
    stroke(c, [[x, y], [x1, y]], u ? "#e6dcc8" : RULE, u === 100 ? 4 : 2);
    text(c, String(u), x - 8, y + 7, 20, { align: "right", color: "#8a7a6a" });
  }
}

function swatches(c, palette, x, y, size = 44, gap = 56) {
  palette.forEach(([hex, use], i) => {
    c.beginPath(); c.roundRect(x, y + i * gap, size, size, 10);
    c.fillStyle = hex; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    text(c, `${hex.toUpperCase()}  ${use}`, x + size + 16, y + i * gap + size * 0.68, 22, { align: "left" });
  });
}

// Opaque-pixel bounds of one part rendered on its own, for the exploded view.
const PART_W = 900, PART_H = 800;
const layer = new OffscreenCanvas(PART_W, PART_H);
const lc = layer.getContext("2d", { willReadFrequently: true });

function exploded(c, ch, x, y, cellW, cellH, perRow) {
  let n = 0;
  for (const part of ch.parts) {
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.clearRect(0, 0, PART_W, PART_H);
    draw(lc, ch, { x: PART_W / 2, y: PART_H - 150, only: part.name });
    const data = lc.getImageData(0, 0, PART_W, PART_H).data;
    let left = PART_W, right = 0, top = PART_H, bottom = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (!data[i]) continue;
      const px = ((i - 3) / 4) % PART_W, py = Math.floor((i - 3) / 4 / PART_W);
      if (px < left) left = px;
      if (px > right) right = px;
      if (py < top) top = py;
      if (py > bottom) bottom = py;
    }
    // Parts that are only drawn for a pose or an expression have no neutral pixels.
    if (right < left) continue;
    const cx = x + (n % perRow) * cellW, cy = y + Math.floor(n / perRow) * cellH;
    const w = right - left + 1, h = bottom - top + 1;
    const k = Math.min(1, (cellW - 24) / w, (cellH - 44) / h);
    const dx = cx + (cellW - w * k) / 2, dy = cy + (cellH - 30 - h * k) / 2;
    c.drawImage(layer, left, top, w, h, dx, dy, w * k, h * k);
    const [px, py] = view(0).at(...(typeof part.pivot === "function" ? part.pivot(ch.pose) : part.pivot));
    const mx = dx + (PART_W / 2 + px - left) * k, my = dy + (PART_H - 150 + py - top) * k;
    if (mx > cx && mx < cx + cellW && my > cy && my < cy + cellH) {
      stroke(c, [[mx - 8, my], [mx + 8, my]], "#e0245e", 3);
      stroke(c, [[mx, my - 8], [mx, my + 8]], "#e0245e", 3);
    }
    text(c, part.name, cx + cellW / 2, cy + cellH - 8, 18, { color: "#7a6a5a" });
    n++;
  }
}

function modelSheet(c, ch) {
  text(c, `${ch.name}  ·  ${ch.species}`, 40, 70, 52, { align: "left", weight: 900 });
  text(c, `${SERIES}  ·  ${ch.role}  ·  cao ${ch.height} đơn vị  ·  BẢN NHÁP v3 CHỜ DUYỆT`, 2360, 66, 26, { align: "right" });

  panel(c, 30, 95, 1570, 590, "Xoay góc và chiều cao (vạch 100 = BRUNO)");
  const scale = Math.min(1.9, 420 / ch.top, ch.sheetScale ?? 9), ground = 620;
  ruler(c, 90, 1570, ground, scale, Math.max(25, Math.ceil(ch.height / 25) * 25));
  floor(c, 60, 1570, ground);
  ["Chính diện", "3/4", "Nghiêng", "Sau lưng"].forEach((label, i) => {
    const x = 290 + i * 370;
    shadow(c, x, ground, 46 * scale + 30);
    draw(c, ch, { x, y: ground, scale, yaw: [0, 0.75, Math.PI / 2, Math.PI][i] });
    text(c, label, x, 665, 24);
  });

  panel(c, 1620, 95, 750, 590, "Bảng màu");
  swatches(c, ch.palette, 1650, 150);
  text(c, "Giới hạn chuyển động", 1650, 420, 24, { align: "left", weight: 800 });
  const { tilt, squash, lean, armReach, note } = ch.limits;
  [`nghiêng đầu ${tilt[0]}…${tilt[1]} rad`, `co giãn ${squash[0]}…${squash[1]}`, `đổ người ${lean[0]}…${lean[1]} rad`, `tầm tay ${armReach} px`]
    .forEach((line, i) => text(c, line, 1650, 456 + i * 32, 22, { align: "left", weight: 400 }));
  let row = "", y = 600;
  for (const word of note.split(" ")) {
    if (c.measureText(`${row} ${word}`).width > 690) { text(c, row, 1650, y, 22, { align: "left", weight: 400 }); row = word; y += 30; }
    else row = row ? `${row} ${word}` : word;
  }
  text(c, row, 1650, y, 22, { align: "left", weight: 400 });

  panel(c, 30, 700, 2340, 290, "10 biểu cảm");
  const k = Math.min(2.4, 170 / (2 * ch.head.r));
  Object.entries(EXPRESSIONS).forEach(([face, ex], i) => {
    const x = 148 + i * 234;
    c.save();
    c.beginPath(); c.roundRect(x - 112, 745, 224, 200, 14); c.fillStyle = PAPER; c.fill(); c.clip();
    draw(c, ch, { x, y: 848 - ch.head.y * k, scale: k, face });
    c.restore();
    text(c, ex.label, x, 976, 22);
  });

  panel(c, 30, 1005, 2340, 350, "Dáng đặc trưng");
  const s = Math.min(1.9, 240 / ch.top);
  floor(c, 60, 2340, 1310);
  ch.poses.forEach(({ label, face, yaw = 0, pose }, i) => {
    const x = 265 + i * 468;
    shadow(c, x, 1310, 40 * s + 28);
    draw(c, ch, { x, y: 1310, scale: s, yaw, pose, face });
    text(c, label, x, 1345, 22);
  });

  panel(c, 30, 1370, 2340, 410, "Bộ phận tách rời · dấu + là điểm xoay");
  const count = ch.parts.length;
  const perRow = Math.max(8, Math.ceil(count / 2));
  exploded(c, ch, 40, 1410, 2320 / perRow, 182, perRow);

  if (ch.states) statesRow(c, ch);
}

// Extra row for character-specific states: wings, beak, tail.
function statesRow(c, ch) {
  const { title, items, close, dx = 0 } = ch.states;
  panel(c, 30, 1795, 2340, 385, title);
  const scale = ch.states.scale ?? (close ? 150 / (2 * ch.head.r) * 1.5 : Math.min(1.3, 280 / ch.top));
  items.forEach(({ label, face, yaw = 0, pose, dx: shift = dx }, i) => {
    const x = 225 + i * 390;
    c.save();
    c.beginPath(); c.roundRect(x - 188, 1840, 376, 300, 14); c.fillStyle = PAPER; c.fill(); c.clip();
    draw(c, ch, { x: x + shift, y: close ? 1990 - ch.head.y * scale : 2125, scale, yaw, pose, face });
    c.restore();
    text(c, label, x, 2168, 22);
  });
}

function lineup(c) {
  text(c, SERIES.toUpperCase(), 40, 72, 54, { align: "left", weight: 900 });
  text(c, "Bảng duyệt nhân vật: ngoại hình, màu, tỷ lệ · BẢN NHÁP v3", 2360, 68, 28, { align: "right" });

  const xs = [250, 640, 990, 1340, 1670, 1930, 2190], scale = 1.28, ground = 780;
  ruler(c, 80, 2360, ground, scale, 125);
  floor(c, 40, 2360, ground);
  CAST.forEach((ch, i) => {
    shadow(c, xs[i], ground, ch.id === "pipo" ? 50 : 105);
    draw(c, ch, { x: xs[i], y: ground, scale });
    text(c, ch.name, xs[i], 828, 34, { weight: 900 });
    text(c, `${ch.species} · ${ch.height}`, xs[i], 860, 22);
    ch.palette.forEach(([hex], j) => {
      c.beginPath(); c.roundRect(xs[i] - 94 + j * 48, 878, 40, 40, 9);
      c.fillStyle = hex; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    });
  });

  panel(c, 30, 945, 2340, 290, "Silhouette (nhận diện khi tắt màu)");
  const shade = new OffscreenCanvas(SIZE.width, 300), sc = shade.getContext("2d");
  CAST.forEach((ch, i) => draw(sc, ch, { x: xs[i], y: 270, scale: 0.55, yaw: 0.45 }));
  sc.globalCompositeOperation = "source-in";
  sc.fillStyle = "#5b4a63"; sc.fillRect(0, 0, SIZE.width, 300);
  c.drawImage(shade, 0, 935);

  panel(c, 30, 1250, 2340, 530, "Góc 3/4 với dáng đặc trưng");
  const pick = [0, 1, 1, 1, 1, 1, 4];
  floor(c, 60, 2340, 1720);
  CAST.forEach((ch, i) => {
    const { label, face, pose, yaw } = ch.poses[pick[i]];
    shadow(c, xs[i], 1720, ch.id === "pipo" ? 44 : 90);
    draw(c, ch, { x: xs[i], y: 1720, scale: 0.98, yaw: yaw ?? 0.45, pose, face });
    text(c, label, xs[i], 1760, 22);
  });
}

// Evidence for review: small-size readability and BIBI's turn.
function checkSheet(c) {
  const [bibi, koko, pipo] = ["bibi", "koko", "pipo"].map((id) => CAST.find((ch) => ch.id === id));
  text(c, "Kiểm tra v3: cỡ nhỏ và cú xoay", 40, 70, 48, { align: "left", weight: 900 });

  panel(c, 30, 100, 2340, 330, "KOKO ở cỡ nhỏ (cao khoảng 145 px) và silhouette");
  const yaws = [0, 0.75, Math.PI / 2, Math.PI, Math.PI - 0.6];
  const names = ["Chính diện", "3/4", "Nghiêng", "Sau lưng", "3/4 sau"];
  const shade = new OffscreenCanvas(SIZE.width, 220), sc = shade.getContext("2d");
  yaws.forEach((yaw, i) => {
    draw(c, koko, { x: 150 + i * 200, y: 370, scale: 0.35, yaw });
    text(c, names[i], 150 + i * 200, 408, 22);
    draw(sc, koko, { x: 1350 + i * 220, y: 200, scale: 0.35, yaw });
  });
  sc.globalCompositeOperation = "source-in";
  sc.fillStyle = "#5b4a63"; sc.fillRect(0, 0, SIZE.width, 220);
  c.drawImage(shade, 0, 170);

  panel(c, 30, 450, 2340, 420, "Mỏ PIPO: cỡ thật trong phim (90 px) và một nửa (45 px)");
  const beaks = [["Đóng", 0], ["Hé", 0.35], ["Mở", 0.65], ["Hót to", 1]];
  beaks.forEach(([label, beak], i) => {
    const x = 200 + i * 290;
    draw(c, pipo, { x, y: 660, pose: { beak } });
    draw(c, pipo, { x: x + 1180, y: 660, scale: 0.5, pose: { beak } });
    draw(c, pipo, { x, y: 820, yaw: 1.2, pose: { beak } });
    draw(c, pipo, { x: x + 1180, y: 820, scale: 0.5, yaw: 1.2, pose: { beak } });
    text(c, label, x, 855, 22);
    text(c, label, x + 1180, 855, 22);
  });

  const turns = [
    ["BIBI xoay phải: chính diện sang 3/4 và nghiêng", 0, 1],
    ["BIBI xoay phải: nghiêng sang phía sau", Math.PI / 2, 1],
    ["BIBI xoay trái: nghiêng sang phía sau", -Math.PI / 2, -1],
  ];
  for (const [row, [title, from, way]] of turns.entries()) {
    const top = 890 + row * 445;
    panel(c, 30, top, 2340, 430, title);
    for (let i = 0; i <= 6; i++) {
      // Stop a hair short of -180°, where the tail changes sides.
      const yaw = from + way * Math.min((i * Math.PI) / 12, Math.PI / 2 - 1e-4 * (way < 0 ? 1 : 0)), x = 200 + i * 333;
      draw(c, bibi, { x, y: top + 385, scale: 0.82, yaw });
      text(c, `${Math.round((yaw * 180) / Math.PI)}°`, x, top + 415, 22);
    }
  }
}

// The five sets, each as the camera sees it at rest.
function setsSheet(c) {
  text(c, "Bối cảnh S01E01 (mỗi bối cảnh có lớp sau, giữa, trước)", 40, 70, 44, { align: "left", weight: 900 });
  SETS.forEach((set, i) => {
    const x = 40 + (i % 2) * 1180, y = 100 + Math.floor(i / 2) * 650, k = 1140 / 1920;
    c.save();
    c.beginPath(); c.roundRect(x, y, 1140, 1920 * k * 0.5625, 16); c.clip();
    c.translate(x, y); c.scale(k, k);
    const g = { c, layer: (depth, paint) => { c.save(); paint(c); c.restore(); } };
    set.back(g, 1, {});
    set.front(g, 1, {});
    c.restore();
    text(c, set.name, x + 570, y + 635, 30, { weight: 800 });
  });
}

function propsSheet(c) {
  text(c, "Đạo cụ dùng lại được", 40, 70, 44, { align: "left", weight: 900 });
  const items = [
    ["Bánh kem", (x, y) => story.cake(c, x, y, { scale: 1.2 })],
    ["Bánh trên xe", (x, y) => story.cakeOnCar(c, x, y, {})],
    ["Xe điều khiển", (x, y) => story.car(c, x, y, { scale: 1.2 })],
    ["Bộ điều khiển", (x, y) => story.remote(c, x, y - 60, { scale: 1.6 })],
    ["Đĩa · lát bánh", (x, y) => story.slice(c, x, y - 20, 1.5)],
    ["Nĩa đầu tròn · cốc", (x, y) => { story.fork(c, x - 40, y - 60, { scale: 1.3 }); story.cup(c, x + 40, y, 1); }],
    ["Găng bếp", (x, y) => story.ovenMitt(c, x, y - 60, { scale: 1.6 })],
    ["Bàn + khăn", (x, y) => furniture.table(c, x, y - 150, 260, y, { cloth: "#9fd3c7" })],
    ["Ghế", (x, y) => furniture.chair(c, x, y, 0.8)],
    ["Tủ lạnh", (x, y) => { c.save(); c.translate(x, y); c.scale(0.6, 0.6); furniture.fridge(c, 0, 0); c.restore(); }],
    ["Lò nướng", (x, y) => furniture.oven(c, x, y)],
    ["Sofa", (x, y) => { c.save(); c.translate(x, y); c.scale(0.45, 0.45); furniture.sofa(c, 0, 0); c.restore(); }],
    ["Chổi · xô", (x, y) => { outdoor.broom(c, x - 50, y, 0.1); outdoor.bucket(c, x + 60, y); }],
    ["Bình tưới · chậu", (x, y) => { outdoor.wateringCan(c, x - 40, y, {}); outdoor.flowerPot(c, x + 90, y); }],
    ["Hộp dụng cụ", (x, y) => outdoor.toolbox(c, x, y, 0.6)],
    ["Cờ lê · tua vít", (x, y) => { outdoor.wrench(c, x - 30, y - 20, 0, 1.5); outdoor.screwdriver(c, x + 40, y - 20, 0, 1.5); }],
    ["Ghế vườn", (x, y) => { c.save(); c.translate(x, y); c.scale(0.7, 0.7); outdoor.bench(c, 0, 0); c.restore(); }],
    ["Bụi cây · vòi phun", (x, y) => { outdoor.bush(c, x - 40, y, 0.7); outdoor.sprinkler(c, x + 90, y, 1); }],
  ];
  items.forEach(([label, paint], i) => {
    const x = 240 + (i % 6) * 385, y = 500 + Math.floor(i / 6) * 520;
    panel(c, x - 180, y - 390, 360, 470);
    c.save(); c.beginPath(); c.rect(x - 180, y - 390, 360, 470); c.clip();
    paint(x, y);
    c.restore();
    text(c, label, x, y + 55, 26);
  });
}

export default {
  duration: 1,
  light: false,
  camera: () => ({ x: SIZE.width / 2, y: (globalThis.DESIGN_HEIGHT ?? SIZE.height) / 2, zoom: 1920 / SIZE.width }),
  draw({ c }) {
    c.fillStyle = PAPER;
    c.fillRect(0, 0, SIZE.width, globalThis.DESIGN_HEIGHT ?? SIZE.height);
    const which = globalThis.DESIGN_SHEET;
    if (which === "sets") setsSheet(c);
    else if (which === "props") propsSheet(c);
    else if (which === "checks") checkSheet(c);
    else if (which === "lineup") lineup(c);
    else modelSheet(c, CAST.find((ch) => ch.id === which));
  },
};
