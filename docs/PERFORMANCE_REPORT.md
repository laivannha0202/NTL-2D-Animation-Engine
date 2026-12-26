# Hiệu năng 2.5D

## Đợt 2026-12-26, mức `high`

Render mới hoàn toàn, 6 worker, `h264_qsv`, đo một lần (tập 3 ngang và dọc dùng lại cảnh kết đã có):

| Video | Giây |
|---|---|
| Tập 1 ngang | 152,5 |
| Tập 1 dọc | 136,9 |
| Tập 1 preview | 44,9 |
| Tập 2 ngang | 151,3 |
| Tập 2 dọc | 132,2 |
| Tập 2 preview | 48,7 |
| Tập 3 ngang | 167,5 |
| Tập 3 dọc | 148,8 |
| Tập 3 preview | 49,9 |

Trọn ba tập dựng mới, kể cả kiểm, QA, ảnh bìa, preview: 1.623 giây. Chạy lại khi không đổi gì: dưới 24 giây.

| Worker | Frame/giây | CPU | RAM (MB) |
|---|---|---|---|
| 1 | 5,6 | 33% | 855 |
| 2 | 9,1 | 45% | 1.592 |
| 3 | 11,9 | 55% | 1.536 |
| 4 | 13,8 | 63% | 1.899 |
| 6 | 16,0 | 76% | 2.648 |
| 8 | 14,2 | 92% | 4.140 |

| Encoder | Frame/giây | CPU | RAM (MB) | SSIM | VMAF |
|---|---|---|---|---|---|
| h264_qsv | 71,8 | 47% | 279 | 0,9927 | 96,96 |
| libx264 | 39,8 | 93% | 939 | 0,9947 | 97,48 |
| h264_nvenc | SKIPPED | | | | |

Quadro P2000 suốt lúc render: trung bình 3,7%, cao nhất 10%, VRAM 386–424 MB (163 lần đo, gồm cả hệ điều hành).

Vẽ một frame tập 1: 2D 53,3 ms; 2.5D `preview` 75,2; `balanced` 96,0; `high` 122,7. Lần đo trước là 51,3 / 69,7 / 90,8 / 113,7, tức `high` chậm hơn khoảng 8%, 2D chậm hơn 4% dù không đổi: một phần là chênh lệch giữa hai lần đo. Render cả tập lâu hơn bản cũ (100–112 giây) chủ yếu vì bản cũ dùng `balanced`.

## Đợt 2.5D đầu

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
