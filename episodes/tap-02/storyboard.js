// TAP-02 "Cái Nắp Bướng Bỉnh": shot durations, cameras and one action line per shot.
// The built scenes read their shots from here (common.js shotsOf), so this is the single clock.
//
// Logline: TORO only wants a cup of juice, but the lid beats tools, muscle and teamwork; the
// smallest friend opens it, and BRUNO politely screws it shut again.

export const EPISODE = { code: "TAP-02", title: "The Stubborn Lid", titleVi: "Cái Nắp Bướng Bỉnh", series: "Chestnut Valley Pals" };

// cam/to: [x, y, zoom] landscape; v: vertical { x, w }; see / vsee: who must stay on screen.
const shot = (dur, size, cam, v, see, action, o = {}) => ({
  dur, size, cam, v, see, action,
  actors: [["toro", o.toro ?? 845, { face: o.tf ?? "normal", yaw: 0.75 }], ...(o.bruno ? [["bruno", o.bruno, { face: o.bf ?? "normal", yaw: -0.75 }]] : []), ["pipo", 1085, { face: "normal", yaw: -0.75, y: 844 }]],
  props: [], purpose: o.purpose ?? action, gaze: "Nhìn nắp bình", secondary: "—",
  anim: "motion 3, tay góc 3/4", beat: o.beat ?? "—", sfx: o.sfx ?? [], ...(o.to && { to: o.to }), ...(o.vsee && { vsee: o.vsee }), ...(o.follow && { follow: o.follow }),
});

const day = (id, name, shots, music) => ({ id, name, env: "kitchen", light: "Nắng ban ngày qua cửa sổ, lò nướng tắt", music, ambience: "kitchen", shots });

export const SCENES = [
  day("s01", "Vặn nắp", [
    shot(3.8, "Trung cảnh rộng", [900, 690, 1.35], { x: 880, w: 780 }, ["toro", "jug"], "Toro từ cuối bếp thong thả đi tới bàn, bụng réo, muốn uống nước ép.", { tf: "happy", sfx: ["stomach"], to: [920, 700, 1.5], vsee: ["jug"] }),
    shot(3.2, "Cận trung", [905, 745, 2.0], { x: 910, w: 560 }, ["toro", "jug"], "Toro dùng tay vặn: nắp không nhúc nhích.", { tf: "angry", sfx: ["n_squeak", "toro_hum"] }),
    shot(2.9, "Cận trung", [870, 745, 1.85], { x: 860, w: 620 }, ["toro", "jug"], "Toro kẹp cờ lê, cờ lê trượt cái tạch; Toro giật mình rụt vào mai, trượt lùi.", { tf: "surprised", sfx: ["n_tick", "n_skid"] }),
    shot(3.1, "Trung cảnh", [920, 720, 1.7], { x: 935, w: 800 }, ["toro", "pipo", "jug"], "Pipo từ xa lượn tới, bắt chước: gõ cán nĩa cạch cạch vào bình. Toro ló đầu ra nhìn.", { toro: 700, sfx: ["n_flap", "n_tick", "pipo_tweet"], vsee: ["pipo", "jug"] }),
  ], "morning"),
  day("s02", "Con quay gấu", [
    shot(4.2, "Trung cảnh rộng", [960, 660, 1.35], { x: 960, w: 860 }, ["toro", "jug"], "Bruno từ sau quầy vòng ra, tiến tới sau bàn, thèm nước ép, tự tin mời Toro tránh sang bên.", { toro: 700, bruno: 1060, bf: "happy", sfx: ["stomach", "bruno_yum"], vsee: ["jug"] }),
    shot(2.7, "Cận trung", [1000, 690, 1.8], { x: 1000, w: 640 }, ["bruno", "jug"], "Bruno ôm bình, phồng má vặn hết sức.", { bruno: 1060, bf: "angry", sfx: ["bruno_grr", "n_squeak"] }),
    shot(3.0, "Toàn cảnh, bám", [1200, 660, 1.3], { follow: ["bruno"], min: 700, max: 780 }, ["bruno"], "Chân trượt: Bruno ôm bình xoay tít như con quay, va mềm vào tủ lạnh.", { bruno: 1400, bf: "panic", beat: "Gấu thành con quay", sfx: ["n_whoosh", "n_thud"], follow: ["bruno"] }),
    shot(1.3, "Cận", [960, 780, 1.9], { x: 940, w: 640 }, ["toro", "pipo"], "Bàn rung: cốc và đĩa nảy tưng tưng, Toro và Pipo nảy theo.", { toro: 700, tf: "surprised", sfx: ["n_clink"], vsee: ["pipo"] }),
    shot(1.8, "Cận trung", [1620, 700, 1.75], { x: 1610, w: 640 }, ["bruno"], "Bruno choáng, giơ bình ra xem: nắp vẫn trơ trơ.", { bruno: 1650, bf: "confused", sfx: ["stars", "bruno_oh"] }),
  ], "sneaky"),
  day("s03", "Hợp sức", [
    shot(3.8, "Trung cảnh rộng", [960, 670, 1.4], { x: 960, w: 820 }, ["toro", "bruno", "jug"], "Bruno từ phía tủ lạnh ôm bình tiến lại, đặt về bàn; Toro gãi đầu, nảy ra ý cùng làm.", { bruno: 1060, tf: "confused", sfx: ["toro_hum", "n_chime"], vsee: ["jug"] }),
    shot(2.6, "Cận trung", [960, 710, 1.85], { x: 960, w: 660 }, ["toro", "bruno", "pipo", "jug"], "Bruno ôm bình, Toro ghì cờ lê, Pipo cắp cờ lê kéo phụ: một, hai…", { bruno: 1060, tf: "angry", bf: "angry", sfx: ["n_squeak"], vsee: ["toro", "pipo", "jug"] }),
    shot(1.8, "Cận", [955, 715, 2.2], { x: 955, w: 560 }, ["jug", "pipo"], "…ba! Cả ba dồn hết sức, bình rung bần bật.", { bruno: 1060, tf: "panic", bf: "panic", sfx: ["stretch"] }),
    shot(2.4, "Toàn cảnh", [955, 660, 1.3], { x: 955, w: 900 }, ["toro", "bruno", "jug"], "BỤP! Cả hai bật ra hai phía ngồi phịch; bình xoay tít một mình trên bàn.", { toro: 620, bruno: 1290, beat: "Bình thắng", sfx: ["n_pop", "n_thud"], vsee: ["jug"] }),
    shot(2.4, "Cận", [955, 740, 1.7], { x: 955, w: 800 }, ["jug", "pipo"], "Bình đứng im ngay ngắn, nắp vẫn đóng chặt. Khoảng lặng, tiếng thở dài.", { toro: 620, bruno: 1290, tf: "tired", bf: "tired", sfx: ["bruno_oh"], vsee: ["jug", "pipo"] }),
  ], "chase"),
  day("s04", "Pipo mở nắp", [
    shot(2.4, "Trung cảnh rộng", [955, 690, 1.35], { x: 955, w: 860 }, ["toro", "bruno", "pipo", "jug"], "Hai bạn chịu thua. Pipo thấy nắp bóng lấp lánh, mê ngay, lượn một vòng qua cuối bếp rồi đáp lên nắp.", { toro: 620, bruno: 1290, tf: "tired", bf: "tired", sfx: ["n_sparkle", "pipo_tweet"], vsee: ["pipo", "jug"] }),
    shot(3.0, "Cận", [965, 720, 2.4], { x: 965, w: 480 }, ["pipo", "jug"], "Pipo vỗ cánh xoay tròn trên nắp; nắp xoay theo… bốp! Nắp bật ra.", { beat: "Bé nhất mở được", sfx: ["n_flap", "n_pop"] }),
    shot(2.4, "Trung cảnh", [955, 690, 1.45], { x: 955, w: 860 }, ["toro", "bruno", "jug"], "Toro và Bruno tròn mắt nhìn lại lần hai, vội chạy tới.", { toro: 700, bruno: 1200, tf: "surprised", bf: "surprised", sfx: ["toro_hum", "bruno_gasp"], vsee: ["jug"] }),
    shot(2.6, "Cận trung", [975, 735, 1.9], { x: 985, w: 560, y: 790 }, ["toro", "jug"], "Bruno nâng bình rót đầy hai cốc và một giọt lên đĩa cho Pipo; Toro nhấp nhổm rồi vỗ tay mừng.", { bruno: 1090, tf: "happy", bf: "happy", sfx: ["n_splash"] }),
    shot(1.7, "Trung cảnh", [965, 700, 1.7], { x: 935, w: 600, y: 760 }, ["toro", "bruno", "cupA"], "Bruno nhấc cả hai cốc, đưa cho Toro một cốc.", { toro: 800, bruno: 1015, tf: "happy", bf: "happy", sfx: ["cup"], vsee: ["cupA", "cupB"] }),
    shot(0.9, "Cận chèn", [890, 730, 2.7], { x: 885, w: 430, y: 745 }, ["cupA", "cupB", "clink"], "Hai cốc lấy đà rồi chạm miệng nhau: keng!", { toro: 800, bruno: 1015, tf: "happy", bf: "happy", beat: "Cụng cốc", sfx: ["clink", "n_chime"] }),
    shot(2.2, "Trung cảnh", [955, 695, 1.75], { x: 940, w: 620, y: 740 }, ["toro", "bruno", "pipo"], "Cả hai ngửa cổ uống gần cạn rồi đặt cốc xuống; Pipo mổ giọt nước ép trên đĩa.", { toro: 800, bruno: 1015, tf: "happy", bf: "happy", sfx: ["bruno_cheer", "cup"], vsee: ["toro", "cupB"] }),
  ], "morning"),
  day("s05", "Vặn lại", [
    shot(4.4, "Trung cảnh", [980, 690, 1.6], { x: 960, w: 700 }, ["toro", "bruno", "jug"], "Bruno hài lòng, tốt bụng 'bảo quản giúp': vặn nắp lại RẮC… RẮC… RẮC!", { bruno: 1070, tf: "happy", bf: "happy", sfx: ["n_tick", "bruno_hmm"], vsee: ["bruno", "jug"] }),
    shot(3.6, "Cận trung", [880, 745, 1.8], { x: 860, w: 620 }, ["toro", "jug"], "Toro đứng hình, chớp mắt hai cái, rồi chậm rãi rụt hẳn vào mai. Khung hình khép tròn.", { bruno: 1070, tf: "surprised", bf: "happy", beat: "Callback cái nắp", sfx: ["blink", "toro_hum"], to: [850, 770, 2.2] }),
  ], "morning"),
];

export function timeline() {
  let clock = 0;
  return SCENES.flatMap((scene) => {
    let local = 0;
    return scene.shots.map((shot, i) => {
      const round = (v) => Math.round(v * 1000) / 1000;
      const entry = { ...shot, id: `${scene.id}-${String(i + 1).padStart(2, "0")}`, scene: scene.id, env: shot.env ?? scene.env, light: scene.light, local: round(local), start: round(clock), end: round(clock + shot.dur) };
      local += shot.dur;
      clock += shot.dur;
      return entry;
    });
  });
}
