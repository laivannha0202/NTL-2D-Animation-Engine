// Animation and sound catalogs, generated from the code that runs. Only what code cannot say
// (group, intent, hold time, strength) is written here; a new act or sound without a line
// here fails `npm test`, and so does a stale document.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./env.mjs";
import { SFX } from "./audio.mjs";
import { MOODS, RATE } from "./sounds.mjs";
import { A } from "../src/story/acts.js";
import { C } from "../src/story/comedy.js";
import { CAST } from "../src/assets/characters/cast.js";
import { SETS } from "../src/assets/environments/sets.js";
import { LOOKS } from "../src/assets/environments/looks.js";
import { WEATHERS } from "../src/assets/environments/weather.js";
import { SHOT_MOVES, SHOT_SIZES } from "../src/story/camera.js";
import { SUPPORTS } from "../src/story/motion2.js";
import { TRANSITIONS } from "../src/engine/draw.js";
import { FEATURES, QUALITY } from "../src/engine/modes.js";

// name: [group, what the audience reads, typical seconds, strength 1-3, who (null = derived), limit]
const ACTS = {
  "A.surprise": ["Reaction", "giật mình, nảy lên, giơ tay", 1.4, 2],
  "A.laugh": ["Emotion", "cười rung người", 1.5, 2],
  "A.angry": ["Emotion", "giậm chân giận", 1.5, 2],
  "A.fear": ["Emotion", "co lại, run", 1.2, 2, null, "dịu, không kéo dài"],
  "A.fall": ["Fall", "ngã lộn rồi bật dậy ngay", 1.6, 3],
  "A.slide": ["Slide", "phanh, ngả ra sau", 1.2, 2],
  "A.jump": ["Jump", "nhún, bật, tiếp đất bẹp", 0.9, 2],
  "A.pose": ["Interaction", "giữ một pose tùy chỉnh", 1, 1],
  "A.hands": ["Interaction", "đưa hai tay tới vị trí cho trước", 1, 1],
  "A.cheer": ["Emotion", "giơ tay, nhảy reo", 1.6, 3],
  "A.rumble": ["Comedy", "bụng réo, xoa bụng", 1.2, 1, ["bruno", "mimi", "toro"]],
  "A.sniff": ["Interaction", "ngửa mũi hít", 1.4, 1],
  "A.scheme": ["Emotion", "xoa tay, nảy ý", 2, 1],
  "A.grab": ["Interaction", "vươn hai tay tới một điểm", 1.6, 1],
  "A.press": ["Interaction", "bấm remote theo từng lần", 4, 1, ["bibi", "bruno", "mimi"], "vẽ remote bằng drawPressing"],
  "A.rub": ["Reaction", "dụi mắt không tin", 1.2, 1],
  "A.blinks": ["Reaction", "chớp mắt ở mốc chọn (delayed reaction)", 1.2, 1],
  "A.look": ["Reaction", "liếc và nghiêng đầu", 2, 1],
  "A.lean": ["Turn", "ngả thân", 1, 1],
  "A.windup": ["Run", "lấy đà sâu trước khi lao", 0.5, 2],
  "A.puff": ["Emotion", "phồng má thủ thế", 2, 2],
  "A.dizzy": ["Recovery", "choáng, mắt quay", 1.2, 2],
  "A.spin": ["Comedy", "xoay tại chỗ, chậm dần", 1.3, 3],
  "A.shake": ["Recovery", "lắc người", 1, 2],
  "A.wings": ["Flying", "đặt trạng thái cánh", 1, 1, ["koko"]],
  "A.flap": ["Flying", "vỗ cánh 3 nhịp/s", 1.1, 2, ["koko"]],
  "A.adjustGlasses": ["Interaction", "chỉnh kính", 1.6, 1, ["koko"]],
  "A.sweep": ["Interaction", "quét nhà", 2.5, 1, ["koko"], "vẽ chổi trong `over`"],
  "A.yawn": ["Emotion", "ngáp, vươn vai", 2, 1],
  "A.sleep": ["Emotion", "ngủ gật, thở chậm", 3, 1],
  "A.think": ["Emotion", "gãi đầu nghĩ", 1.6, 1],
  "A.wrench": ["Interaction", "cầm cờ lê", 2, 1, ["toro"]],
  "A.point": ["Interaction", "chỉ về một phía", 1.4, 1],
  "A.clap": ["Emotion", "vỗ tay nhịp không đều", 2, 2],
  "A.peck": ["Comedy", "mổ liên hồi", 1.5, 2, ["pipo"]],
  "A.chirp": ["Comedy", "hót, dựng mào", 1, 1, ["pipo"]],
  "A.mimic": ["Comedy", "nhại điệu bộ", 1.6, 2, ["pipo"]],
  "A.screen": ["Reaction", "hiện biểu tượng", 1.6, 1, ["zipp"]],
  "A.scan": ["Interaction", "quét tia", 1.6, 1, ["zipp"]],
  "A.extend": ["Interaction", "tay ống lồng vươn ra", 2.5, 2, ["zipp"]],
  "A.headSpin": ["Turn", "quay đầu 360°", 0.8, 2, ["zipp"]],
  "A.wheel": ["Run", "quay bánh tại chỗ", 1.5, 2, ["zipp"]],
  "A.nibble": ["Interaction", "gặm miếng nhỏ", 2, 1, null, "không nhét đầy miệng"],
  "A.hug": ["Interaction", "ôm vào ngực", 2, 1],
  "A.tail": ["Emotion", "đuôi dựng, cụp, cuộn", 1.2, 1, ["bibi"]],
  "A.relief": ["Emotion", "thở phào, vai hạ, mỉm cười", 1.4, 1],
  "A.shy": ["Emotion", "xấu hổ: nhìn đi chỗ khác, mũi chân vẽ đất", 1.8, 1],
  "A.droop": ["Emotion", "thất vọng, mọi thứ rũ xuống", 1.6, 1],
  "A.pant": ["Recovery", "thở dốc rồi dịu dần, tay chống hông", 2, 1],
  "A.sneak": ["Walk", "nhón chân rón rén; đè lên lúc đi chậm", 2, 1, ["bruno", "bibi", "mimi", "toro"]],
  "A.crouch": ["Jump", "hạ thấp thủ thế; `depth` 0..1", 1.2, 1],
  "A.toss": ["Interaction", "vung tay ném; đạo cụ `fall`/`fling` đúng lúc `at`", 0.9, 2, ["bruno", "bibi", "mimi", "toro"]],
  "A.catch": ["Interaction", "đưa hai tay đón, người lún theo sức nặng", 1, 2, ["bruno", "bibi", "mimi", "toro", "zipp"]],
  "A.slip": ["Recovery", "trượt chân, quạt tay, giữ được thăng bằng", 1.1, 2, ["bruno", "bibi", "mimi", "toro"]],
  "A.push": ["Interaction", "đẩy, hoặc `pull` để kéo, theo từng nhịp gắng", 2, 2],
  "A.sit": ["Interaction", "ngồi bệt, duỗi chân", 2, 1],
  "C.squash": ["Comedy", "va chạm mềm: bẹp rồi nảy về", 0.7, 3, null, "≥ 0,5 s để hồi phục"],
  "C.stretch": ["Comedy", "kéo giãn khi bật hoặc tăng tốc", 0.5, 2],
  "C.eyePop": ["Reaction", "nheo rồi mở to mắt", 0.9, 2, null, "≤ 1,45× cỡ mắt khóa"],
  "C.take": ["Reaction", "cartoon take: lấy đà, bật, mắt to, đáp", 1.3, 3, null, "tối đa một cú mỗi beat"],
  "C.doubleTake": ["Reaction", "nhìn, quay đi, giật lại", 1.6, 2, null, "≥ 1,5 s"],
  "C.stagger": ["Recovery", "loạng choạng rồi đứng vững", 1.1, 2],
};

// Movement the director applies on its own; nothing to call.
const AUTOMATIC = [
  ["Idle", "thở, chớp, đổi trọng tâm, đuôi/tai/mào riêng", "mọi nhân vật"],
  ["Walk / Run", "`x` keyframe; đổi run theo tốc độ (`run`, `runAt`); tiếng bước tự sinh", "mọi nhân vật (ZIPP lăn)"],
  ["Turn", "`yaw` bỏ trống thì quay theo hướng đi", "mọi nhân vật"],
  ["Flying", "`air` keyframe, `perch`; 4 nhịp/s, tiếng cánh tự sinh", "PIPO"],
  ["Gaze", "`watch: [[t, tên]]`, mắt trễ và ổn định", "mọi nhân vật"],
  ["Planted feet (`motion: 3`)", "lịch bước từ `x`/`y`: chân trụ đứng yên trên đất, gối IK, bước chỉnh khi dừng và xoay tại chỗ", "trừ ZIPP và PIPO đang bay"],
  ["Gaze chain (`motion: 3`)", "mắt trước, đầu sau theo `REACTION` từng nhân vật, thân sau cùng; chớp khi đổi chú ý; không có `watch` thì thỉnh thoảng liếc", "trừ PIPO"],
  ["Anticipation / Brake / Sprint (`motion: 3`)", "nhún trước khi lao, hạ thân khi phanh, đổ người khi nước rút, nảy theo bước, bụi `step` khi chạy nhanh", "nhân vật có chân"],
  ["Body marks & gestures (`motion: 3`)", "`A.*` chạm mốc mắt, miệng, má, đầu, ngực, bụng, hông; tay không tới thì đưa vai, cúi đầu; mỗi động tác một dáng. Xem `npm run poses`", "tất cả"],
  ["Follow-through", "ngả theo gia tốc, nảy khi dừng, bụng/đuôi/tai trễ", "mọi nhân vật"],
];

// name: [category, how to use]
const SOUNDS = {
  bruno_yum: ["Character vocal", "thích món ăn"], bruno_hmm: ["Character vocal", "thắc mắc"], bruno_gasp: ["Surprise", "giật mình"], bruno_oh: ["Surprise", "ồ, tụt giọng"], bruno_grr: ["Character vocal", "bực nhẹ"], bruno_snore: ["Character vocal", "ngáy: hít rồi thở ra"], bruno_cheer: ["Laugh", "reo vui"], stomach: ["Foley", "bụng réo"],
  bibi_giggle: ["Laugh", "khúc khích"], bibi_laugh: ["Laugh", "cười lớn"], bibi_chirp: ["Character vocal", "chíp tinh nghịch"], bibi_gasp: ["Surprise", "giật mình"],
  koko_quack: ["Character vocal", "quạc"], koko_angry: ["Character vocal", "giận"], koko_grumble: ["Character vocal", "càu nhàu"], koko_gasp: ["Surprise", "giật mình"],
  mimi_ooh: ["Surprise", "ồ mềm"], mimi_cheer: ["Laugh", "reo"], toro_hum: ["Character vocal", "hừm chậm"], toro_yawn: ["Character vocal", "ngáp"],
  pipo_tweet: ["Character vocal", "hót"], pipo_sing: ["Character vocal", "hót dài"], pipo_mimic: ["Character vocal", "nhại"], n_tweet: ["Character vocal", "hót (bản foley)"],
  zipp_beep: ["Mechanical", "beep"], zipp_boop: ["Mechanical", "boop"], zipp_scan: ["Mechanical", "quét"], zipp_done: ["Mechanical", "xong"], zipp_alert: ["Mechanical", "cảnh báo"],
  n_beep: ["Mechanical", "beep (foley)"], n_alert: ["Mechanical", "cảnh báo (foley)"], n_scan: ["Mechanical", "quét (foley)"], n_servo: ["Mechanical", "tay duỗi"], n_motor: ["Mechanical", "xe chạy; `dur`, `rate`"], n_click: ["Mechanical", "bấm nút"], n_tick: ["Mechanical", "tách nhỏ"], n_ding: ["Mechanical", "chuông lò"], n_door: ["Mechanical", "cửa lò"],
  click: ["Mechanical", "bấm nút (cũ)"], motor: ["Mechanical", "xe chạy (cũ)"], mechanical: ["Mechanical", "lách cách (cũ)"], oven_ding: ["Mechanical", "chuông lò (cũ)"],
  step: ["Footstep", "bước nặng (cũ)"], step_small: ["Footstep", "bước nhỏ (cũ)"], step_soft: ["Footstep", "bước êm (cũ)"],   n_step: ["Footstep", "tự sinh khi chân chạm đất; theo `surface`"], n_step_soft: ["Footstep", "nhân vật nhẹ"],
  thud: ["Impact", "rơi (cũ)"], bonk: ["Impact", "cốc đầu kiểu hoạt hình"], land: ["Impact", "đáp (cũ)"], chop: ["Impact", "cắt"], n_thud: ["Impact", "đáp, va chạm mềm"], n_clap: ["Impact", "vỗ tay"],
  whoosh: ["Whoosh", "vút (cũ)"], n_whoosh: ["Whoosh", "lao, vung"], n_flap: ["Whoosh", "vỗ cánh"], n_takeoff: ["Whoosh", "cất cánh"], n_fall: ["Whoosh", "rơi"],
  pop: ["Pop", "pop (cũ)"], n_pop: ["Pop", "bật ra, mắt mở to"],
  boing: ["Boing", "nảy (cũ)"], n_spring: ["Boing", "lò xo mềm"],
  skid: ["Slide", "phanh (cũ)"], n_skid: ["Slide", "phanh"],
  n_pour: ["Environmental", "rót nước; `dur`"], n_sip: ["Foley", "nhấp một ngụm"],
  splash: ["Environmental", "nước (cũ)"], n_splash: ["Environmental", "nước"], leaves: ["Environmental", "lá (cũ)"], n_leaves: ["Environmental", "lá"],
  chomp: ["Foley", "nhai"], rustle: ["Foley", "sột soạt"], rub: ["Foley", "dụi"], clink: ["Foley", "sứ (cũ)"], squeak: ["Foley", "rít (cũ)"], n_clink: ["Foley", "sứ chạm"], n_squeak: ["Foley", "cao su cọ"], n_cloth: ["Foley", "vải, lông cọ"],
  surprise: ["Surprise", "vút cao"], stretch: ["Boing", "kéo giãn"], whistle: ["Character vocal", "huýt sáo"], whistle_down: ["Whoosh", "huýt tụt"], stars: ["Foley", "sao quay"], sparkle: ["Foley", "lấp lánh (cũ)"], hmm: ["Character vocal", "hừm chung"], giggle: ["Laugh", "cười chung"], laugh: ["Laugh", "cười chung dài"], blink: ["Foley", "chớp mắt"], success: ["Foley", "hoàn thành"], n_chime: ["Foley", "ý hay, kết vui"], n_sparkle: ["Foley", "lấp lánh"],
};

const COMMON = new Set(["hands", "feet", "lean", "lift", "sx", "sy", "roll", "tilt", "headYaw", "look", "blink", "eyePop"]);
// Arguments that make each factory callable for measurement.
const SAMPLE = { "A.pose": [{ tilt: 0.1 }], "A.hands": [[[-60, -150, 40], [60, -150, 40]]], "A.blinks": [0.5], "A.press": [[0.5, 1]], "A.grab": [100, -150], "A.look": [1], "A.lean": [0.1], "A.wings": ["spread"], "A.screen": ["target"], "A.tail": [0.3] };

const table = (head, rows) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

const sceneSources = () => readdirSync(join(ROOT, "episodes"), { recursive: true })
  .filter((f) => /[\\/]scenes[\\/].*\.js$/.test(f) && !f.startsWith("zz-"))
  .map((f) => readFileSync(join(ROOT, "episodes", f), "utf8")).join("\n");

export function animations() {
  const factories = { ...Object.fromEntries(Object.entries(A).map(([k, v]) => [`A.${k}`, v])), ...Object.fromEntries(Object.entries(C).map(([k, v]) => [`C.${k}`, v])) };
  const missing = Object.keys(factories).filter((k) => !ACTS[k]), stale = Object.keys(ACTS).filter((k) => !factories[k]);
  if (missing.length || stale.length) throw new Error(`catalog: undocumented acts [${missing}], removed acts [${stale}]`);
  const used = sceneSources();
  return Object.entries(ACTS).map(([id, [group, what, seconds, strength, only, limit]]) => {
    const factory = factories[id], act = factory(...(SAMPLE[id] ?? []));
    // Who can show it: every control the act moves must exist on that rig.
    const run = (ch, t) => act(ch, t, 0, seconds, { yaw: 1, x: 960, y: 880, scale: 1 });
    const derived = CAST.filter((ch) => {
      try {
        return [0.2, 0.5, 0.8].every((p) => Object.entries(run(ch, seconds * p)).every(([k, v]) => v === undefined || COMMON.has(k) || ch.controls.includes(k)));
      } catch { return false; }
    }).map((ch) => ch.id);
    const who = only ?? derived;
    const sounds = [...new Set(who.flatMap((w) => (act.events?.(0, seconds, { who: w }) ?? []).map(([, s]) => s)))];
    const params = factory.toString().match(/^\(([^)]*(?:\([^)]*\))?[^)]*)\)\s*=>/)?.[1] ?? "";
    const touches = [...new Set(who.slice(0, 1).flatMap((w) => Object.keys(run(CAST.find((c) => c.id === w), seconds / 2))))];
    return { id, group, what, params, seconds, strength, who: who.length === CAST.length ? "tất cả" : who.join(" "), touches, sounds, limit: limit ?? "", uses: used.split(`${id}(`).length - 1 };
  });
}

export function sounds() {
  const missing = Object.keys(SFX).filter((k) => !SOUNDS[k]), stale = Object.keys(SOUNDS).filter((k) => !SFX[k]);
  if (missing.length || stale.length) throw new Error(`catalog: undocumented sounds [${missing}], removed sounds [${stale}]`);
  const used = sceneSources() + ["src/story/acts.js", "src/story/comedy.js", "src/story/motion2.js", "src/story/director.js"].map((f) => readFileSync(join(ROOT, f), "utf8")).join("\n");
  return Object.entries(SOUNDS).map(([id, [category, use]]) => {
    const samples = SFX[id]({});
    let peak = 0;
    for (const v of samples) peak = Math.max(peak, Math.abs(v));
    const owner = id.match(/^(bruno|bibi|koko|mimi|toro|pipo|zipp)_/)?.[1];
    return { id, category, seconds: Math.round((samples.length / RATE) * 100) / 100, peak: Math.round(peak * 100) / 100, who: owner ?? (id === "stomach" ? "bruno" : id === "n_tweet" ? "pipo" : "—"), use, used: new RegExp(`["'\`]${id}["'\`]|\\b${id}\\(`).test(used) };
  }).sort((a, b) => a.category.localeCompare(b.category) || a.id.localeCompare(b.id));
}

const animationBlock = () => {
  const rows = animations();
  return [
    `${rows.filter((r) => r.id.startsWith("A.")).length} diễn xuất \`A.*\` (\`src/story/acts.js\`) và ${rows.filter((r) => r.id.startsWith("C.")).length} hài \`C.*\` (\`src/story/comedy.js\`). Cột "Dùng" = số lần gọi trong các scene.`,
    "",
    table(["ID", "Nhóm", "Ý nghĩa", "Tham số", "s", "Mạnh", "Nhân vật", "Điều khiển", "Tiếng tự sinh", "Giới hạn", "Dùng"],
      rows.sort((a, b) => a.group.localeCompare(b.group)).map((r) => [`\`${r.id}\``, r.group, r.what, r.params ? `\`${r.params}\`` : "", r.seconds, r.strength, r.who, r.touches.join(" "), r.sounds.join(" "), r.limit, r.uses])),
    "",
    "### Tự động (không gọi)",
    "",
    table(["Nhóm", "Cách điều khiển", "Nhân vật"], AUTOMATIC),
  ].join("\n");
};

const soundBlock = () => {
  const rows = sounds();
  return [
    `${rows.length} âm thanh. "s" và "Đỉnh" đo từ chính hàm tổng hợp; "Chưa dùng" = không scene hay module diễn xuất nào gọi.`,
    "",
    table(["ID", "Nhóm", "s", "Đỉnh", "Nhân vật", "Dùng khi", "Trạng thái"], rows.map((r) => [`\`${r.id}\``, r.category, r.seconds, r.peak, r.who, r.use, r.used ? "" : "chưa dùng"])),
  ].join("\n");
};

// Everything a scene can be staged with: sets, light, weather, camera, transitions, render modes.
const stageBlock = () => {
  const list = (values) => values.map((v) => `\`${v}\``).join(" ");
  return [
    table(["Bối cảnh", "Tên", "Mặt để đặt đồ (y)", "Ngoài trời"], SETS.map((s) => [`\`${s.id}\``, s.name, Object.entries(s.surfaces).map(([k, y]) => `${k} ${y}`).join(", "), s.outdoor ? "có" : ""])),
    "", table(["`look`", "Bóng đổ (hướng, dài)", "Tia nắng", "Bóng lá"], Object.entries(LOOKS).map(([id, l]) => [`\`${id}\``, l.shadow.alpha ? `${l.shadow.dx > 0 ? "phải" : l.shadow.dx < 0 ? "trái" : "thẳng"}, ${l.shadow.length}` : "không", l.shafts, l.leaves])),
    "", table(["`weather`", "Bảng màu", "Gió"], Object.entries(WEATHERS).map(([id, w]) => [`\`${id}\``, w.look ? `\`${w.look}\`` : "theo `look`", w.wind ?? "theo `wind`"])),
    "", `Cỡ cảnh: ${list(SHOT_SIZES)}. Chuyển động máy: ${list(SHOT_MOVES)}, và \`rig: { dead, lead, damp, speed }\` cho máy bám có trọng lượng.`,
    "", `Chuyển cảnh: ${list(TRANSITIONS)}. Mood nhạc: ${list(MOODS)}. Trạng thái thân (\`support\`): ${list(SUPPORTS)}.`,
    "", table(["Tính năng 2.5D (`render`)", "preview", "balanced", "high"], FEATURES.map((k) => [`\`${k}\``, ...["preview", "balanced", "high"].map((q) => String(QUALITY[q][k]))])),
  ].join("\n");
};

export const DOCS = [["ANIMATION_LIBRARY.md", animationBlock], ["AUDIO_LIBRARY.md", soundBlock], ["STAGE_LIBRARY.md", stageBlock]];
const MARKS = /(<!-- catalog:start -->\n)[\s\S]*?(<!-- catalog:end -->)/;

// The document with its generated block brought up to date.
export function rendered(file, block) {
  const text = readFileSync(join(ROOT, file), "utf8").replaceAll("\r\n", "\n");
  if (!MARKS.test(text)) throw new Error(`${file}: catalog markers missing`);
  return text.replace(MARKS, (_, start, end) => `${start}${block()}\n${end}`);
}

export function writeCatalog() {
  return DOCS.map(([file, block]) => {
    writeFileSync(join(ROOT, file), rendered(file, block));
    return file;
  });
}
