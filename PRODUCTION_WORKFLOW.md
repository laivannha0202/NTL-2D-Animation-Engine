# Quy trình làm một tập

| Bước | Đầu ra | Lệnh | Cần AI? |
|---|---|---|---|
| 1. Ý tưởng, kịch bản | 4–10 nhịp, mỗi nhịp một câu | — | có |
| 2. Khung tập | `episodes/<id>/` (`episode.json`, `storyboard.js`, `scenes/s01.js`, cảnh kết `scenes/end.js` và `end-vertical.js` từ `templates/`) | `npm run new -- ep002` | không |
| 3. Thêm cảnh | `scenes/<tên>.js` | `npm run scene -- ep002 s02` | không |
| 4. Animatic (storyboard) | pose chính, chưa chau chuốt | `npm run sheet -- ep002` | có |
| 5. Diễn xuất | keyframe, biểu cảm, `sfx` | `npm run frame -- ep002 3.5` | có |
| 6. Xem thử | 640×360 | `npm run preview -- ep002` | không |
| 6b. Liên tục | khung tay, đuôi, squash cần xem lại; chân trượt (px/frame) | `npm run motion -- ep002` | có |
| 6c. Kiểm trước khi render | đạo cụ, liên tục, máy quay, tiếng; `CRITICAL`/`HIGH` phải hết | `npm run check -- ep002` (và `--profile vertical`) | không |
| 7. Render | `output/ep002-full.mp4` | `npm run render -- ep002` | không |
| 8. QA | `output/ep002-full.qa.json` | `npm run qa -- ep002` | không |
| 9. Bản dọc, HD | | `--profile vertical` / `hd` | không |
| 9b. Trọn vòng 6c–9 | báo cáo `quality/episodes/ep002.json` | `npm run improve -- ep002 --final` | không |
| 10. Người dùng duyệt | khoá tập khỏi sửa tự động | `npm run approve -- ep002` | — |

Làm bằng 2.5D: `docs/PRODUCTION_2_5D.md`. Các bước 6–9 gộp trong một lệnh: `npm run produce -- <id>`; cả ba tập: `npm run produce:all` hoặc `scripts\produce-all.ps1`. Chạy lại là làm tiếp chỗ dở.

Tập Chestnut Valley Pals: viết `episodes/<id>/storyboard.js`, chạy `npm run storyboard -- <id>` để sinh shot list, timeline, bảng và animatic (`<id>-animatic`). Âm thanh: `AUDIO_LIBRARY.md`; chuyển động: `ANIMATION_LIBRARY.md`.

Cảnh nhiều nhân vật: dùng `scene()` của `src/story/director.js` (cast, shots, `see`); tiếng bước chân, máy bám và kiểm tra "không mất nhân vật" suy ra từ cùng dữ liệu. `episode.json` có `filename` thì video ra `<filename>-FULL.mp4` / `-VERTICAL.mp4`. Khi đã có `episode.json`, `storyboard` sinh thêm `*_FINAL_SHOT_LIST.json`, `*_FINAL_STORYBOARD.md` từ cảnh đã dựng (mô tả shot ở `shot-notes.json`). Thumbnail, poster, bìa Shorts (`shorts.js`): `art/*.js`, `npm run art -- <id>`.

`npm run audio -- ep002` chỉ tạo WAV. `npm run clean` xoá segment cũ, `clean -- --all` xoá toàn bộ cache.
Lỗi giữa chừng: chạy lại `render`; cảnh đã xong được giữ.

## Âm thanh

Danh mục: `AUDIO_LIBRARY.md`. Nhạc theo cảnh: `music: [[t, mood, bpm]]`; không khai báo thì không có.
Thêm tiếng mới: một hàm trong `FOLEY` (`pipeline/foley.mjs`), một dòng trong `pipeline/catalog.mjs`, rồi `npm run catalog`.
File âm thanh ngoài: ghi nguồn và giấy phép vào `src/assets/audio/licenses.json`, thiếu thì pipeline từ chối. Kiểm kê: `npm run sounds`.

## Nhân vật mới

Tạo `src/assets/characters/<tên>.js` theo mẫu `ti.js`: gốc toạ độ giữa hai chân, `draw(c, pose(t), t)`, dùng chung `face.js`.
Giữ màu trong hằng số ở đầu file để nhất quán giữa các tập.

## Tiết kiệm token

- Một phiên OMP cho một tập; trạng thái nằm trong file.
- Skill `ntl-2d-production` chỉ nạp mô tả; tài liệu chi tiết đọc khi cần. Nén ngữ cảnh do OMP làm sẵn (`compaction`).
- `AGENTS.md` được OMP nạp tự động, thay cho việc giải thích lại dự án.
- Xem một contact sheet thay vì nhiều frame; để script QA phán xét phần đo được.
- Sonnet cho dựng cảnh, Haiku cho việc cơ khí. Không chạy nhiều agent cho cùng một cảnh.
- Memory backend của OMP đang tắt. Bật `local` sẽ tốn thêm request để tổng hợp; `AGENTS.md` đủ cho hiện tại.

## Lưu ý khi dựng

- Cảnh nối nhau phải khớp vị trí nhân vật và đạo cụ; `npm run check` kiểm việc này với đạo cụ khai trong `props`. Thời gian trôi giữa hai cảnh: khai `lapse` và một chuyển cảnh.
- Kiểm tra khung dọc bằng `npm run sheet -- <ep> --profile vertical`.
- Tập mới từ `npm run new` chạy ngay được; điền `storyboard.js` rồi sửa cảnh mẫu.
