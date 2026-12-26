# Kiến trúc 2.5D

`mode` chỉ đổi **cách vẽ**. Vị trí, thời gian và sự kiện âm giống hệt nhau ở `2d` và `2.5d`. Nhờ vậy so sánh hai chế độ là so cùng một màn diễn, và bản 2D cũ không đổi điểm ảnh nào (`npm run regress`).

```mermaid
flowchart LR
  J[episode.json render] --> M[modes.js]
  D[director.js: cảnh, diễn viên, đạo cụ] --> P[projection.js]
  M --> S[stage.js]
  P --> S
  P --> K[check.mjs]
  P --> A[audio.mjs]
  S --> Q[qa.mjs]
  K --> Q
  A --> Q
```

## Chiều sâu và phép chiếu (`src/engine/projection.js`)

| Không gian | Nghĩa |
|---|---|
| rig | bộ phận của một nhân vật |
| ground `[X, Z]` | điểm trên sàn; `Z` tính bằng px sau vạch sân khấu (`y = 880`), dương là xa |
| world | mặt phẳng ảnh 1920×1080 mà scene viết |
| screen | điểm ảnh, sau máy quay (có xoay) |

- `project(X, Z)` cho `{x, y, k}`; lùi 900 px thì còn nửa cỡ. `unproject` là hàm ngược.
- Hình, kiểm tra và âm thanh cùng gọi file này, nên phép kiểm không thể đo ở chỗ renderer không vẽ.
- `depth` của diễn viên là tuỳ chọn. `z` vẫn chỉ là thứ tự vẽ, như trước.

## Lớp và máy quay (`stage.js`, `camera.js`)

- `g.layer(depth, vẽ)`: 1 là sân khấu, nhỏ hơn 1 là xa, lớn hơn 1 là gần. Ở 2.5D máy tiến vào làm lớp gần to nhanh hơn lớp xa (`parallax`).
- `g.ground` trượt sàn theo chiều sâu. `g.focus` làm mờ, vẽ trong buffer nhỏ.
- Lớp nền không được hở. Có hai phép kiểm: `background-gap` tính từ `bounds`, và cổng QA `no gaps between layers` tô nền hồng rồi đếm điểm ảnh lộ ra.
- `rig: {dead, lead, damp, speed}` làm máy bám có trọng lượng. Đường máy được tính trước cho cả cảnh.
- Lưới xem lỗi: `npm run frame -- <tập> <giây> --debug layers` hoặc `--debug depth`.

## Ánh sáng và bóng (`shadows.js`, `looks.js`)

- Bóng tiếp xúc: đậm nhất khi chạm, nhạt và loãng dần khi rời mặt đất.
- Bóng đổ: đường viền nhân vật bị ép xuống sàn theo hướng nắng của `look`. Chỉ vẽ trên sàn; trên bàn và ghế chỉ có bóng tiếp xúc.
- Rim light nằm ở mép hướng nắng, tắt ở `preview`. Không đổi màu trong `CHARACTER_LOCK.json`.
- Khi vẽ thu nhỏ phải dùng lọc `low`. Lọc `medium` đọc cả canvas, mà cỡ canvas phụ thuộc frame đã vẽ trước đó, nên kết quả hết xác định.

## Chuyển động và đạo cụ

- `support` cho biết thân tựa vào đâu; chỉ đo chân trượt khi thật sự đứng hoặc đi.
- Pha đạo cụ mới: `ground: [X, Z, rot]`, `keep: true` (giữ nguyên tư thế lúc nắm), `fling` (ném, nảy, trượt, nằm yên).
- `physics.js` mô phỏng một lần ở 1/240 giây rồi chỉ đọc theo `t`. Vật dẹt chỉ nằm trên mặt rộng.
- `collide.js` báo hai vật `solid` lấn nhau khi cùng hàng chiều sâu.
- `guide: true` là vật chỉ để tay bám, do phần khác vẽ; không bị đòi liên tục qua cú cắt. Phải khai rõ, không suy ra từ việc thiếu hàm vẽ.

## Âm thanh không gian (`pipeline/audio.mjs`)

- Scene khai `x` và `k` của nguồn. Pan và độ gần tính theo **máy quay của khổ đang xuất**, kể cả `tuning.json`.
- Tiếng ngoài khung nhỏ hơn nhưng không mất.
- `cueLedger` so cue đã khai với cue đã trộn; `unheardCues` tìm cue im lặng trên stem.

## Bất biến

- Frame là hàm thuần của `t`: vẽ riêng lẻ, sai thứ tự hoặc sau một phim khác đều cho cùng một ảnh (`tests/depth-film.test.mjs`).
- Khoá cache gồm mọi cài đặt render, cảnh trước (khi `dissolve`) và chỉnh máy của cảnh đó.
- `render.version` cao hơn bản engine đọc được thì báo lỗi, không đoán.
