# Benchmark render

i9-8950HK (6C/12T), 64 GB, UHD 630, FFmpeg 9.1, Chrome 159. Frame thật của `ep001-qua-tao`, 1920×1080, 30 fps.
Chạy lại: `npm run bench -- ep001-qua-tao` (ghi `cache/bench.json`, `render` tự dùng).

## Encoder (150 frame PNG → H.264, so với bản lossless FFV1)

| Encoder | FPS | Thời gian (s) | CPU % | RAM (MB) | Dung lượng (MB) | SSIM | VMAF |
|---|---|---|---|---|---|---|---|
| h264_qsv, global_quality 20 | 76,3 | 1,97 | 43 | 272 | 2,03 | 0,9949 | 98,67 |
| libx264 medium, crf 19 | 54,1 | 2,78 | 90 | 901 | 2,09 | 0,9964 | 98,84 |

Chọn **QSV**: chất lượng gần bằng, nhanh hơn, CPU còn một nửa. libx264 là fallback tự động.
FPS gồm cả giải mã PNG. NVENC có trong danh sách dự phòng nhưng chưa chạy được trên máy này: FFmpeg 9.1 cần driver NVIDIA ≥ 610, máy đang ở 572.76 (`npm run doctor` in lý do).

## Số worker (300 frame chia đều, gồm khởi động Chrome)

| Worker | FPS | CPU % | RAM (MB) |
|---|---|---|---|
| 1 | 18,4 | 22 | 473 |
| 2 | 23,5 | 35 | 882 |
| 3 | 26,7 | 51 | 1338 |
| 4 | 23,3 | 76 | 1839 |
| 6 | 22,1 | 91 | 2644 |

Chọn **3**: nhanh nhất và còn nửa CPU cho máy. Quy tắc trong code: số nhỏ nhất đạt ≥ 90% FPS tốt nhất, kế đó giới hạn bởi `maxWorkers`, số luồng − 2 và RAM trống. Tiến trình chạy ở mức ưu tiên BelowNormal.
CPU % và RAM là của toàn hệ thống nên có nhiễu. **Nhiệt độ không đo được.** Một lần đo khác trước đó cho 2 worker, nên coi 2–3 là vùng tốt.

## Phim mẫu (690 frame, 4 cảnh)

| Cấu hình | Thời gian |
|---|---|
| Đường frame PNG, 4 worker (bản đầu) | 46,6 s |
| Đường frame JPEG, 3 worker | 24,5 s |
| Bản dọc 1080×1920 | 28,7 s |
| Preview 640×360 | 14,5 s |
| Chạy lại, không đổi gì | 3,0 s |

Hai dòng đầu khác cả định dạng lẫn số worker.

## Chi phí một frame (1 tab, cảnh s03, ms)

| Canvas | Raster | + PNG | + JPEG 0.97 | + WebP |
|---|---|---|---|---|
| CPU | 29,7 | 73,7 | 51,7 | 273,5 |
| GPU | 18,0 | 67,5 | 45,7 | 246,3 |

Giữ raster CPU vì tính xác định; GPU chỉ nhanh hơn khoảng 12%.

## Đo lại với cảnh s03 của S01E01 (2026-12-24)

QSV 72 fps, VMAF 97,2 so với libx264 54 fps, VMAF 97,5. Worker 1/2/3/4/6: 15,1 / 20,1 / **22,8** / 24,5 / 18,5 fps. Giữ 3 worker (đạt 93% mức tốt nhất, CPU 60%). Preview 26 s 1080p render 1 cảnh: khoảng 45–55 s. Ước tính tập 4 phút (7200 frame, nhiều cảnh chạy song song): 5–8 phút mỗi bản [ngoại suy].

## Đo lại sau nâng cấp hài (2026-12-24, `npm run bench -- comedy-after`, cảnh 60 fps)

QSV 75,6 fps (VMAF 96,6, CPU 39%) so với libx264 63,5 fps (VMAF 97,1, CPU 84%). Worker 1/2/3/4/6: 14,4 / 21,8 / **24,6** / 26,1 / 23,5 fps, RAM 0,4–2,6 GB. Khuyến nghị giữ **3**. Demo 24 s (1440 frame, một cảnh, một worker): 88–89 s render mỗi bản.

## Đo lại với `motion: 3` (2026-12-25, `npm run bench -- acting-after`, cảnh 36 s 30 fps)

QSV 75,2 fps (VMAF 96,7, CPU 42%) so với libx264 66,8 fps (VMAF 97,3, CPU 88%). Worker 1/2/3/4/6: 13,3 / **20,1** / 18,1 / 17,5 / 17,4 fps, RAM 0,5–2,7 GB. Lần đo này khuyến nghị **2** (`cache/bench.json`, `render` tự dùng). Số dao động giữa các lần đo; nhiệt độ không đo được. Demo 1080 frame, một worker: 81–83 s mỗi bản.

## Chia frame trong một cảnh (2026-12-25, `npm run bench`, cảnh 36 s 1080p, 600 frame)

Các worker vẽ chung frame của một cảnh, một encoder nhận đúng thứ tự.

| Worker | 1 | 2 | 3 | 4 | 6 | 8 |
|---|---|---|---|---|---|---|
| FPS | 10,1 | 16,7 | 20,6 | 23,0 | 25,2 | 21,1 |
| CPU % | 23 | 38 | 49 | 60 | 79 | 91 |
| RAM (MB) | 568 | 982 | 1265 | 1634 | 2510 | 3288 |

Cả cảnh 1080 frame: 1 worker 82,2 s, 3 worker 59,6 s (gồm mix âm thanh). Frame nguồn và video giải mã giống hệt nhau giữa 1 và 3 worker (QSV và libx264). Lần đo này khuyến nghị 4; số dao động theo lần đo.

## Ước tính phim 5 phút

9000 frame ở khoảng 28 fps ≈ **5–6 phút** render [ngoại suy, chưa chạy]. RAM không là giới hạn vì frame được stream.

## Trước và sau đợt nâng cấp 2026-12-25

Cùng 300 frame 1920×1080, 4 worker, QSV; hai lượt đo, tính cả khởi động Chrome. "Trước" là commit `d144588`.

| Cảnh | Trước (FPS) | Sau (FPS) |
|---|---|---|
| `acting-after` (hình giống hệt) | 20,8 và 24,7 | 25,1 và 24,6 |
| `tap-01/s01-quet` (thêm bảng màu, ánh sáng, IK đạo cụ) | 25,2 và 25,2 | 21,1 và 21,3 |

Engine không chậm đi; cảnh dùng `look` và `props` tốn thêm khoảng 15% vì vẽ nhiều hơn.

| Worker (600 frame `acting-after`) | FPS | CPU % | RAM (MB) |
|---|---|---|---|
| 1 | 14,1 | 18 | 419 |
| 2 | 20,1 | 31 | 752 |
| 3 | 25,6 | 46 | 1146 |
| 4 (đang dùng) | 28,4 | 56 | 1379 |
| 6 | 31,0 | 75 | 2021 |
| 8 | 26,4 | 93 | 2912 |
