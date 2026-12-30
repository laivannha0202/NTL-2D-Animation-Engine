# Phụ đề và gói duyệt (REVIEW.html)

Mọi phép thử dùng **DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ**.

| Phần | Trạng thái | Bằng chứng |
|---|---|---|
| Tạo phụ đề, SRT, WebVTT, đọc SRT, bộ kiểm tra | PASS (dữ liệu mô phỏng) | `tests/v4/subtitles.test.mjs` |
| T23: mốc thời gian phim dài | PASS, chỉ là kiểm thử timeline; không render video dài | cùng tệp trên |
| REVIEW.html, đọc phản hồi | PASS trên Brave, Linux, mở bằng `file://` | `tests/v4/review.test.mjs`, `review-desktop.png`, `review-phone.png` |
| REVIEW.html trên Windows | SKIPPED: phiên này chạy Linux | |
| Phụ đề với giọng TTS thật | PASS trên một mẫu (5 câu); người xem chưa duyệt | |
| Điểm cảm nhận của người dùng | NEEDS_REVIEW: phiếu để trống | |

Kết quả `node --test` cho 2 tệp: 12/12 đạt. Có thêm mẫu lấy mốc từ giọng TTS thật (`tests/v4/fixtures/subtitles/real-tts.json`); trong mẫu dọc còn 1 phụ đề 21,6 ký tự/giây do giọng đọc không có chỗ nghỉ.

| Đo trên máy này (timeline mô phỏng 6,95 phút, 150 câu) | Giá trị |
|---|---|
| Tạo 121 phụ đề | 146 ms |
| Kiểm tra lại | 15 ms |
| RSS của tiến trình | 67 MB |

Giọng mô phỏng trong phép đo này đọc nhanh hơn 17 ký tự/giây nên cả 121 phụ đề có ghi chú `INFO SUB_SPEED`.

## Đã xem trên trình duyệt

- Chuỗi `</script><img onerror=…>` hiện thành chữ, không chạy.
- Video, phụ đề chèn bằng script, ảnh, tab bản dọc hoạt động.
- Thêm ghi chú, chấm điểm, tải lại trang vẫn còn; tệp xuất ra đọc được bằng `readFeedback`, không có lỗi.

## Giới hạn

- Từ ghép (`compounds.mjs`, khoảng 760 cụm) và đơn vị là danh sách hữu hạn. Cụm khác cần truyền qua `keep`.
- Số viết bằng chữ ("một nghìn đồng") chỉ được giữ liền ở các từ hàng (nghìn, triệu, tỷ) với đơn vị.
- Phụ đề có thể ghép cuối câu trước với đầu câu sau khi không tách được cho đủ 1 giây.
