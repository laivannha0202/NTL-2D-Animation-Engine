# Kiểm trước khi giao

## Máy kiểm
- `npm run qa -- <id>` (cả `--profile vertical`): codec, frame, đen, hình đứng, nhảy cảnh, so frame nguồn, loudness, peak, đồng bộ track, chủ thể trong khung.
- `npm run motion -- <id>`: xem từng cờ. `hand` lớn là cử chỉ nhanh có chủ ý hay giật; `limits` là pose ép ngoài giới hạn model sheet.
- Sửa nhân vật (chỉ khi được duyệt): `npm run registry`, `npm run validate`, `npm run design`. Thêm act hoặc tiếng: `npm run catalog`, `npm test`.

## Mắt kiểm trên contact sheet
- Ý định đọc được khi tắt tiếng; mắt nhìn đúng vật.
- Không tay/cánh rời thân, không chân chìm, không đạo cụ che mặt.
- Hiệu ứng không che nhân vật; khung dọc không cắt người.
- An toàn trẻ em theo bảng trong `SERIES_BIBLE.md`.

## Chỉ người kiểm được
Độ mượt ở tốc độ thật, độ hài, giọng và cân bằng âm thanh. Đồng bộ track của QA không chứng minh tiếng khớp hành động; tiếng khớp nhờ sinh từ cùng dữ liệu chuyển động.
