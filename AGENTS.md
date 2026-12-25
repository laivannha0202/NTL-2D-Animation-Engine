# Phim hoạt hình 2D: quy tắc cho agent

- Mọi tập Chestnut Valley Pals **bắt buộc** tuân theo `SERIES_BIBLE.md`: đọc trước khi viết kịch bản hoặc storyboard.
- An toàn cho trẻ 4–12 tuổi: không bạo lực thật, không hành vi nguy hiểm dễ bắt chước, không đáng sợ, không tục, không phản giáo dục.
- Không lời thoại: chỉ tiếng kêu và hiệu ứng; chuyện hiểu được khi tắt tiếng.
- Thiết kế nguyên bản: không sao chép tác phẩm khác; mọi asset tạo trong repo hoặc có giấy phép.
- Ngoại hình nhân vật không đổi giữa các tập (màu, tỷ lệ, phụ kiện, rig); đổi phải được người dùng duyệt.
- Sửa nhân vật: chạy `npm run registry`, `npm run validate`, `npm run design`.
- Tên series dự kiến, chưa kiểm tra pháp lý: không công bố, không đăng ký.
- Đọc `ARCHITECTURE.md` chỉ khi sửa engine/pipeline. Làm tập phim chỉ cần `PRODUCTION_WORKFLOW.md`, `templates/scene.js` và các scene liên quan.
- Không đọc `cache/`, `output/`, `renders/` (trừ ảnh sheet/frame cần xem).
- Làm tập hoặc cảnh: đọc `skill://ntl-2d-production` trước, tra catalog thay vì đọc mã engine.
- Kiểm tra hình bằng `npm run sheet -- <ep>` (một ảnh cho cả tập), không xem từng frame.
- Kiểm tra video bằng `npm run qa -- <ep>`; không tự phân tích thứ script đã kiểm được.
- Render xác định: trong `src/` và `episodes/` không dùng `Math.random`, `Date`, hay trạng thái giữa các frame.
- Cảnh mới dùng `motion: 3`; không bật cho cảnh đã duyệt khi người dùng chưa đồng ý.
- Âm thanh khai báo trong `sfx` của scene bằng cùng hằng số thời gian với chuyển động.
- Sửa `src/` hoặc `pipeline/`: chạy `npm test`.
- Một agent làm một việc. Không cài dependency hay skill mới khi chưa được duyệt.
