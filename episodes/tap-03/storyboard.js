// TAP-03 "Suỵt! Gấu Đang Ngủ": shot durations, cameras and one action line per shot.
// The built scenes read their shots from here (common.js shotsOf), so this is the single clock.
//
// Logline: BRUNO sleeps so deeply that his sleep bubble lifts him off the sofa like a balloon;
// his friends do everything to keep it quiet, yet only the tiniest sound of all wakes him.

export const EPISODE = { code: "TAP-03", title: "Shh! The Bear Is Asleep", titleVi: "Suỵt! Gấu Đang Ngủ", series: "Chestnut Valley Pals" };

export const SOFA = 640, SEAT = 742, FLOOR = 900;

const bruno = (o = {}) => ["bruno", o.x ?? SOFA, { y: o.y ?? SEAT, yaw: 0.45, face: "normal", pose: "asleep", ...(o.to && { to: o.to }), ...o.extra }];
const on = (who, x, yaw, face, o = {}) => [who, x, { y: FLOOR, yaw, face, ...o }];
const bubble = (x, y, r, toR = r, o = {}) => ["bubble", x, y, { front: true, r, toR, ...o }];

// cam/to: [x, y, zoom] landscape; v: vertical { x, w }; see / vsee: who must stay on screen.
const shot = (dur, size, cam, v, see, action, o = {}) => ({
  dur, size, cam, v, see, action, actors: o.actors, props: o.props ?? [],
  purpose: o.purpose ?? action, gaze: o.gaze ?? "Nhìn bong bóng", secondary: o.secondary ?? "—",
  anim: "motion 3, tay góc 3/4", beat: o.beat ?? "—", sfx: o.sfx ?? [], ...(o.to && { to: o.to }), ...(o.vsee && { vsee: o.vsee }),
});

const day = (id, name, shots, music) => ({ id, name, env: "living", light: "Nắng trưa dịu qua cửa sổ", music, ambience: "living", shots });

export const SCENES = [
  day("s01", "Bong bóng ngủ", [
    shot(3.0, "Cận", [740, 545, 2.5], { x: 740, w: 470 }, ["bruno"], "Bruno ngủ say; bong bóng ở mũi phồng to rồi xẹp theo tiếng ngáy.", { actors: [bruno()], props: [bubble(735, 560, 20, 70)], sfx: ["bruno_hmm"], beat: "Mở màn bằng hình lạ" }),
    shot(3.5, "Trung cảnh rộng", [900, 640, 1.35], { x: 880, w: 760 }, ["bruno", "mimi"], "Mimi rón rén từ cửa cuối phòng đi tới, thấy bạn ngủ thì mỉm cười, đưa tay lên miệng: suỵt.", { actors: [bruno(), on("mimi", 1450, -0.75, "happy", { to: 1090 })], props: [bubble(735, 560, 50)], sfx: ["mimi_ooh"], vsee: ["bruno"] }),
    shot(5.0, "Trung cảnh rộng", [1080, 640, 1.3], { x: 1130, w: 780 }, ["mimi", "zipp"], "Zipp từ cửa cuối phòng lao tới, kêu bíp bíp; Mimi chặn lại. Zipp phanh, bíp thêm một tiếng: bong bóng to lên một nấc. Cả hai đứng hình.", { actors: [bruno(), on("mimi", 1080, 0.7, "scared"), on("zipp", 1750, -0.75, "happy", { to: 1280 })], props: [bubble(740, 555, 50, 85)], sfx: ["zipp_beep", "n_skid", "zipp_beep"], vsee: ["mimi"] }),
  ], "sneaky"),
  day("s02", "Chồng sách", [
    shot(3.5, "Trung cảnh", [1200, 660, 1.45], { x: 1310, w: 780 }, ["mimi", "zipp", "pipo"], "Pipo từ cuối phòng bay tới đậu lên chồng sách, khoái chí nhại tiếng ngáy.", { actors: [on("mimi", 1040, 0.7, "scared"), on("zipp", 1230, 0.7, "surprised"), on("pipo", 1440, -0.7, "happy", { y: 690, act: "fly" })], props: [["stack", 1440, FLOOR, {}]], sfx: ["pipo_tweet", "pipo_mimic"], vsee: ["zipp"] }),
    shot(4.5, "Trung cận", [1430, 690, 1.8], { x: 1395, w: 710 }, ["mimi", "zipp"], "Chồng sách nghiêng trái, nghiêng phải; Mimi ôm, Zipp vươn tay đỡ. Vừa kịp đứng yên!", { actors: [on("mimi", 1330, 0.7, "panic", { act: "help" }), on("zipp", 1560, -0.7, "panic", { pose: "extend" }), on("pipo", 1440, -0.7, "surprised", { y: 690 })], props: [["stack", 1440, FLOOR, { sway: 0.14 }]], sfx: ["n_servo", "stretch"] }),
    shot(2.5, "Trung cảnh rộng", [1080, 640, 1.25], { x: 1300, w: 800 }, ["mimi", "zipp"], "Zipp mừng quá kêu 'xong!': cả chồng sách đổ RẦM. Ba bạn nhắm tịt mắt.", { actors: [bruno(), on("mimi", 1250, 0.7, "scared"), on("zipp", 1620, -0.7, "scared"), on("pipo", 1440, -0.7, "scared", { y: 560, act: "fly" })], props: [bubble(740, 555, 85), ["stack", 1440, FLOOR, { sway: 1.2 }]], sfx: ["zipp_done", "n_thud"], beat: "Quy tắc ba: tiếng thứ ba to nhất" }),
    shot(2.4, "Cận", [760, 510, 1.7], { x: 740, w: 640 }, ["bruno"], "Bruno không tỉnh, còn hít một hơi thật sâu: bong bóng phình khổng lồ.", { actors: [bruno()], props: [bubble(800, 500, 85, 190)], sfx: ["stretch"], beat: "Đảo ngược: ồn mà ngủ say hơn" }),
  ], "suspense"),
  day("s03", "Gấu bay", [
    shot(3.0, "Trung cảnh rộng", [740, 490, 1.22], { x: 720, w: 800 }, ["bruno"], "Bong bóng nhấc mông Bruno khỏi ghế: gấu bay lên như quả bóng!", { actors: [bruno({ y: 640 })], props: [bubble(800, 330, 200, 220)], sfx: ["whistle"], beat: "Bất ngờ lớn nhất tập" }),
    shot(2.0, "Cận trung", [1270, 640, 1.8], { x: 1270, w: 560 }, ["mimi", "zipp"], "Mimi và Zipp từ từ ngước lên, mắt tròn xoe.", { actors: [on("mimi", 1190, -0.6, "surprised", { pose: "lookUp" }), on("zipp", 1360, -0.6, "surprised", { pose: "lookUp" })], sfx: ["mimi_ooh"] }),
    shot(7.0, "Toàn cảnh", [900, 510, 1.1], { x: 1130, w: 860, follow: ["bruno", "mimi", "zipp"], min: 800, max: 860 }, ["bruno", "zipp"], "Bruno trôi ngang và lùi sâu vào phòng; Zipp vươn tay giữ chân gấu, bị kéo đi. Mimi đẩy phụ, hai bạn dắt gấu vòng sau đống sách rồi ra trước, về ghế như dắt bóng bay.", { actors: [bruno({ x: 1120, to: 700, y: 600 }), on("zipp", 1180, -0.7, "panic", { to: 800, pose: "extend" }), on("mimi", 1330, -0.7, "angry", { to: 960, act: "help" })], props: [bubble(1200, 290, 210, 210, { to: 780 })], sfx: ["n_servo", "n_skid", "n_motor"], beat: "Dắt gấu như dắt bóng bay", vsee: ["bruno", "mimi", "zipp"] }),
  ], "chase"),
  day("s04", "Đừng mổ!", [
    shot(3.0, "Trung cảnh rộng", [860, 470, 1.18], { x: 880, w: 840, to: { x: 930 } }, ["bruno", "pipo"], "Pipo ở góc xa mê đồ lấp lánh: mắt sáng lên, bay từ xa tới sát bong bóng.", { actors: [bruno({ x: SOFA, y: 600 }), on("pipo", 1250, -0.75, "happy", { y: 360, to: 1010, act: "fly" })], props: [bubble(720, 290, 210)], sfx: ["n_sparkle", "pipo_tweet"], vsee: ["bruno"] }),
    shot(3.6, "Trung cảnh", [980, 545, 1.42], { x: 875, w: 845 }, ["pipo", "mimi", "zipp"], "Mỏ tiến lại thật chậm… Mimi và Zipp lắc đầu lia lịa. Pipo dừng, gật đầu, quay đi. Phù!", { actors: [bruno({ x: SOFA, y: 600 }), on("pipo", 985, -0.75, "normal", { y: 330, act: "fly" }), on("mimi", 1000, -0.6, "panic", { act: "surprise" }), on("zipp", 1160, -0.6, "panic")], props: [bubble(720, 290, 210)], sfx: ["n_alert", "n_flap"], vsee: ["pipo", "bruno", "mimi", "zipp"] }),
    shot(1.8, "Cận", [930, 320, 1.9], { x: 920, w: 760 }, ["pipo"], "Pipo quay lưng, cái đuôi quệt nhẹ vào bong bóng… BỐP!", { actors: [on("pipo", 960, 0.8, "happy", { y: 330, act: "fly" })], props: [bubble(720, 290, 210)], sfx: ["n_pop"], beat: "Đánh lừa: tưởng thoát rồi", vsee: ["pipo", "bruno"] }),
    shot(3.6, "Trung cảnh rộng", [820, 600, 1.3], { x: 780, w: 800 }, ["bruno", "mimi", "zipp"], "Bruno rơi êm xuống ghế, nảy tưng hai cái… vẫn ngủ khò, bong bóng bé xíu lại hiện ra.", { actors: [bruno(), on("mimi", 1040, -0.7, "scared"), on("zipp", 1190, -0.7, "scared"), on("pipo", 1330, -0.7, "scared", { y: 480, act: "fly" })], props: [bubble(735, 560, 8, 40)], sfx: ["n_spring", "n_thud"], vsee: ["bruno"] }),
  ], "suspense"),
  day("s05", "Tách!", [
    shot(4.0, "Trung cảnh", [900, 690, 1.45], { x: 880, w: 800 }, ["bruno", "mimi", "zipp", "pipo"], "Ba bạn mệt lử, ngồi tựa vào nhau trước ghế rồi ngủ luôn. Yên lặng tuyệt đối.", { actors: [bruno(), on("mimi", 960, 0.4, "tired", { pose: "asleep", y: 940 }), on("zipp", 1100, -0.4, "tired", { y: 940 }), on("pipo", 1100, -0.4, "tired", { y: 740 })], props: [bubble(735, 560, 40)], sfx: ["mimi_ooh"], vsee: ["mimi", "zipp"] }),
    shot(2.6, "Cận", [900, 650, 1.8], { x: 868, w: 670 }, ["bruno", "pipo"], "Bong bóng tí hon của Pipo nổ 'tách' bé xíu: Bruno mở bừng mắt!", { actors: [["bruno", SOFA, { y: SEAT, yaw: 0.45, face: "surprised", pose: "seated" }], on("mimi", 960, 0.4, "tired", { pose: "asleep", y: 940 }), on("zipp", 1100, -0.4, "tired", { y: 940 }), on("pipo", 1100, -0.4, "tired", { y: 740 })], sfx: ["n_tick", "bruno_gasp"], beat: "Callback: tiếng nhỏ nhất mới đánh thức", vsee: ["bruno"] }),
    shot(4.0, "Trung cảnh", [860, 660, 1.5], { x: 860, w: 760 }, ["bruno", "mimi", "zipp"], "Bruno vươn vai sảng khoái, thấy ba bạn đang ngủ, mỉm cười, đưa tay lên miệng: suỵt.", { actors: [["bruno", SOFA, { y: SEAT, yaw: 0.45, face: "happy", pose: "seated" }], on("mimi", 960, 0.4, "tired", { pose: "asleep", y: 940 }), on("zipp", 1100, -0.4, "tired", { y: 940 }), on("pipo", 1100, -0.4, "tired", { y: 740 })], sfx: ["bruno_yum"], vsee: ["bruno", "mimi"] }),
    shot(3.9, "Trung cảnh rộng", [885, 640, 1.28], { x: 880, w: 880 }, ["bruno", "mimi", "zipp"], "Bụng Bruno réo ẦM ẦM: ba bạn bật dậy! Bruno cười trừ, xoa bụng. Khung hình khép tròn.", { actors: [["bruno", SOFA, { y: SEAT, yaw: 0.45, face: "smug", pose: "seated" }], on("mimi", 960, -0.5, "surprised", { act: "surprise" }), on("zipp", 1120, -0.5, "surprised", { act: "surprise" }), on("pipo", 1120, -0.5, "surprised", { y: 600, act: "fly" })], sfx: ["stomach", "bruno_oh"], beat: "Cú hài cuối", vsee: ["bruno", "mimi"], to: [760, 640, 1.8] }),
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
