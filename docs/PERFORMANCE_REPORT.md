# Hiệu năng 2.5D

Máy: i9-8950HK (12 luồng), 63,8 GB RAM, Windows, Node 26.12, FFmpeg 9.1, encoder `h264_qsv`.

## Vẽ một frame

`npm run depth -- tap-01 tap-02 tap-03`: 72 frame mỗi dòng, chỉ tính thời gian vẽ, không tính JPEG và mã hoá.

| Tập | 2D (ms) | 2.5D preview (ms) | 2.5D balanced (ms) | 2.5D high (ms) |
|---|---|---|---|---|
| tap-01 | 51,3 | 69,7 | 90,8 | 113,7 |
| tap-02 | 40,2 | 54,9 | 85,0 | 106,8 |
| tap-03 | 33,2 | 60,4 | 84,2 | 125,7 |

RAM đo được cao nhất 371 MB; 2D cao nhất 142 MB. Số đo lấy trước lần sửa thứ tự đồ đạc trong `director.js`; lần sửa đó không thêm phép vẽ nào.

## Render cả tập

| Video | 2D baseline (giây) | 2.5D balanced (giây) |
|---|---|---|
| tap-01 ngang | 85,3 | 111,1 |
| tap-01 dọc | 79,5 | 100,0 |
| tap-02 ngang | 80,8 | 110,1 |
| tap-02 dọc | 128,1 | 105,9 |
| tap-03 ngang | 93,8 | 111,9 |
| tap-03 dọc | 75,2 | 103,5 |
| Tổng | 542,7 | 642,5 |

Mỗi video chỉ đo một lần, hai cột đo ở hai thời điểm khác nhau. `tap-02 dọc` bản 2D chậm bất thường, nên tổng 1,18 lần là **thấp hơn thực tế**; năm video còn lại cho khoảng 1,29 lần.

## Chưa đo

- NVENC: driver có API 13.0, FFmpeg cần 13.1 (driver 610 trở lên). Test liên quan được bỏ qua.
- Máy 4 GB VRAM: chưa đo riêng. Khung hình vẽ trên CPU; GPU chỉ dùng để mã hoá.
- Linux, macOS.
