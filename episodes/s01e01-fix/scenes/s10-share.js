// The scene of s01e01, with every body inside its design's limits. Time has passed since the
// landing: the table is laid and everybody has gathered round it.
import own from "../../s01e01/scenes/s10-share.js";

export default own.vary(({ shots }) => ({
  limits: true,
  lapse: "sau cú hạ cánh: cả nhóm đã quây quanh bàn tiệc, bánh đã bày",
  // The close shot of BRUNO looks past TORO sitting in front of the table.
  shots: shots.map((s) => (s.t === 4 ? { ...s, crop: "cận BRUNO ôm đĩa; TORO ngồi tiền cảnh, cắt có chủ ý" } : s)),
}));
