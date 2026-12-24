# Lộ trình

## 1. S01E01 – The Runaway Cake

- [x] PHASE 01 kiểm tra hệ thống
- [x] PHASE 02–03 concept, đợt sửa v3 (Chestnut Valley Pals) → **đang chờ duyệt lần cuối**
- [x] PHASE 04 khóa Character Bible (design v3)
- [x] PHASE 05–07 bối cảnh, đạo cụ, chuyển động, storyboard, animatic
- [x] PHASE 08–09 preview 26 s cảnh s03 → đã duyệt
- [x] PHASE 10–14 sản xuất, render, QA, xuất, lưu tài nguyên → **chờ người dùng xem và nghe bản cuối**

## 2. Chuẩn hóa thành NTL-2D-Animation-Engine (sau khi hoàn thành mục 1)

1. Tách engine, pipeline, render, camera, rigging, animation, audio, cache, QA, cấu hình tối ưu khỏi nội dung phim.
2. Nhiều series, nhiều tập độc lập trên một engine.
3. Không hardcode nhân vật của series nào trong engine.
4. Template khởi tạo dự án phim mới.
5. Giữ tối ưu CPU, RAM, Quick Sync, worker đã benchmark.
6. Cấu hình dùng được trên nhiều máy.
7. README, cài đặt, kiến trúc, API nội bộ, hướng dẫn sản xuất.
8. Kiểm thử tự động và hồi quy.
9. Chuẩn hóa Git và phiên bản.
10. GitHub Actions trong hạn mức miễn phí, ưu tiên test nhẹ.
11. Không đưa key, token, dữ liệu xác thực, cache, `node_modules`, file trung gian, video lớn lên GitHub.
12. Kiểm tra bảo mật và giấy phép trước khi commit.
13. Hai repository **Private**: `NTL-2D-Animation-Engine`, `CHESTNUT-VALLEY-PALS-Series` (yêu cầu gốc ghi `BUM-BIBI-Series`; đổi theo tên mới, xác nhận khi tạo).
14. Không làm hỏng chức năng hiện tại.
15. **Chỉ push sau khi test đạt và người dùng xác nhận.**
