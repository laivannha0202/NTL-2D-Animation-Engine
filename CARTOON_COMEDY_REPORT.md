# Lớp hài hoạt hình (2026-12-24)

## Kỹ thuật (`src/story/comedy.js`, opt-in)

| Kỹ thuật | Cách làm | Giới hạn |
|---|---|---|
| Squash | `C.squash`: bẹp rồi nảy, giữ thể tích | trong `limits.squash` của từng nhân vật |
| Stretch | `C.stretch`, `C.take` | như trên |
| Eye pop | nheo → mở to (overshoot) → thu về; chỉ đổi biểu cảm | mắt ≤ 1,45× |
| Smear | vệt màu lông + vạch trắng sau lưng, thân giãn | ≤ 0,3 s |
| Bụi | `takeoff`, `skid`, `land`, `bump`, kèm tiếng | sống ≤ 0,7 s |
| Impact hold | hành động đứng, camera nhún, bụi vẫn trôi, rồi đuổi kịp | ≤ 0,2 s (QA coi đứng hình từ 0,7 s) |
| Cartoon take, double take, stagger | `C.take`, `C.doubleTake`, `C.stagger` | giọng theo nhân vật |

Đã có sẵn và dùng lại: anticipation, overshoot, follow-through, chuyển động phụ, cung tay, chuyển trọng tâm. Comedy pause, delayed reaction là việc đặt nhịp (xem skill).

## Video demo (24 s, 1080p60, BRUNO, KOKO, sân vườn)

- Trước: `output/comedy-before-full.mp4`
- Sau: `output/comedy-after-full.mp4`
- So sánh: `output/comedy-compare.mp4` (trái trước, phải sau; **tiếng của bản sau**)

Dựng lại: `npm run render -- comedy-before`, `npm run render -- comedy-after`, `node pipeline/compare.mjs comedy-before comedy-after comedy-compare`.

Ngày 2026-12-25: smear đổi thành vệt mờ dần bắt đầu trong thân (không còn mảng rời); lông mày không vượt mức biểu cảm `panic` khi eye pop; thêm `FX.step`. Các video hài đã xuất chưa render lại.

Diễn biến: BRUNO ngửi hoa → xe bánh chạy vào, mắt nhìn theo → double take → lấy đà → đuổi (stretch, smear, bụi) → phanh, đổi hướng → va bụi cây (hold, squash) → KOKO phản ứng trễ → choáng, hồi phục → bánh quay lại, take → vui cười.

"Trước" là cùng biên đạo nhưng chỉ dùng act cũ, tiếng hiệu ứng đặt tay.

## Đo được

- QA 16/16 mỗi bản; loudness −15,9 LUFS; true peak −1,5/−1,4 dBFS; lệch track 0 ms.
- Xương tay không đổi độ dài; không khung nào ngoài giới hạn squash.
- Bản sau: 37 sự kiện âm thanh, 11 bước chân; một tiếng va đúng khung va (10,6 s), skid 1, giọng phản ứng sinh từ act.
- Độ trễ đầu tiếng (đạt 10% đỉnh): thud 0,4 ms, pop 0,3 ms, skid 2,6 ms, gasp 3–6 ms, **`n_whoosh` 56 ms** (dâng dần theo thiết kế, khoảng 3 frame ở 60 fps).

## Chưa được đánh giá

Chưa ai xem chạy liền hoặc nghe. Tôi chỉ xem khung tĩnh: không kết luận được là tự nhiên, vui hay tiếng nghe ổn. Điểm nên để ý khi xem:

- smear có đủ thấy, có nhấp nháy không;
- hold có giống đứng hình không;
- squash khi va bị bụi cây che một phần;
- hai tiếng `bruno_gasp` và giọng KOKO có hợp không.

**Cổng nghiệm thu:** chưa áp dụng hiệu ứng nào vào S01E01.
