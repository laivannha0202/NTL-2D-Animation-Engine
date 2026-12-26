// TAP-01 "Một Chiếc Lá Thôi Mà!": shot durations, cameras and one action line per shot.
// The built scenes read their shots from here (common.js shotsOf), so this is the single clock.

export const EPISODE = { code: "TAP-01", title: "Just One Leaf!", titleVi: "Một Chiếc Lá Thôi Mà!", series: "Chestnut Valley Pals" };

// cam/to: [x, y, zoom] landscape; v: vertical { x, w }; see / vsee: who must stay on screen.
const shot = (dur, size, cam, v, see, action, o = {}) => ({
  dur, size, cam, v, see, action,
  actors: [["koko", o.koko ?? 600, { face: o.kf ?? "normal", yaw: 0.75 }], ...(o.bibi ? [["bibi", o.bibi, { face: o.bf ?? "normal", yaw: -0.75 }]] : [])],
  props: o.props ?? [], purpose: o.purpose ?? action, gaze: o.gaze ?? "Nhìn chiếc lá", secondary: o.secondary ?? "—",
  anim: "motion 3, tay góc 3/4", beat: o.beat ?? "—", sfx: o.sfx ?? [], ...(o.to && { to: o.to }), ...(o.vsee && { vsee: o.vsee }),
});

const day = (id, name, shots, music = "morning") => ({ id, name, env: "house", light: "Nắng ấm ban ngày", music, ambience: "garden", shots });

export const SCENES = [
  day("s01", "Quét một chiếc lá", [
    shot(6.2, "Trung cảnh", [960, 690, 1.45], { follow: ["koko"], min: 660, max: 680 }, ["koko", "leaf", "bucket"], "Koko tỉ mỉ quét đúng một chiếc lá vào xô.", { koko: 1200, kf: "happy", sfx: ["n_cloth", "n_leaves"], vsee: ["koko"], to: [900, 690, 1.55] }),
    shot(3.0, "Trung cảnh", [760, 690, 1.5], { x: 760, w: 720 }, ["koko", "bibi"], "Koko chỉnh kính hài lòng; Bibi chạy ra từ cửa tròn ở xa, băng qua cỏ tới gần Koko.", { koko: 540, bibi: 900, kf: "happy", bf: "happy", sfx: ["n_door", "bibi_chirp"], vsee: ["koko"] }),
    shot(2.2, "Trung cảnh rộng", [800, 640, 1.35], { x: 800, w: 880 }, ["koko", "bibi", "leaf"], "Bibi tự tin vung đuôi phẩy giúp: gió thổi lá bay ngược ra lối đá.", { koko: 540, bibi: 860, bf: "smug", sfx: ["n_whoosh", "n_leaves"], vsee: ["bibi"] }),
    shot(2.6, "Cận trung", [760, 670, 1.75], { x: 740, w: 720 }, ["koko"], "Koko giật mình quay một vòng; lá nằm giữa lối đá.", { koko: 540, bibi: 860, kf: "surprised", bf: "confused", sfx: ["koko_gasp"], vsee: ["koko"] }),
  ]),
  day("s02", "Úp xô bắt lá", [
    shot(2.0, "Cận", [620, 660, 1.9], { x: 610, w: 600 }, ["koko"], "Koko bực, giậm chân, quyết úp xô bắt lá.", { koko: 540, kf: "angry", sfx: ["koko_grumble"] }),
    shot(4.0, "Trung cảnh", [920, 690, 1.4], { follow: ["koko", "bibi"], min: 840, max: 960 }, ["koko", "bibi"], "Koko chạy tới, giơ cao xô, dừng một nhịp rồi úp; Bibi nhào giúp, trượt vào chậu hoa làm đổ đất.", { koko: 800, bibi: 1100, kf: "angry", bf: "happy", props: [["pot", 1270, 900, {}]], sfx: ["n_whoosh", "n_skid", "n_thud"], vsee: ["koko", "bibi"] }),
    shot(3.5, "Cận trung", [930, 675, 1.75], { x: 900, w: 800 }, ["koko", "bibi"], "Koko bẹp rồi nảy lại, nhìn lối đá đầy đất, nhìn lại lần hai.", { koko: 780, bibi: 1180, kf: "surprised", bf: "confused", sfx: ["koko_gasp"], vsee: ["koko"] }),
    shot(2.5, "Trung cảnh", [960, 690, 1.5], { x: 980, w: 800 }, ["koko", "bibi"], "Bibi cười trừ nhún vai; Koko nổi đóa.", { koko: 780, bibi: 1180, kf: "angry", bf: "smug", sfx: ["bibi_giggle", "koko_grumble"], vsee: ["koko"] }),
  ], "sneaky"),
  day("s03", "Vòng xoáy", [
    shot(2.0, "Cận trung", [780, 660, 1.8], { follow: ["koko"], min: 620, max: 700 }, ["koko"], "Koko giậm chân, chạy vòng sau xô tới chộp chổi rồi vòng ra trước.", { koko: 760, kf: "angry", sfx: ["koko_angry"] }),
    shot(4.2, "Trung cảnh", [950, 660, 1.35], { follow: ["koko"], min: 820, max: 880 }, ["koko", "bibi"], "Koko quét điên cuồng tạo vòng xoáy; Bibi thấy hay, vung đuôi phụ.", { koko: 800, bibi: 1180, kf: "angry", bf: "happy", props: [["broom", 920, 900, {}]], sfx: ["n_whoosh", "n_leaves"], vsee: ["koko"] }),
    shot(2.0, "Toàn cảnh", [920, 580, 1.12], { x: 860, w: 900 }, ["koko"], "Gió hất tung chổi, lá, đất lên mái vòm và cửa tròn; chổi rơi xuống cỏ sau lưng Koko.", { koko: 760, bibi: 1180, kf: "panic", bf: "surprised", sfx: ["n_whoosh", "n_fall"] }),
    shot(3.8, "Trung cảnh", [850, 690, 1.55], { x: 735, w: 660 }, ["koko"], "Koko ngã mềm ngồi phịch, mắc mông vào xô.", { koko: 720, bibi: 1180, kf: "confused", bf: "scared", sfx: ["n_thud", "stars"] }),
  ], "chase"),
  day("s04", "Cái đuôi biết lỗi", [
    shot(3.6, "Cận trung", [900, 680, 1.6], { x: 860, w: 900 }, ["koko", "bibi"], "Koko bật khỏi xô cái 'póc', thở dài; Bibi cụp đuôi áy náy.", { koko: 640, bibi: 1180, kf: "sad", bf: "sad", sfx: ["n_pop", "koko_grumble"], vsee: ["koko"] }),
    shot(5.4, "Trung cảnh", [980, 690, 1.35], { x: 1002, w: 1070, to: { x: 860, w: 860 } }, ["koko", "bibi"], "Bibi dựng chậu hoa, vòng ra sau chậu, rồi lùi từng bước phía trước chậu, đuôi đẩy lá và đất thành đống, hất gọn vào xô.", { koko: 500, bibi: 1000, kf: "surprised", bf: "normal", sfx: ["n_cloth", "n_leaves", "n_sparkle"], vsee: ["koko", "bibi"] }),
    shot(4.0, "Cận trung", [820, 690, 1.75], { x: 800, w: 780 }, ["koko", "bibi"], "Koko vỗ cánh reo mừng rồi ôm Bibi.", { koko: 760, bibi: 890, kf: "happy", bf: "happy", sfx: ["n_clap", "n_chime"] }),
  ]),
  day("s05", "Chiếc lá thứ hai", [
    shot(1.8, "Cận trung", [700, 660, 1.75], { x: 700, w: 720 }, ["koko"], "Koko tự hào chỉnh kính ngắm lối đá sạch bong; Bibi từ nhà chạy lại đứng cạnh.", { koko: 560, bibi: 870, kf: "smug", bf: "happy", sfx: ["n_tick"] }),
    shot(2.6, "Trung cảnh rộng", [850, 610, 1.35], { x: 860, w: 800 }, ["koko", "bibi", "leaf"], "Một chiếc lá bé xíu rơi chậm rãi xuống giữa lối đá.", { koko: 560, bibi: 870, sfx: ["whistle_down"], vsee: ["bibi", "leaf"] }),
    shot(4.6, "Cận trung", [810, 690, 1.65], { x: 795, w: 680 }, ["koko", "bibi"], "Bibi sáng mắt vung đuôi; Koko lao tới ôm ghì cái đuôi; hai bạn nhìn nhau cười, khung hình khép tròn lại.", { koko: 700, bibi: 880, kf: "panic", bf: "surprised", beat: "Callback cái đuôi", sfx: ["koko_quack", "bibi_giggle"], vsee: ["bibi"], to: [780, 710, 2] }),
  ]),
];

export function timeline() {
  let clock = 0;
  return SCENES.flatMap((scene) => {
    let local = 0;
    return scene.shots.map((s, i) => {
      const round = (v) => Math.round(v * 1000) / 1000;
      const entry = { ...s, id: `${scene.id}-${String(i + 1).padStart(2, "0")}`, scene: scene.id, env: scene.env, light: scene.light, local: round(local), start: round(clock), end: round(clock + s.dur) };
      local += s.dur;
      clock += s.dur;
      return entry;
    });
  });
}
