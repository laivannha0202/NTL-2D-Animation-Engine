// Plan of one episode, under 5 minutes: the source for `npm run storyboard -- <id>`
// (shot list, timeline, boards, animatic). Fill the fields, delete what the story does not need.
//
// Logline:    one sentence, readable with the sound off.
// Cast:       only who the story needs.
// Locations:  house kitchen living yard workshop.
// Beats:      calm opening → incident → escalation → reversal → cooperation → ending gag.

export const EPISODE = { code: "__CODE__", title: "__CODE__", titleVi: "", series: "Chestnut Valley Pals" };

// actors: [id, x, { to, run, yaw, face, act, pose }]; props: [name, x, y, options]
const at = (id, x, o = {}) => [id, x, o];

export const SCENES = [
  {
    id: "s01", name: "Mở đầu", env: "yard", light: "Nắng ấm", music: "morning", ambience: "garden",
    shots: [
      {
        dur: 4, size: "Trung cảnh", cam: [960, 640, 1.4],
        purpose: "Giới thiệu nhân vật và điều họ muốn",
        actors: [at("bruno", 700, { face: "happy", yaw: 0.4 })], props: [],
        action: "Hành động chính.", gaze: "Mắt nhìn gì.", secondary: "Hành động phụ.",
        anim: "Ghi chú diễn hoạt.", beat: "Cú hài (nếu có).", sfx: ["pipo_tweet"], move: "Giữ",
      },
    ],
  },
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
