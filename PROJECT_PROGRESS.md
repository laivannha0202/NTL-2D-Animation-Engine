# Tiến độ nâng cấp

Nhánh `nang-cap-engine`, gốc `d144588`. Kết quả và việc còn lại: `FULL_AUDIT_REPORT.md`.

| Phase | Trạng thái |
|---|---|
| 00 Kiểm toán, baseline | ĐẠT |
| 01 Engine, render, cache, phục hồi | ĐẠT trên Windows; Linux CHƯA THỂ KIỂM CHỨNG |
| 02 Đạo cụ, tay, nước | ĐẠT |
| 03 Chuyển động, diễn xuất | ĐÃ KIỂM THỬ; cảm giác hài CẦN NGƯỜI DÙNG DUYỆT |
| 04 Máy quay, chuyển cảnh, khung dọc | ĐẠT |
| 05 Âm thanh | ĐÃ KIỂM THỬ bằng số đo; phần nghe CẦN NGƯỜI DÙNG DUYỆT |
| 06 Màu, ánh sáng | ĐÃ TRIỂN KHAI; CẦN NGƯỜI DÙNG DUYỆT |
| 07 Tự kiểm, tự sửa, rollback | ĐẠT |
| 08 Thư viện, tập mới | ĐẠT |
| 09 Render bốn bản | ĐẠT QA 25/25; xem và nghe CẦN NGƯỜI DÙNG DUYỆT |
| 10 Hồi quy, tài liệu | ĐẠT |

Khi tiếp tục: đọc file này, chạy `npm run regress` và `npm test` trước khi sửa. `episodes/tap-03/` là việc đang làm của người dùng, chưa commit.
