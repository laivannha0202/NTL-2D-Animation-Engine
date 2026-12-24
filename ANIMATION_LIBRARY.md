# Animation library

Mọi chuyển động là hàm của `t` (không state), nên render lại được từng cảnh. Xem thử: `npm run render -- anim-reel` → `output/anim-reel-full.mp4`.

## `src/engine/anim.js` (dùng cho mọi series)
`step` (đổi biểu cảm), `travel` (vị trí, quãng đường, vận tốc), `gait` (hai chân không trượt), `footsteps` (giờ chạm đất cho âm thanh), `blinking`, `ring` (dao động tắt dần), `window01`, `shotCamera` (cắt cảnh, đẩy máy, khung dọc).

## `src/assets/characters/act.js` (riêng series)
| Hàm | Việc |
|---|---|
| `idle` | thở, chớp mắt, đuôi BIBI, tai MIMI, mào PIPO, ăng-ten ZIPP |
| `locomote` | đi, chạy; `STYLE` định nhịp riêng từng nhân vật |
| `fly` | PIPO vỗ cánh |
| `jump`, `surprise`, `laugh`, `angry`, `fear`, `fall`, `slide` | phản ứng |
| `reach` | đặt tay tới một điểm trên màn hình |
| `perform`, `mix` | vẽ kèm bóng; cộng dồn pose |

Tương tác đồ vật: tính vị trí tay rồi vẽ đạo cụ tại đó (xem `handAt` trong cảnh s03).

## Khác biệt giữa nhân vật
BRUNO nặng, bụng nảy. BIBI nhanh, đuôi trễ nhịp. KOKO sải chân cao, đập cánh khi chạy. MIMI chạy nhún kiểu thỏ. TORO chậm, sải ngắn. PIPO lạch bạch hoặc bay. ZIPP lăn bánh, đổ người.

## Lưu ý
- BIBI: tránh giữ `yaw` khoảng 0,25–0,35 rad (đuôi khuất sau thân); không xoay xuyên qua ±180°.
- Bước chân không trượt chỉ đúng khi `locomote` nhận đúng quãng đường thân đã đi.
