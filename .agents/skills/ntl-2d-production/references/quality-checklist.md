# Kiểm trước khi giao

## Máy kiểm
- `npm run qa -- <id>` (cả `--profile vertical`): codec, metadata Rec.709, frame, đen, hình đứng, nhảy cảnh, so frame nguồn, loudness, đỉnh thật ≤ −1 dBTP, mono, đồng bộ track, chủ thể trong khung.
- `npm run audio -- <id> --stems` khi cần nghe riêng từng lớp.
- `npm run motion -- <id>`: xem từng cờ. `hand` lớn là cử chỉ nhanh có chủ ý hay giật; `limits` là pose ép ngoài giới hạn model sheet.
- Sửa nhân vật (chỉ khi được duyệt): `npm run registry`, `npm run validate`, `npm run design`. Thêm act hoặc tiếng: `npm run catalog`, `npm test`.

## Mắt kiểm trên contact sheet
- Ý định đọc được khi tắt tiếng; mắt nhìn đúng vật.
- Không tay/cánh rời thân, không chân chìm, không đạo cụ che mặt.
- Hiệu ứng không che nhân vật; khung dọc không cắt người.
- An toàn trẻ em theo bảng trong `SERIES_BIBLE.md`.
- Cảnh kết: chữ đủ dấu, biểu tượng nảy lần lượt, cú hài đọc được; bản dọc trống 20% dưới và 15% phải.

## Âm thanh
- Đối chiếu `output/*.cues.json` với sự kiện trên hình: đủ tiếng, không thừa, không chồng ở khoảnh khắc chính. Bước chân chỉ khi chạm đất.
- `surface` và `ambience` khớp với hình.

## Chỉ người kiểm được
Chuyện, cảm xúc, độ mượt ở tốc độ thật, độ hài, nhịp dựng, giọng, nhạc và cân bằng: xem cả phim; thêm một lần tắt tiếng và một lần chỉ nghe (tai nghe, loa, điện thoại, mono). Đồng bộ track của QA không chứng minh tiếng khớp hành động.
Agent không nghe được và không xem liên tục được thì phải nói rõ, không coi QA pass là nghiệm thu.

## Chấm điểm (nội bộ, 100)
Chuyện 15, diễn xuất 15, hoạt hình 20, mỹ thuật 10, máy quay và dựng 10, thiết kế âm thanh 15, phối và đồng bộ 10, nhất quán kỹ thuật 5. Mục tiêu 90. Chỉ chấm mục đã quan sát; lỗi nghiêm trọng (an toàn, bản quyền, hỏng hình/tiếng, không hiểu chuyện) là không đạt dù tổng cao.
