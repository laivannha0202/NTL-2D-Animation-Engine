# Hiệu năng và token

Đo ngày 2026-12-29 sau khi cài driver NVIDIA 580.196.11, kernel 7.0.0-56. Số gốc: `quality/v4/benchmark.json`, `quality/v4/e2e.json`.

## Bộ mã hóa (1080p, tham số chất lượng của engine)

| Bộ mã hóa | Frame/giây | SSIM | PSNR (dB) |
|---|---|---|---|
| Intel QuickSync | 135,4 | 0,9969 | 52,4 |
| NVIDIA NVENC (P2000) | 87,5 | 0,9978 | 55,2 |
| CPU libx264 | 70,7 | 0,9978 | 53,7 |

Các số này gồm cả đọc ảnh PNG đầu vào, nên thấp hơn phép thử mã hóa thuần.

## Vẽ hình

| Worker | Frame/giây | CPU |
|---|---|---|
| 1 | 19,2 | 27% |
| 2 | 32,1 | 45% |
| **4 (đang dùng)** | **38,5** | 78% |
| 6 | 37,4 | 83% |
| 8 | 34,4 | 86% |

Mọi số worker cho ra file giống nhau từng byte. **Khâu vẽ là nút thắt**: cả ba bộ mã hóa đều nhanh hơn nó, nên đổi sang NVENC không làm phim xong sớm hơn. Giữ QuickSync trước, NVENC dự phòng, CPU sau cùng.

## P2000 đang làm gì

| Việc | Trạng thái |
|---|---|
| NVENC | chạy được, đã đo và có trong bộ test; dùng khi QuickSync lỗi |
| Giọng đọc | không dùng: môi trường chạy bản ONNX CPU |
| Căn từ (Whisper) | không dùng: thiếu `libcublas.so.12`. Đây là gói thư viện riêng, không phải driver; chưa cài vì chưa được duyệt |
| VRAM cho model AI | chưa đo |

## Bài thử 28,7 giây, hai khổ

| Bước | Giây |
|---|---|
| Giọng đọc (phần lớn từ cache) | 3 |
| Căn từ | 53 |
| Dựng ngang / dọc | 33 / 34 |
| Kiểm ngang (gồm máy nghe lại) / dọc | 87 / 34 |

RAM trống luôn trên 52 GB. Chạy lại khi không đổi gì: dưới 0,5 giây, 0 bước phải làm.

## Token

Bài thử kỹ thuật dùng câu trả lời ghi sẵn: **0 token**. Một lượt `askOmp` thật với schema nhỏ: 6.045 token, 0,0013 USD (giá OMP tự tính). Token cho một phim thật: **chưa đo**.
