# Lỗi đã tìm và đã sửa

## Lỗi trong yêu cầu

| Lỗi | Nguyên nhân | Cách sửa | Bằng chứng |
|---|---|---|---|
| 01 Cache âm thanh | chỉ băm tên bản thu | băm nội dung; tách phiên bản hình, tiếng, phép kiểm | `engine.test` T03 |
| 02 Nghiệm thu sai cặp | đếm số khổ, không xét khổ nào | hợp đồng khổ; báo cáo buộc với mã băm của phim | `engine.test` T03 |
| 03 Xóa nhầm file tạm | nhận chủ bằng PID | mã lượt chạy, khóa có nhịp, ghi nguyên tử | `engine.test` T11 |
| 04 Cắt mất Bruno | chỉ xét tâm và nửa bề ngang chủ thể được khai | đo phần thân thấy được của mọi nhân vật | `framing.test` |
| 05 S01E01 | nối cảnh lệch vị trí, tay nhảy | nối lại vị trí, tay chuyển mềm: 24 → **0** MEDIUM mỗi khổ, còn 4 và 5 LOW | `npm run check -- s01e01-fix` |
| 06 Chuyển cảnh, va chạm | khoảng lặng đầu bản thu, sai bên ở khổ dọc | căn theo điểm bắt đầu thật, tính bên theo khổ | `contact-audio.test` |

`s01e01` gốc không đổi. Bản sửa nằm ở `s01e01-fix`, chưa dựng, chờ bạn duyệt.

## Lỗi tìm thêm

| Lỗi | Cách sửa |
|---|---|
| Đổi số liệu nguồn mà phim cũ vẫn ra: kho trang không phân biệt nhà cung cấp | khóa kho theo cả nhà cung cấp; đổi nguồn nay dừng ở bước kiểm chứng |
| Phép đo "hở lớp" nhầm màu hồng trong ảnh thật với chỗ trống | vẽ trên hai màu nền rồi so |
| Tiêu đề cụt nghĩa "…, chỉ dùng" | không dừng ở mảnh câu quá ngắn; bộ kiểm độc lập bắt được |
| Sửa một câu làm tìm ảnh lại | tách bước chọn thứ cần ảnh |
| Preview trượt nhưng hai bản kia đã thay bản cũ | chỉ thay khi cả bộ đạt |
| QuickSync không chạy trên Linux | dùng chế độ low-power |
| Bộ đo tốc độ dừng khi FFmpeg không có VMAF | đo SSIM và PSNR |
| Không tìm thấy Brave | thêm đường dẫn |
| `verify` coi bài `todo` là lỗi | ghi PARTIAL, không tính là đạt |

## Còn lại

- P95 căn từ 3,06 frame, mục tiêu 2.
- Bộ tự sửa chỉ xử lý hết 28,8% lỗi giả lập.
- Kế hoạch quay dở từ đầu: máy chỉ nhận ra 66,3%.
- Khi tìm web bằng OMP gặp 429, tác vụ dừng ở trạng thái làm tiếp được, không tự đổi dịch vụ.
