# Nâng cấp cao cấp 2.5D, 2026-12-26

Một commit trên `main`, ngay sau `f582b00`. Gộp các báo cáo diễn hoạt, máy quay và chuyển cảnh, âm thanh, QA video. Tách riêng: `FULL_BUG_FIX_REPORT.md`, `SELF_LEARNING_REPORT.md` (gồm tự cải tiến), `docs/PERFORMANCE_REPORT.md`, `docs/WINDOWS_P2000_GUIDE.md`, `docs/ROLLBACK_GUIDE.md`.

**Chưa ai xem ở tốc độ thật hoặc nghe chín video này.** Hình được xem bằng ảnh tĩnh và dải ảnh, tiếng chỉ đo bằng số.

## Video

| Video | Khung | Giây | MB | QA | PSNR thấp nhất | Render (giây) | SHA-256 |
|---|---|---|---|---|---|---|---|
| [Tập 1 ngang](output/TAP-01-25D-FULL.mp4) | 1920x1080 | 65,0 | 31,0 | 31/31 | 36,7 dB | 152,5 | `142a9fdeb66dd202` |
| [Tập 1 dọc](output/TAP-01-25D-VERTICAL.mp4) | 1080x1920 | 63,0 | 25,6 | 31/31 | 36,9 dB | 136,9 | `dad386c95ee39ec2` |
| [Tập 1 preview](output/TAP-01-25D-PREVIEW.mp4) | 640x360 | 65,0 | 10,2 | 31/31 | 33,4 dB | 44,9 | `887f7001ba066f63` |
| [Tập 2 ngang](output/TAP-02-25D-FULL.mp4) | 1920x1080 | 67,2 | 22,4 | 31/31 | 37,0 dB | 151,3 | `86d89ec6f2fbda8c` |
| [Tập 2 dọc](output/TAP-02-25D-VERTICAL.mp4) | 1080x1920 | 65,2 | 18,8 | 31/31 | 37,2 dB | 132,2 | `55b76ce97583ab0d` |
| [Tập 2 preview](output/TAP-02-25D-PREVIEW.mp4) | 640x360 | 67,2 | 7,5 | 31/31 | 33,4 dB | 48,7 | `340ea819e4459b6f` |
| [Tập 3 ngang](output/TAP-03-25D-FULL.mp4) | 1920x1080 | 67,9 | 27,6 | 31/31 | 36,7 dB | 167,5 | `84582c41e28dc220` |
| [Tập 3 dọc](output/TAP-03-25D-VERTICAL.mp4) | 1080x1920 | 65,9 | 22,8 | 31/31 | 37,0 dB | 148,8 | `52b1375a9d54373d` |
| [Tập 3 preview](output/TAP-03-25D-PREVIEW.mp4) | 640x360 | 67,9 | 9,3 | 31/31 | 33,2 dB | 49,9 | `5db7c6df1d609ef0` |

SHA-256 đầy đủ: `quality/videos.json`. Ảnh bìa: `output/TAP-0X-25D-THUMBNAIL.png`, `-SHORTS.png`. PSNR cảnh lá: preview 29,3 → 37,7 dB; ngang 33,5 → 40,3; dọc 33,3 → 39,9 (đo trên đoạn thử có đúng lần cắt đó).

## Diễn hoạt và chiều sâu

| Tập | Đi xa, gần, vòng quanh vật | Diễn, đạo cụ |
|---|---|---|
| 1 | Bibi từ cửa tròn ra; Koko vòng sau xô; Bibi vòng sau chậu, lùi sau lưng Koko | xô giơ cao trước khi úp; chổi rơi nằm trong cả hai khung |
| 2 | Toro từ cuối bếp; Pipo từ xa lượn vào; Bruno từ sau quầy, từ phía tủ lạnh | tiếng bình, cốc, nắp đi theo vật |
| 3 | Mimi từ cửa cuối phòng; vòng quanh chồng sách; Pipo lượn một vòng | từng cuốn sách rơi có tiếng của nhóm |

Tiếp đất trải qua hai frame thay vì một. Bóng mềm dần khi thân cao khỏi đất. Ngoại hình nhân vật khớp bản khoá.

## Máy quay và chuyển cảnh

- Máy có thêm tham số làm êm; hai khổ dàn riêng. `check` không còn lỗi nào từ LOW trở lên ở ba tập, cả hai khổ.
- Cảnh lá: xem trên. Lá trôi cùng một tốc độ qua lần cắt.

## Âm thanh

| Video | LUFS | Đỉnh thật sau AAC (dBTP) | Dải âm (LU) | Số tiếng | Va chạm / tiếng | Lệch va chạm lớn nhất (frame) | Lệch hình–tiếng |
|---|---|---|---|---|---|---|---|
| Tập 1 ngang | -16,3 | -2,8 | 7,3 | 314 | 9 / 9 | 0,00 | 0,00 ms |
| Tập 1 dọc | -16,3 | -2,8 | 7 | 312 | 9 / 9 | 0,00 | 0,00 ms |
| Tập 1 preview | -16,3 | -2,8 | 7,3 | 314 | 9 / 9 | 0,00 | 0,00 ms |
| Tập 2 ngang | -16,1 | -2,4 | 4,6 | 229 | 11 / 11 | 0,00 | 0,00 ms |
| Tập 2 dọc | -16,1 | -2,8 | 4,5 | 229 | 11 / 11 | 0,00 | 0,00 ms |
| Tập 2 preview | -16,1 | -2,4 | 4,6 | 229 | 11 / 11 | 0,00 | 0,00 ms |
| Tập 3 ngang | -16,1 | -2,8 | 8 | 196 | 9 / 5 | 0,68 | 0,00 ms |
| Tập 3 dọc | -16,1 | -2,9 | 8,3 | 196 | 9 / 5 | 0,68 | 0,00 ms |
| Tập 3 preview | -16,1 | -2,8 | 8 | 196 | 9 / 5 | 0,68 | 0,00 ms |

Mục tiêu: −16 LUFS ±1, đỉnh ≤ −1 dBTP, lệch ≤ 1 frame: đạt ở cả chín video. Ở tập 3, chín cuốn sách rơi trong 0,36 giây dùng chung năm tiếng, mỗi tiếng nằm giữa hai cú chạm; chín tiếng riêng sẽ thành một mảng ồn.

## Hồi quy

`npm run regress`, không cập nhật baseline:

| Chế độ | Đổi (có chủ ý) | Giữ nguyên |
|---|---|---|
| 2D | tap-01 30/36, tap-02 22/36 frame | 11 tập và demo còn lại có baseline |
| 2.5D | tap-01 31/36, tap-02 30/36, tap-03 21/36; demo bếp 2/6, phòng 5/6, vườn 1/6 | 12 tập và demo còn lại có baseline |

## Chờ người dùng

1. Xem ba tập ở tốc độ thật, cả hai khổ, nghe bằng loa và tai nghe, rồi xem trên điện thoại.
2. Tập 3, 24–32 giây ở bản dọc: Bruno bay, khung cắt nửa người bên trái có chấp nhận được không.
3. Tập 3: cú sách rơi nghe có đúng một cú đổ không.
4. `episodes/s01e01-fix`: có thay bản gốc của S01E01 không. Chưa render.
5. Đạt thì `npm run approve -- tap-01` và `npm run regress -- --mode 2.5d --update`. Tôi chưa chạy hai lệnh này.
