# Kế hoạch một tập (dưới 5 phút)

## Kịch bản
`episodes/<id>/<CODE>_SCRIPT.md`: mỗi cảnh một đoạn tả điều nhìn thấy (và lời thoại, nếu dự án có). Cấu trúc và độ dài theo Series Bible và thể loại. Mẫu đã dựng: `episodes/s01e01/S01E01_SCRIPT.md`.

## storyboard.js (nguồn duy nhất của shot list, timeline, bảng, animatic)
Mỗi shot: `purpose` (mục đích kể chuyện), `actors` (ai, ở đâu, `face`, `act`), `action`, `gaze`, `secondary`, `cam`/`to`/`move`, `sfx`, `dur`, `beat`. Điểm đầu và cuối do `timeline()` tính. Ghi thêm trong `action` khi cần: đạo cụ đang ở đâu, chuyển cảnh, màu và hướng sáng.

## Tệp của một tập
| Tệp | Nội dung |
|---|---|
| `episode.json` | `title`, `filename`, `fps`, `mix`, `scenes` (cấu hình xuất) |
| `scenes/sNN-ten.js` | `scene()`: cast, `things`, shots, `acts`, `fx`, `smears`, `holds`, `sfx` |
| `shot-notes.json` | mỗi cảnh một mảng, một câu cho mỗi shot; có thì `storyboard` sinh bảng bản dựng |
| `art/*.js` | thumbnail, poster |

Cấu hình render và ngưỡng loudness: `config/render.json`. QA giữ trong khung những gì `see` của shot liệt kê.

## Cảnh trong engine
- World 1920×1080, sàn `y=880`; bối cảnh: `house kitchen living yard workshop`.
- `x`, `y`, `yaw`, `air`, `face` là giá trị hoặc keyframe `[t, v, easing]` (`linear inQuad outQuad inOutSine outBack hold`).
- `watch` trỏ tên diễn viên hoặc mục trong `things`.
- Shot: `{ t, x, y, zoom, to, see, v: { x, w } }`; thay `x, y, zoom` bằng `follow: [tên]` để bám. `v` là khung dọc.
- Góc máy: toàn cảnh zoom 1–1.2, trung 1.4–1.8, cận 2.2–2.7. Cắt ở lúc đổi ý, đẩy máy khi giữ cảm xúc.
- Cảnh nối nhau phải khớp vị trí nhân vật; chuyển cảnh `iris wipe fade`.
