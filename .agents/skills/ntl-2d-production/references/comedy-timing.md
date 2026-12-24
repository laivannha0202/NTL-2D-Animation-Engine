# Nhịp hài không lời

Một gag: **nhìn thấy → hiểu → chuẩn bị → làm → hậu quả → phản ứng → hồi phục**. Người xem cần thấy ý định trước hành động.

| Kỹ thuật | Thời lượng gợi ý | Công cụ |
|---|---|---|
| Nhận ra | 0,3–0,8 s giữ yên trước khi phản ứng | `watch`, `A.blinks` |
| Cartoon take | 1,2–1,4 s | `C.take()` |
| Double take | 1,6–1,8 s | `C.doubleTake()` |
| Lấy đà | 0,4–0,7 s | `A.windup()` |
| Lao đi | stretch 0,5 s, `takeoff`, smear 0,3 s giữa đường | `C.stretch()`, `smears` |
| Phanh, đổi hướng | 0,6–0,9 s, rồi mới quay `yaw` | `A.slide()`, `skid` |
| Va chạm mềm | hold 0,1–0,15 s + `bump` + squash ≥ 0,5 s, bật ra ngay | `holds`, `C.squash(d, null)` |
| Choáng, hồi phục | 1–1,5 s | `C.stagger()`, `A.shake()` |
| Phản ứng trễ của bạn | 0,4–0,8 s sau cú chính | act thứ hai |
| Khoảng lặng trước cú chốt | 0,5–1 s | không act |

- `C.squash(d, null)` khi đã có `bump`, để chỉ một tiếng va.
- Mỗi beat một hiệu ứng lớn; smear và hold không quá một lần mỗi vài giây.
- Theo tính cách: BRUNO nặng, trễ, squash sâu; BIBI nhanh, anticipation ngắn; KOKO cứng rồi bùng; TORO chậm, phản ứng muộn, hầu như không take; PIPO nhại; ZIPP cơ khí, không squash mạnh.
- An toàn: không ai đau, không trúng đầu cổ, không độ cao, không hành vi trẻ dễ bắt chước.

## Ví dụ chạy được
`episodes/comedy-after/common.js` (24 s: phát hiện, đuổi, phanh, va bụi cây, hồi phục). Đọc trực tiếp khi cần mẫu đầy đủ.

```js
acts: [[4.2, 6.0, C.doubleTake()], [6.2, 6.8, A.windup()], [6.8, 7.35, C.stretch(0.18)],
       [10.6, 11.4, C.squash(0.27, null)], [11.4, 12.7, C.stagger()]],
fx: [[6.8, "takeoff", "bruno"], [8.25, "skid", "bruno"], [10.6, "bump", "bruno"]],
smears: [["bruno", 7.25, 7.55]], holds: [[10.6, 0.14]],
```
