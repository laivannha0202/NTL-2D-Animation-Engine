# Kiến trúc

```mermaid
flowchart LR
  E[episode.json + scenes] --> H[Hash theo scene]
  H -->|cache trung| S[Segment MP4]
  H -->|thay doi| C[Chrome headless x N]
  C --> F[FFmpeg QSV hoac x264]
  F --> S
  E --> A[Tong hop am thanh WAV]
  S --> M[Concat + mastering + AAC, đo lại]
  A --> M
  M --> Q[QA]
  E --> K[check: không cần render]
  K --> I[improve: sửa an toàn, thử, giữ hoặc trả lại]
  Q --> I
```

## Thư mục

| Đường dẫn | Vai trò |
|---|---|
| `src/engine/` | `math` (keyframe, easing, IK), `motion` (walk/run, hop, squash, anticipation, blink), `draw` (limb, shadow, particle, sprite sheet, transition), `stage` (camera, parallax, shake, ánh sáng, khung dọc) |
| `src/assets/` | Nhân vật, đạo cụ, bối cảnh dùng lại giữa các tập |
| `src/engine/rig.js` | Rig xoay góc: nhân vật là danh sách bộ phận trong không gian (ngang, y, trước), một `yaw` cho mọi góc |
| `src/design/` | Bảng duyệt và model sheet (`npm run design`), phép đo pixel cho `npm run validate` |
| `ASSET_REGISTRY.json` | Sinh từ module nhân vật (`npm run registry`), không sửa tay |
| `episodes/<id>/` | `episode.json` và `scenes/*.js` |
| `pipeline/` | CLI, render, CDP, audio, QA, benchmark |
| `cache/`, `output/`, `renders/` | Sinh ra được, không vào Git |

## Lớp diễn (`src/story/`)

`director.js` (cảnh, máy quay, khung dọc) → `motion2.js` (pose từng diễn viên, tay cố định độ dài, ánh mắt, tiếng từ chuyển động) → `locomotion.js` (`motion: 3`: lịch bước, khoá chân, IK gối), `acts.js`, `comedy.js` (diễn xuất; hài opt-in gồm `timeWarp`, smear, bụi). `animatic.js` phát `storyboard.js` của bất kỳ tập nào. `director.js` và `motion2.js` còn gắn với dàn nhân vật `src/assets/characters/cast.js`: series khác cần thay cast, `ARMS`, `STYLE`, `PERSONA`, `VOCAL`.

Catalog (`pipeline/catalog.mjs`) và `pipeline/motion-check.mjs` đọc cùng mã đang chạy.

`props.js` (đạo cụ có vòng đời: nhặt, mang, trao, đặt, rơi), `liquid.js`, `camera.js` (cỡ cảnh và chuyển động máy), `score.js` (nhạc theo cảm xúc), `beats.js` (đồng hồ của một gag), `recorded.js` (bản thu thay tiếng tổng hợp). `src/assets/environments/looks.js`: bảng màu và ánh sáng theo tên.

**Tay và đạo cụ không phụ thuộc vòng:** đạo cụ lấy vị trí từ dáng của người cầm *khi chưa ràng buộc*; sau đó tay mới được giải IK đúng vào điểm nắm. Khom người trước khoá chân, nên chân vẫn đứng yên và gối gập.

## Pipeline kiểm và sửa

| File | Việc |
|---|---|
| `env.mjs` | Tìm công cụ, thử encoder thật, theo dõi mọi tiến trình con: thoát kiểu nào cũng không để sót FFmpeg hay Chrome |
| `render.mjs` | Encoder có hạn giờ, dự phòng `h264_qsv → h264_nvenc → libx264`; segment có `.sha256`, hỏng hoặc thiếu dấu thì dựng lại |
| `master.mjs` | Âm lượng, limiter đỉnh thật (4×), mã hoá AAC rồi **đo chính file AAC**; tối đa 5 lần, không đạt thì báo lỗi |
| `check.mjs`, `issues.mjs` | Lỗi có cấu trúc (id, cảnh, frame, mức, kỳ vọng, nguyên nhân, cách sửa) |
| `improve.mjs` | Thử từng cách sửa trong bộ nhớ, giữ nếu tốt hơn và không khổ nào xấu đi; giới hạn 3 vòng, 40 lần thử, 30 phút; chỉ ghi `tuning.json` và `quality/` |
| `learning/` | `policy` cách sửa và giới hạn, `history` sổ ghi, `features` hoàn cảnh của lỗi, `ranker` xếp thứ tự, `evaluate` giữ lại từng tập để so với quy tắc, `rollback` trạng thái tốt cuối cùng và sổ phục hồi |
| `produce.mjs` | Trọn một tập; `produce-all` bỏ qua tập đã xong từ cùng nguồn |
| `regress.mjs` | Băm vài frame mỗi cảnh của mọi tập, so với `quality/baseline.json` |
| `audio-audit.mjs` | Kiểm kê file âm thanh |

## Bất biến

- **Frame là hàm thuần của `t`.** Không `Math.random`, không đồng hồ. Nhiễu dùng `rand(n)`. `renderFrame` bọc `save/restore` để state canvas không rò sang frame sau.
- **Lịch bước** mô phỏng 240 Hz trên toàn đường đi, một lần cho mỗi diễn viên và khổ hình, rồi chỉ đọc; kết quả không phụ thuộc thứ tự hỏi frame. Khoá chân là bước cuối, sau mọi act: nghịch đảo đúng phép biến đổi của `drawRig`.
- **Chuyển động phụ** (râu, chỏm lông) lấy mẫu pose ở `t - 0.1`, nên không cần state.
- **Một nguồn thời gian.** `sfx` của scene dùng cùng hằng số với animation; vị trí sample = `(frameBắtĐầu/fps + t) * 48000`.
- **Toạ độ world 1920×1080**, mặt đất `y=880`. Khung dọc dùng `scene.vertical(t) → {x, w}`.

## Định dạng scene

```js
export default {
  id, duration,                       // giây
  transitionIn, transitionOut,        // "iris" "wipe" "fade" "leaves" "whip" "dissolve", hoặc { type, duration, direction, color }
  irisAt, shake: [[t, cường độ]],
  camera: (t) => ({ x, y, zoom, rot }),
  vertical: (t) => ({ x, w }),
  sfx: [[t, "boing", { gain, rate, pan, dur, on, contact }]], // on: ai hoặc vật nào kêu
  cuts: [t],                          // cắt máy có chủ ý, QA cho phép
  music: [[t, mood, bpm]], ambience,  // nhạc và âm nền theo cảnh
  recordings: [[t, file, { stem, gain, dur, from, fadeIn, fadeOut, bed }]], // bản thu, luôn ngoài stem music
  light: false,                       // tắt lớp ánh sáng (bảng thiết kế)
  draw(g, t) {},                      // g.c = context, g.layer(depth, fn) = parallax
};
```

## Cache

Khoá = SHA-256 của scene, mọi file nó `import` (đệ quy), `stage.js`, `player.html`, kích thước, fps, encoder, chất lượng và số frame.
Segment ghi vào `*.<pid>.partial.mp4` rồi mới đổi tên và đóng dấu SHA-256, nên render bị ngắt chạy tiếp được và file hỏng không bao giờ được dùng lại.
Chuyển cảnh nằm trong từng scene, nên các scene độc lập với nhau.

## Quyết định

| Chọn | Lý do |
|---|---|
| CDP qua pipe, tự viết | Không cần `puppeteer-core`: không thêm dependency, không mở cổng TCP |
| Canvas 2D raster CPU | Kết quả xác định; readback rẻ |
| JPEG 0.97 cho đường frame, PNG cho ảnh tĩnh và QA | JPEG nén nhanh hơn PNG (52 so với 74 ms/frame) |
| Một Chrome mỗi worker | Lỗi một worker không kéo theo worker khác |
| Không dùng SVG, GSAP, Remotion, HyperFrames | Canvas đủ cho rig hiện tại |

Chrome chạy với profile tạm, chặn phân giải DNS, và `--allow-file-access-from-files` để nạp ES module.
Scene là code thực thi: **chỉ chạy scene bạn tin tưởng.**

## Chế độ 2.5D

`src/engine/modes.js` đọc `render` của tập; không có hoặc `2d` thì đường vẽ cũ chạy nguyên. Phép chiếu, bóng, máy bám, vật lý và âm thanh theo khổ hình: `docs/ENGINE_2_5D_ARCHITECTURE.md`.
