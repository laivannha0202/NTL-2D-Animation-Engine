# S01E01 – QA bản cuối

## File (trong `output/`)

| File | Thông số | QA tự động |
|---|---|---|
| `S01E01-THE-RUNAWAY-CAKE-FULL.mp4` | 1920×1080, 60 fps, 240 s, 14400 frame, H.264 + AAC 48 kHz, 197 MB | 16/16 |
| `S01E01-THE-RUNAWAY-CAKE-VERTICAL.mp4` | 1080×1920, như trên, 130 MB | 16/16 |

16 kiểm tra: codec, kích thước, fps, số frame, độ dài, lệch A/V, giải mã, frame đen, hình đứng, nhảy cảnh, so frame nguồn, loudness (−16 LUFS), true peak (−1 dBFS), đồng bộ (0 ms), nhân vật/bánh trong khung. `npm test`: 39/39.

QA frame đen nay gộp các cửa sổ chuyển cảnh liền nhau (iris ra rồi iris vào).

## Phát thử

Chrome headless, tốc độ 1×, cả hai file chạy tới hết 240 s: 14400 frame mỗi bản; rơi 1 (ngang), 0 (dọc), không lỗi giải mã. Đây là số đo, không phải người xem.

## Soi hình

Xem contact sheet từng cảnh (0,8–1,4 s/khung) và toàn phim từ file xuất (2 s/khung). **Chưa ai xem chạy liền bằng mắt ở tốc độ thật.**

## Âm thanh

Bộ trộn tự nhiên (`"mix": "natural"`): tiếng động tổng hợp từ mã, bước chân, bấm remote, va chạm sinh từ chính chuyển động. Đo: −16 LUFS, true peak −1,2 dBFS, lệch 0 ms. **Agent không nghe được**; âm sắc và cân bằng cần người nghe.

## Còn tồn tại

- Đoạn chạy nhanh: trần nhịp chân (đi 2, chạy 2,8 vòng/s) nên bàn chân hơi trượt trên sàn.
- Bản dọc ngoài sân: cảnh rộng nhân vật nhỏ, nhiều trời và cỏ.
- Vài cú cận ở bàn tiệc cắt một phần TORO, BIBI ở mép dưới.
