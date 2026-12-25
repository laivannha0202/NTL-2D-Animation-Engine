# Báo cáo nâng cấp NTL-2D, 2026-12-25

Nhánh `nang-cap-engine`, xuất phát từ `d144588`. Chưa push, chưa merge. Báo cáo này gộp các phần: lỗi, đạo cụ, chuyển động, máy quay, âm thanh, màu, tự động, kiểm thử. Hiệu năng ở `RENDER_BENCHMARK.md`; cách dùng và rollback ở `PRODUCTION_GUIDE.md`; danh sách lỗi có cấu trúc ở `quality/known-issues.json`.

## Kết quả bốn video

| Bản | QA trước | QA sau | LUFS | Đỉnh thật trước | Đỉnh thật sau |
|---|---|---|---|---|---|
| Tập 1 ngang, 65 s | 19/19 | 25/25 | −16,3 | −1,4 | −2,8 dBTP |
| Tập 1 dọc, 63 s | 19/19 | 25/25 | −16,3 | −1,1 | −2,7 dBTP |
| Tập 2 ngang, 67,2 s | 18/19 | 25/25 | −16,1 | −0,1 | −2,8 dBTP |
| Tập 2 dọc, 65,2 s | 18/19 | 25/25 | −16,1 | −0,7 | −2,8 dBTP |

Cột "trước" lấy từ biên bản kiểm định của commit `d144588`. QA mới chặt hơn: thêm 6 phép kiểm, đo khung hình từng frame thay vì 5 lần/giây, và siết khoảng âm lượng còn ±1 LU.

**Chưa kiểm chứng:** không ai nghe bốn bản này, và tôi không xem được video ở tốc độ thật. Tôi xem ảnh tĩnh và dải ảnh liên tiếp quanh các điểm chạm, còn âm thanh chỉ đo bằng số. Chưa thử trên điện thoại, chưa chạy trên Linux.

## Lỗi đã báo

| # | Trạng thái | Nguyên nhân gốc | Bằng chứng |
|---|---|---|---|
| 01 Chổi | ĐẠT | vị trí chọn bằng `if` theo thời gian | không còn bước nhảy; tay cách điểm nắm < 6 px; ảnh `docs/upgrade/loi-01-02-tap-01.png` |
| 02 Xô | ĐẠT | như trên | nhấc, lật, úp, lật lại, đặt; khớp tới cảnh 4 |
| 03 Cốc lên tay | ĐẠT | như trên | `docs/upgrade/loi-03-04-05-tap-02.png` |
| 04 Cụng cốc | ĐẠT | mỗi cốc bám một tay | hai miệng cốc cách nhau < 1 px đúng frame có tiếng, có lấy đà và bật lại |
| 05 Mực nước | ĐẠT | mức khai riêng từng cảnh | uống rồi đặt cốc, mức nối liền qua cảnh |
| 06 Storyboard | ĐẠT | tài liệu không theo diễn | Bruno rót, Toro vỗ tay; storyboard, shot list, bảng hình đã sinh lại |
| 07 Phân kênh | ĐẠT | bản thu chỉ có đường vào `music` | bảng dưới |
| 08 Tiếng rót | ĐẠT | phát cả file 1,4 s | tiếng dài 0,72 và 0,58 s, trùng lúc nước chảy, không chồng nhau |
| 09 Đỉnh âm | ĐẠT | chỉ giới hạn trước mã hoá | đo trên AAC, tự hạ trần khi vượt |
| 10 Treo render | ĐẠT | FFmpeg chờ stdin | cảnh lỗi dừng sau 1,3 s, không sót tiến trình. Trên Windows bản cũ cũng không treo; **chưa chạy lại trên Linux** |
| 11 Test encoder | ĐẠT | ép QSV | mỗi encoder một test; NVENC ghi SKIPPED kèm lý do |
| 12 `motion-test-old` | ĐẠT | `A.press(9)` | có test nạp mọi tập và demo |
| 13 Đo chuyển động | ĐẠT | FPS cố định 30 | theo FPS thật; tách `pop` (giật) và `fast` (nhanh có chủ ý) |
| 14 Cảnh kết | ĐẠT | mỗi cú một lần | test tạo 100 tập liên tiếp không trùng |

Tìm thêm và đã sửa: nĩa của Pipo và nắp bình tự dịch chuyển, bình nhảy vào tay Bruno, chổi và xô lệch chỗ giữa các cảnh, tay giật khi bắt đầu bước, khung cuối ở 60 FPS chưa phủ kín.

## Tắt nhạc thì còn gì

Mức RMS, dBFS:

| Đoạn | Trước, đủ kênh | Trước, tắt nhạc | Sau, đủ kênh | Sau, tắt nhạc |
|---|---|---|---|---|
| Tập 1, 0,50–4,60 s | −27,3 | im | −27,3 | −27,8 |
| Tập 2, rót nước 47,25–47,90 s | −32,9 | −102,8 | −27,7 | −28,4 |
| Tập 2, lúc cụng cốc (trước 50,10 s, sau 51,50 s) | −23,0 | −184,1 | −21,7 | −21,8 |

280 file FLAC: đủ giấy phép CC0, không hỏng, không trùng, đều 48 kHz. 137 file chưa dùng, phần lớn là bản lệch trái/phải của cùng một tiếng. Chi tiết: `quality/audio-inventory.json`.

## Kiến trúc trước và sau

| Phần | Trước | Sau |
|---|---|---|
| Đạo cụ | mỗi cảnh tự vẽ theo `if` | `props`: một đường liền, 14 trạng thái, IK tay, khom người |
| Âm thanh | bản thu đi nhờ kênh nhạc | `recordings` có stem riêng, có trong bảng cue |
| Mastering | `loudnorm` một lần | limiter 4×, đo AAC, tối đa 5 lần |
| Render | dừng bằng `kill()` | hạn giờ, dọn tiến trình con, segment có dấu SHA-256, ba encoder |
| Kiểm | sau khi render | `check` trước khi render, lỗi có cấu trúc |
| Cải tiến | tay | `improve` thử, giữ hoặc trả lại, có lịch sử |

## Hồi quy

- `npm test`: 127 test, 126 đạt, 1 bỏ qua (NVENC). Trước đợt này là 86.
- `npm run validate`: 14/14. `CHARACTER_LOCK.json` không đổi, nên nhận diện nhân vật giữ nguyên.
- So 144 frame của 9 tập và demo cũ với commit gốc: 7 tập giống từng byte. `s01e01` khác đúng khung cuối của cảnh cuối (sửa lỗi 60 FPS). `audio-demo` khác 8 frame vì dùng `motion: 3` và nhận nhịp riêng của nhân vật.

## Còn tồn tại

| Mức | Việc |
|---|---|
| LOW | Tập 1: 5 cảnh báo; tập 2: 6. Là tiếng căng, tiếng cánh, tiếng bước chồng nhẹ; vài cú nhún nhanh; tiếng chổi rơi ngoài khung dọc |
| — | Phản xạ âm của phòng không áp cho bản thu. Chưa có EQ, compressor; nhạc còn mono |
| — | Chưa có viền sáng (rim light), đo che khuất giữa nhân vật, va chạm vật lý giữa hai vật thể |
| — | Các dáng đi, chạy, nhảy cơ bản giữ nguyên vì đã đạt; chỉ thêm nhịp riêng từng nhân vật và 6 diễn xuất |
| — | `check` trên tập 3 của bạn thấy: chân Bruno trượt ở 45,6 s và 53,9 s khi bị kéo, ba cú cắt gần giống nhau ở 15,0, 39,4 và 59,0 s. Tôi không sửa tập này |

## Cần bạn duyệt

1. Xem và nghe bốn video.
2. Màu mới: mặt nhà cam đào ở tập 1, tường bếp xanh bạc hà ở tập 2. Bỏ dòng `look` là về màu cũ.
3. Tập 2 dài thêm 2,2 giây cho đoạn trao cốc, cụng, uống, đặt.
4. Có lên driver NVIDIA 610 để dùng NVENC không. Không bắt buộc: QSV đang chạy tốt.
5. Merge vào `main` và push.

## Bước tiếp theo đề xuất

1. Bạn nghe bốn bản rồi chỉnh `trim` từng tiếng; đây là phần máy không tự đánh giá được.
2. Chuyển đạo cụ của tập 3 sang `props` để `check` kiểm được.
3. Chạy `npm test` một lần trên Linux để đóng hẳn lỗi 10.
