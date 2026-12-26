# Tự học và tự cải tiến, 2026-12-26

| Câu hỏi | Trả lời |
|---|---|
| Đã triển khai? | Có: ghi lần thử, xếp hạng theo hoàn cảnh, đánh giá, đóng băng, tắt, rollback |
| Hiệu quả hơn quy tắc? | **Chưa đủ để bật.** Chọn đúng ngay nhiều hơn; kết quả sửa cuối cùng không tốt hơn |
| Đang quyết định? | Quy tắc. Chế độ `observe`: học chỉ ghi |
| Học từ phim thật? | 0 lần thử: ba tập không còn lỗi để sửa tự động. Mọi số liệu dưới đây từ lỗi tạo sẵn |

Đây là thống kê thành công và thất bại, không phải mạng nơ-ron. Nó chỉ xếp lại thứ tự các cách sửa đã được phép; không sửa mã, kịch bản, nhân vật hay ngưỡng QA.

## Đánh giá

208 lần thử để học. 160 lỗi tạo sẵn trong cảnh thật, giữ lại từng tập: học từ hai tập, thử trên tập thứ ba. Bộ kiểm thấy 102 lỗi; hai bên cùng ngân sách.

| Chỉ số | Quy tắc | Đã học |
|---|---|---|
| Đúng ngay lần đầu | 67,6% | 75,5% |
| Sửa xong | 78,4% | 78,4% |
| Số lần thử mỗi lỗi | 1,87 | 1,79 |
| Mức lỗi giảm | 80,2% | 79,7% |
| Lần thử phát sinh lỗi mới | 34 | 35 |
| Lần thử phải trả lại | 48,7% | 48,1% |
| Giây mỗi lỗi | 1,90 | 1,82 |

So từng ca: 8 ca chỉ bản học đúng ngay, 0 ca chỉ quy tắc đúng ngay (p = 0,0078). Cổng bật đòi thêm: lỗi phát sinh không tăng. 35 > 34 nên không qua, và `learn -- --auto` bị từ chối. Tôi không nới cổng sau khi thấy kết quả.

Lần đánh giá đầu chỉ có 27 ca và báo "tốt hơn" nhờ hai ca. Vì thế cổng được thêm kiểm định dấu và số ca mặc định tăng ba lần.

## Bộ kiểm thấy bao nhiêu lỗi tạo sẵn

| Loại | Tạo | Thấy |
|---|---|---|
| Máy rung | 34 | 34 |
| Máy giật | 23 | 23 |
| Tiếng trễ | 8 | 8 |
| Khung cao quá | 31 | 16 |
| Khung lệch ngang | 30 | 11 |
| Khung chật quá | 34 | 10 |

Khung lệch hoặc chật mà chủ thể vẫn đủ trong hình thì không bị báo. Bố cục đẹp hay không vẫn cần người xem.

## Tự cải tiến

- Thử trong bộ nhớ, đo cả hai khổ; chỉ render phương án cuối. Tối đa 3 vòng, 40 lần thử, 30 phút.
- Chỉ giữ khi cả hai khổ của cùng phiên bản qua QA. Trượt, hết giờ hay máy tắt giữa chừng đều trả lại tuning và video tốt trước đó. Đã thử bằng test với video giả lập hỏng, hết giờ và tiến trình bị ngắt.
- Tập đã `approve` không bị sửa.
- Lần sản xuất này: 0 chỉnh sửa tự động ở ba tập; mọi thay đổi là dàn dựng lại bằng tay.

Đã chạy thật trên dữ liệu thật: `--auto` (bị từ chối đúng), `--freeze`, `--unfreeze`, `--off`, `--observe`, `learn:rollback` (dữ liệu về đúng mã băm trước lần luyện), `improve --dry` và `--suggest` (không đổi file nào trong `episodes/`). Sau khi thử rollback, tôi luyện lại một lượt; các con số trên là của lần đánh giá trước đó.
