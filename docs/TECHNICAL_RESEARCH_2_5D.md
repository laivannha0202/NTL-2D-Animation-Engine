# Nghiên cứu kỹ thuật cho 2.5D

Ngày xem: 2026-12-25. Không cài đặt, không chép mã; chỉ lấy nguyên lý.

Phần lớn mã 2.5D được viết trước khi đọc các nguồn này. Bảng dưới là **đối chiếu**, không phải nguồn gốc của thiết kế: "Khớp" nghĩa là engine dùng cùng nguyên lý, không phải chép từ đó. Mã được đọc theo đoạn liên quan, không đọc cả dự án.

| Dự án | Commit | Giấy phép | Đã đọc | Nguyên lý | Đối chiếu trong engine |
|---|---|---|---|---|---|
| [Matter.js](https://github.com/liabru/matter-js) | `b8ee71cd7f9b` | MIT | mã `src/collision/Collision.js`, `canCollide` trong `Detector.js` | trục tách (SAT): lấy độ chồng nhỏ nhất trên mọi trục, dừng khi một trục không chồng; lọc theo nhóm | Khớp: `overlap()`, `meets()` trong `src/story/collide.js` |
| [PixiJS](https://github.com/pixijs/pixijs) | `faa85b9db465` | MIT | mã `reparentChildAt` trong `childrenHelperMixin.ts`, `sortMixin.ts` | đổi cha: nghịch đảo ma trận thế giới của cha mới, nhân với ma trận thế giới của con; xếp theo hiệu `zIndex` | Khớp: `reparent()` trong `src/engine/transform.js` (đạo cụ `keep`); `byDepth()` trong `src/story/depth.js` |
| [pixi-viewport](https://github.com/davidfig/pixi-viewport) | `c156dbc84e2c` | MIT | mã `src/plugins/Follow.ts` | bám mục tiêu với bán kính nghỉ, tốc độ tối đa, gia tốc; cộng dồn theo từng frame | Khớp vùng nghỉ và giới hạn tốc độ; khác ở chỗ `bakeFollow()` (`src/story/camera.js`) tính trước cả đường máy |
| [Motion Canvas](https://github.com/motion-canvas/motion-canvas) | `7b91435c301d` | MIT | mã `packages/core/src/threading/threads.ts` | mỗi luồng là một generator, tiến từng bước | Không dùng, xem dưới |
| [Box2D](https://github.com/erincatto/box2d) | `1b7aa84014e4` | MIT | chú thích `b2World_Step` trong `box2d.h`, một phần `types.h`; không đọc bộ giải | bước thời gian cố định, có bước con | Khớp bước cố định: `letGo()` trong `src/story/physics.js` |
| [Godot](https://github.com/godotengine/godot) | tài liệu bản *stable* | MIT | một phần trang [2D parallax](https://docs.godotengine.org/en/stable/tutorials/2d/2d_parallax.html); không đọc mã | `scroll_scale` < 1 trông xa, > 1 trông gần | Khớp: `layerAt()` trong `src/engine/projection.js` |
| [FFmpeg](https://github.com/FFmpeg/FFmpeg) | tài liệu trang chủ | LGPL/GPL, chạy như chương trình ngoài | vài dòng về `loudnorm` trong [filters](https://ffmpeg.org/ffmpeg-filters.html); không đọc mã | dò đỉnh thật cần nâng mẫu lên 192 kHz | Không đổi cách master |

## Chưa đọc

- **three.js** (`0fe7e6bb9102`, MIT): không mở mã. Phép chiếu trong `project()` là công thức phối cảnh thông thường.
- **Spine runtimes** (`a58210a5f2e4`): không mở mã. API của GitHub không nhận ra giấy phép chuẩn (`NOASSERTION`), nên không dùng.
- **pixijs/filters** (`bbad64db7384`): không mở mã.

## Vì sao không dùng thẳng

| Phần | Lý do |
|---|---|
| WebGL (PixiJS, three.js) | Là một đường dựng khác cần dependency mới. Chưa đo backend GPU, nên không có số liệu để kết luận nhanh hay chậm hơn. |
| Mô phỏng hoặc bám máy theo từng frame (Matter.js, Box2D, pixi-viewport) | Frame được dựng song song, không theo thứ tự. Kết quả phải là hàm của `t`, nên được tính trước. |
| Generator (Motion Canvas) | Luồng tiến từng bước, không nhảy thẳng tới một frame bất kỳ. |

Không thêm dependency nào.
