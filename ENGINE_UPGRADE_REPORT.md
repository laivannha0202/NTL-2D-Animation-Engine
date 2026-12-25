# Nâng cấp engine

## 2026-12-25: `motion: 3` — chân trụ, gối, chuỗi ánh mắt

Điểm khôi phục: commit `6f56cd1` (working tree sạch trước khi sửa). Bật theo cảnh, nên phim đã duyệt giữ nguyên hình.

### Kiểm toán

| Chức năng | Hiện trạng trước | Vấn đề | Hướng xử lý |
|---|---|---|---|
| Rig xoay góc, xương tay IK, giới hạn khuỷu | tốt | — | giữ |
| Chân | một ống từ hông tới cổ chân | không gối, dài ngắn tuỳ bước | gối IK, chiều dài cố định, chỉ khi `motion: 3` |
| Gait, foot lock | pha theo quãng đường | trần nhịp làm trượt; `lift`, `lean`, squash kéo chân khỏi đất; chỉ tính trục x | lịch bước + khoá world sau cùng |
| Pose blending, envelope act | tốt | — | giữ |
| State machine | act `[t0, t1, act]` + tự động idle/walk/run | thiếu sprint, brake, pivot, anticipation, sleep | trạng thái chân liên tục + `A.sleep`; không thêm hệ trạng thái thứ hai |
| Ánh mắt | mắt trễ, đầu chỉ nghiêng nhẹ | đầu và thân không theo | chuỗi mắt → đầu → thân theo `REACTION` |
| Biểu cảm, chớp mắt | tốt | eye pop đẩy lông mày ra khỏi đầu | chặn ở mức `panic` |
| Idle | nhiễu không lặp | không nhìn quanh | liếc ngẫu nhiên xác định |
| Secondary, follow-through | tốt | — | thêm nảy theo bước, kính KOKO, cổ TORO |
| Squash, stretch, eye pop, take, double take, stagger, hold | có (opt-in) | — | giữ |
| Smear | vệt đặc | đọc như mảng rời | vệt mờ dần từ trong thân |
| Bụi | takeoff, skid, land, bump | không gắn bước chạy | `FX.step` có trọng lực, đúng chỗ đặt chân |
| Camera, parallax, shake, khung dọc | tốt | — | giữ |
| Âm thanh từ chuyển động | tốt | tiếng bước suy từ pose | lấy từ lịch bước |
| Cache, render, QA | tốt | QA không bắt khoảng lặng | thêm "no dead air" |

### Sai số chân trượt (BRUNO, px màn hình mỗi frame 30 fps, lớn nhất)

| px/s | cũ ngang | cũ chéo | cũ quay lại | `motion: 3` (cả ba) |
|---|---|---|---|---|
| 100 | 10,6 | 10,1 | 11,6 | 0 |
| 300 | 27,7 | 24,7 | 21,2 | 0 |
| 600 | 50,7 | 49,5 | 29,0 | 0 |
| 900 | 39,0 | 39,9 | 29,1 | 0 |
| 1200 | 56,1 | 49,6 | 35,1 | 0 |

Cách đo (`pipeline/motion-check.mjs`): chỉ các frame liên tiếp mà chân được coi là đang đỡ. Bản cũ: pose để chân ở độ cao nghỉ; bản mới: lịch bước nói chân đang đặt. Trong demo 36 s: BRUNO 20,6 → 0; KOKO 7,6 → 0. Số 0 là do cách dựng (chân khoá rồi nghịch đảo), không chứng minh dáng đi đẹp.

### Giới hạn còn lại

- Chân vung được phép tụt lại nhưng bị kẹp ở chiều dài chân; chân trụ có thể tới 1,03× ở tốc độ cao.
- Chạy 1200 px/s: mỗi lần đặt chân chỉ khoảng 2–3 frame ở 30 fps.
- Trên đường chéo, chân trụ nằm ở độ cao đất tại chỗ đặt, không phải dưới thân.
- Chưa có khuỷu/gối giới hạn cho ZIPP (bánh xe) và PIPO đang bay.
- Portrait dùng lịch bước riêng khi cảnh có `portrait` override.
- S01E01 chưa bật; bật sẽ đổi chuyển động và tiếng bước, chờ bạn duyệt.

# Đợt 2026-12-24

Nguyên tắc: dùng lại trước, mở rộng sau, tạo mới cuối cùng.

## Kiểm toán và quyết định

| Chức năng | OMP | NTL-2D trước | Quyết định | Lý do | Chi phí |
|---|---|---|---|---|---|
| Nạp skill | có (`.agents/skills`) | thư mục rỗng | tạo 1 skill | chưa có skill nào trùng | ~300 byte mô tả mỗi phiên |
| Project memory | có (`memory.backend`, đang `off`) | `AGENTS.md` | dùng `AGENTS.md`, giữ `off` | backend tốn request | 0 |
| Nén ngữ cảnh, todo, subagent | có | — | dùng của OMP | không xây lại | 0 |
| Browser skill `playwright-cli` | cài toàn cục | render bằng CDP | không dùng | không cần cho render | 0 |
| Rig, IK hai đoạn, giới hạn khớp, blending, ánh mắt, idle, follow-through, anticipation, overshoot | — | tốt (`rig`, `ik`, `motion2`) | tái sử dụng | đã có test | 0 |
| Âm thanh sinh từ chuyển động | — | tốt | tái sử dụng, nối thêm `fx` | một nguồn thời gian | 0 |
| Squash, stretch | — | rải rác (`jump`, `stops`) | mở rộng: act `C.*` có giới hạn nhân vật | cần gọi được theo ý | chỉ khi dùng |
| Eye pop, take, double take, stagger | — | chưa có | tạo trong `src/story/comedy.js` | — | chỉ khi dùng |
| Smear, bụi takeoff/skid/bump, impact hold | — | chỉ có `dust` đơn, `freezeAt` | tạo, opt-in | — | vài lệnh vẽ trong cửa sổ hiệu ứng |
| Camera cắt, đẩy, bám, khung dọc | — | tốt | tái sử dụng, thêm cú nhún khi hold | — | 0 |
| Cache theo hash, render song song, QSV + x264, QA | — | tốt | giữ nguyên | đã có test | 0 |
| Catalog chuyển động, âm thanh | — | hai file viết tay, thiếu act | sinh từ code | tránh lỗi thời | 0 khi render |
| Template tập | — | cảnh demo "Bự" | thay bằng cảnh `scene()` + `storyboard.js` | khớp cấu trúc S01E01 | 0 |
| Animatic | — | nằm trong tập 1, import cứng storyboard của nó | chuyển vào `src/story/animatic.js` | tập mới không chạy được | 0 |
| Kiểm liên tục chuyển động | — | script riêng cho motion test | `npm run motion` | dùng cho mọi tập | ~2 s/tập |
| Lip-sync, engine/dependency mới, AI video | — | không | không làm | không cần | — |

## Phân loại hiện trạng

1. **Đã có, chạy tốt:** các dòng "tái sử dụng" và "giữ nguyên"; 44 act `A.*` (đã đếm: đúng 44).
2. **Có nhưng còn lỗi:** nhịp chân và tay giật khi chạy rồi đứng (đã sửa); animatic gắn cứng tập 1 (đã sửa); `storyboard` lỗi với tập chưa có `shot-notes.json` (đã sửa).
3. **Có nhưng chưa dùng:** `A.mimic`, `A.tail`, `A.lean`; các tiếng đánh dấu "chưa dùng" trong `AUDIO_LIBRARY.md`.
4. **Thiếu, đã bổ sung:** bảng trên.
5. **Không cần:** reference riêng cho nhân vật, đạo cụ, bối cảnh, camera, workflow, token trong skill: đã có `CHARACTER_BIBLE.md`, `ASSET_REGISTRY.json`, `PRODUCTION_WORKFLOW.md`; chép lại là trùng.

## File

- Mới: `src/story/comedy.js`, `src/story/animatic.js` (chuyển từ `episodes/s01e01-animatic/`), `pipeline/catalog.mjs`, `pipeline/motion-check.mjs`, `templates/storyboard.js`, `.agents/skills/ntl-2d-production/`, `episodes/comedy-{before,after}/`, `tests/comedy.test.mjs`.
- Sửa: `src/story/{director,motion2}.js`, `pipeline/{cli,registry,storyboard}.mjs`, `templates/scene.js`, `package.json`, `ASSET_REGISTRY.json` (thêm chữ ký đạo cụ), 11 cảnh animatic, tài liệu.
- Không đổi: thiết kế 7 nhân vật, `CHARACTER_LOCK.json`, `CHARACTER_BIBLE.md`, engine vẽ, render, QA.

## Lỗi chưa sửa

- **S01E01 áp dụng bản sửa:** render lại sẽ đổi tiếng bước và chuyển động ở `s02` (và các khoảnh khắc dừng chạy ở cảnh khác, ví dụ `s04` 2,2 s, `s07` 17,6 s). Chờ bạn duyệt.
- **S01E01, khung cần người xem** (`npm run motion -- s01e01`): tay đổi nhanh, lớn nhất `s02` BRUNO 5,97 s (phần lớn ngoài khung), `s01` BRUNO 13,6 s, `s04` KOKO 21,9 s. Có thể là cử chỉ nhanh, có thể là chuyển act gấp; chưa phân loại hết.
- **S01E01 ép pose quá giới hạn model sheet:** BIBI nấp sau đảo bếp (`sy 0,55`, giới hạn 0,75) ở `s02`, `s03`.
- Bàn chân hơi trượt khi chạy vượt trần nhịp.
- Engine chưa độc lập series: cast, độ dài tay, tính cách nằm trong `src/story/`; `drawPressing` riêng cho BIBI. Tách khi có series thứ hai.
