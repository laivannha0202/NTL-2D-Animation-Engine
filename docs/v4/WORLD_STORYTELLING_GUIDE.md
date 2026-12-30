# Hướng dẫn dùng NTL Studio

Dành cho người không lập trình.

## Bây giờ (đang khóa sản xuất)

1. Bấm đúp `START-NTL-STUDIO.cmd` (Windows).
2. Chọn **5** để kiểm tra máy. Dòng có `✗` là thứ còn thiếu.
3. Chọn **6** để chạy thử: hệ thống làm một video dưới 30 giây bằng **dữ liệu giả có nhãn**, rồi in đường dẫn `REVIEW.html`.
4. Mở `REVIEW.html` bằng trình duyệt: xem phim, nghe giọng, xem nguồn, lỗi, và ghi nhận xét theo từng giây.

Chọn **1** lúc này sẽ báo "KHÓA SẢN XUẤT". Đó là đúng: không có gì được tìm kiếm hay ghi lại.

## Lần đầu trên một máy

| Việc | Lệnh |
|---|---|
| Tải giọng đọc và bộ căn từ (cần mạng, một lần) | `npm run v4:tts:prepare` |
| Đo máy để chọn bộ mã hóa và số worker | `npm run v4:benchmark` |
| Cài lệnh `/thegioi` cho OMP | `npm run thegioi:install` |

## Mở khóa sau này

```
npm run v4:unlock
```

Chương trình hỏi tên, lý do, số giờ (1–72) và bắt gõ `MỞ KHÓA SẢN XUẤT`. Khóa **tự đóng** khi hết giờ. Lệnh chỉ nhận người gõ trực tiếp; OMP, script hay chủ đề không mở được. Đóng sớm: đặt `"productionLocked": true` trong `config/production.json`.

Sau khi mở:

```
npm run thegioi
Bạn muốn kể chuyện gì?
> Vì sao Singapore trở thành quốc gia giàu có?
```

Hoặc trong OMP: `/thegioi Vì sao Singapore trở thành quốc gia giàu có?`

Việc này dùng Internet và model AI của OMP, **có thể tốn phí**; trần chi phí mỗi tác vụ ở `config/research/default.json` (`maxCost`, đang là 1,5 USD cho tìm kiếm và 1,5 USD cho biên tập).

## Khi đang làm

| Muốn | Lệnh |
|---|---|
| Xem tiến độ | `npm run thegioi:status` |
| Dừng, giữ phần đã xong | `npm run thegioi:cancel` |
| Làm tiếp sau khi mất điện, mất mạng, hết hạn mức | `npm run thegioi:resume` |

## Đọc trạng thái

| Trạng thái | Nghĩa |
|---|---|
| `READY_FOR_REVIEW` | Xong, chờ bạn xem. Hệ thống không tự duyệt, không tự đăng |
| `NEEDS_RESEARCH` | Ý chính chưa đủ bằng chứng nên dừng, không bịa |
| `NEEDS_REVIEW` | Kịch bản còn câu sai với bằng chứng, cần bạn quyết |
| `BLOCKED` | Thiếu công cụ, hết hạn mức hoặc hết ngân sách |
| `FAILED` | Một phép kiểm không đạt; lý do ghi ngay bên cạnh |

## Sửa một phần

Các file nằm trong `workspace/jobs/<mã>/`. Sửa xong chạy `thegioi:resume`; chỉ phần liên quan được làm lại.

- **Sửa lời:** chép `output/NARRATION.json` ra `script.edit.json` ở thư mục tác vụ, sửa `displayText`. Câu sửa vẫn bị kiểm chứng.
- **Chỉnh mốc thời gian:** tạo `corrections.json`: `[{ "lineId": "l-003", "word": "25%", "shift": 0.1 }]` (giây).
- **Cách đọc một tên riêng:** thêm vào `config/voices/pronunciation.vi.json`.
- **Gửi nhận xét cho hệ học:** xuất từ `REVIEW.html`, rồi `npm run thegioi:feedback -- <file>`.
