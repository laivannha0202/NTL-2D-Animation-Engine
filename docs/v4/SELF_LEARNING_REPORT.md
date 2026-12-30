# Hệ tự học

Số gốc: `quality/v4/learning-eval.json`. 160 lỗi giả lập trong cảnh thật của ba tập; mỗi tập được chấm bằng dữ liệu của hai tập kia.

| | Quy tắc | Đã học |
|---|---|---|
| Lần thử đầu được chấp nhận | 72,5% | 76,3% |
| Lần thử đầu sửa hết lỗi | 25,0% | 28,8% |
| Sửa hết lỗi | 28,8% | 28,8% |
| Số lần thử trung bình | 2,21 | 2,14 |
| Lỗi mới gây ra | 3 | 3 |
| Tỷ lệ lần thử gây hại | 0,8% | 0,9% |
| Tỷ lệ phải hoàn lại | 56,5% | 56,6% |
| Giây cho một lần sửa thành công | 5,3 | 5,4 |

So từng ca: hơn 6, thua 0 (p = 0,031). **Hệ học chỉ chọn thứ tự thử tốt hơn một chút, không sửa được nhiều lỗi hơn.** Cả hai chỉ sửa hết 28,8% số lỗi. Chưa đủ để giao quyền; chế độ vẫn là `observe` và `auto` còn đòi dữ liệu thật.

## Phát hiện lỗi bố cục

| | Đầy đủ | Bỏ phép so với kế hoạch quay |
|---|---|---|
| Recall | 95/95 (100%) | 63/95 (66,3%) |
| Precision | 96,9% | 95,5% |
| Báo nhầm | 3/236 (1,3%) | 3/236 (1,3%) |

Cột phải mới là khả năng nhìn ra một **kế hoạch quay dở ngay từ đầu**; mục tiêu 90% chỉ đạt khi máy quay lệch khỏi kế hoạch đã khai.

Dùng: `npm run learn -- --off | --observe | --freeze | --unfreeze`, `npm run learn:rollback`, `npm run v4:learn:eval`.
