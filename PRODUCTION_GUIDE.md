# Hướng dẫn dùng tính năng mới

Các bước làm một tập nằm ở `PRODUCTION_WORKFLOW.md`. File này nói cách dùng từng phần mới trong cảnh.

## Đạo cụ: `props`

```js
props: {
  cup: {
    draw: (c, s) => cup(c, s.x, s.y, s.level, s.rot), // s: { t, x, y, rot, state, owner, level }
    z: 905,                                  // số, hoặc hàm của t; vẽ xen giữa các nhân vật
    grips: [[0, -26], [0, -26]],             // điểm nắm của tay 0 và tay 1, tính từ gốc đạo cụ
    box: [60, 62], weight: 0.25, material: "glass",
    surface: 844, hull: [[-19, 0], [19, 0]], // để check biết có lún xuống mặt bàn không
    path: [
      { t: 0, at: [1026, 844, 0] },                                          // nằm yên
      { t: 2, by: "bruno", hands: [0], sound: "cup" },                       // chạm và nhấc lúc 2 s
      { t: 4, by: "toro", hands: [1] },                                      // trao sang tay bạn
      { t: 6, at: [880, 844, 0], over: 0.4, sound: "cup" },                  // đặt xuống, chạm lúc 6,4 s
    ],
  },
},
```

| Pha | Ý nghĩa | Tuỳ chọn |
|---|---|---|
| `{ t, at }` | đi tới chỗ này và nằm yên | `over` (giây), `ease`, `arc` (px bay cong), `sound`, `opts` |
| `{ t, by }` | nắm lúc `t`; tay bắt đầu với trước đó `reach` giây | `hands`, `hold: (người, t) => [x, y, rot]`, `rot`, `offset`, `steady`, `use`, `grips` |
| `{ t, fall }` | rơi hoặc ném, rồi nảy | `arc`, `bounce`, `sound` |

- Vị trí luôn nối liền: pha sau bắt đầu từ đúng chỗ pha trước đang có.
- Tay bám đúng điểm nắm, tay không dài ra; vật thấp thì nhân vật tự khom, gối gập. Ở quá tầm: `check` báo `grip`.
- `touch: [{ t, with, own, other, sound }]`: hai đạo cụ chạm nhau tại hai `points`; tiếng phát đúng frame chạm.
- `helpers: [{ by, hands, on, off }]`: người thứ hai cùng giữ.
- Cú nhảy cố ý: `intended: [[từ, đến, "lý do"]]`. Thời gian trôi giữa hai cảnh: `lapse: "lý do"`.
- Đọc trong `over`: `prop("cup")`. `watch` và `see` dùng được tên đạo cụ.

## Nước

`liquid(mức đầu, [[t0, t1, mức, nguyên nhân]])` cho `at(t)` và `slosh(t)`; `pool()` giữ mặt nước nằm ngang khi cốc nghiêng; `streamSpan()` cho dòng chảy có đầu, có đuôi. Mẫu đầy đủ: `episodes/tap-02/common.js` và cảnh `s04-pipo-mo.js`.

## Máy quay và chuyển cảnh

```js
import { shot, rack } from "../../../src/story/camera.js";
shots: [shot("wide", 0, { on: ["koko", "bibi"], x: 900 }), shot("insert", 3.2, { on: "cup", x: 900, y: 730, move: "pushIn" })],
focus: rack([[0, 0], [2, 7]]),                 // làm mờ nền từ giây 2
transitionOut: { type: "leaves", duration: 0.45, direction: -1 },
```

Cỡ: `establishing wide medium overShoulder closeUp reaction insert extremeCloseUp`. Chuyển động: `hold pan tilt dolly pushIn pullOut reveal track`.
Khung dọc: `v: { x, y, w }` (`y` là độ cao giữa khung) hoặc `v: { follow: [...] }`.
Chuyển cảnh: `iris` mở và kết phim; `leaves` thời gian trôi ở ngoài trời; `dissolve` thời gian trôi, êm; `whip` đổi chỗ đột ngột, hài; `fade`, `wipe`. Cắt thẳng vẫn là mặc định.

## Bảng màu, nhịp hài, nhạc

- `look: "summerMorning"`: xem `ART_STYLE_GUIDE.md`.
- `beats(t0, { setup, anticipate, action, hold, react, who })`: các mốc của một gag; `who` cộng thời gian phản ứng riêng của nhân vật.
- `score([[0, "calm"], [4, "curious"], [9, null]], { end })`: nhạc theo cảm xúc, đổi đúng phách.
- Diễn xuất mới: `A.relief A.shy A.droop A.pant A.push A.sit`. Với `motion: 3`, mỗi nhân vật có tốc độ đổi mặt, tốc độ tay và độ nảy khi dừng riêng (`MANNER` trong `src/story/motion2.js`).

## Tự kiểm và tự cải tiến

| Lệnh | Việc |
|---|---|
| `npm run check -- <tập>` | Tìm lỗi không cần render; `--json` cho máy đọc |
| `npm run improve -- <tập>` | Kiểm → thử cách sửa → preview → QA → giữ hoặc trả lại. `--final` render cả hai khổ |
| `npm run approve -- <tập>` | Tập đã duyệt: `improve` từ chối đụng vào |
| `npm run regress` | So hình mọi tập với bản đã chấp nhận; `--update` để chấp nhận hình mới |
| `npm run sounds` | Kiểm kê file âm thanh |

`--dry`: thử trong bộ nhớ, không ghi gì. `--suggest`: chỉ liệt kê. `npm run improve:all`: cả ba tập.

Nó chỉ được sửa: máy quay (dời ≤ 90 px, cỡ 0,86–1,12, làm êm ≤ 0,5 giây), lệch tiếng (≤ 4 frame), cao độ một tiếng lặp (±7%), encoder dự phòng. Danh sách và giới hạn: `pipeline/learning/policy.mjs`. Kết quả ghi ở `episodes/<id>/tuning.json`; xoá file đó là về như cũ. Bản sửa chỉ được giữ khi **cả hai khổ** của cùng một phiên bản qua QA; không thì tuning và video tốt trước đó được trả lại, kể cả khi máy tắt giữa chừng (lần chạy sau tự trả). Video lỗi nằm ở `cache/failed/<id>/`.

### Học từ các lần sửa

Mỗi lần thử được ghi vào `quality/learning/trials.*.jsonl`. `production` là phim thật, `simulated` là lỗi tạo ra để luyện; hai loại không trộn file. Xếp hạng: `(thành công + 1) / (lần thử + 2)` trong hoàn cảnh giống nhất có ít nhất 4 lần thử, cộng mức giảm lỗi, trừ lỗi phát sinh, rollback và thời gian.

| Lệnh | Việc |
|---|---|
| `npm run learn` | Luyện trên lỗi tạo sẵn, trong bộ nhớ; `-- --dry` không ghi |
| `npm run learn:evaluate` | Giữ lại từng tập, học từ hai tập kia, so với quy tắc cùng ngân sách |
| `npm run learn:status` | Đã biết gì, ai đang quyết thứ tự |
| `npm run learn:rollback` | Bỏ lần luyện cuối, lần đổi chế độ cuối, lần chạy dở |
| `npm run learn -- --observe` / `--auto` / `--off` | Chỉ ghi / cho xếp thứ tự / tắt. `--auto` bị từ chối khi lần đánh giá cuối chưa hơn quy tắc |
| `npm run learn -- --freeze` / `--unfreeze` | Dùng điều đã biết, không ghi thêm |
| `npm run feedback -- tap-01 good "ghi chú"` | Ý kiến người duyệt |

Mặc định là `observe`: quy tắc quyết định, hệ thống chỉ ghi.

## Quay lại bản cũ

Về 2D từ 2.5D: `docs/ROLLBACK_GUIDE.md`.

- Bỏ cả đợt nâng cấp: `git switch main`. Nhánh `main` chưa bị đụng tới.
- Bỏ riêng chỉnh tự động của một tập: xoá `episodes/<id>/tuning.json`.
- Bỏ điều hệ thống đã học: `npm run learn:rollback`, hoặc xoá `quality/learning/`.
- Bỏ bảng màu của một cảnh: xoá dòng `look`.
- Video, sheet trước nâng cấp: `output/backup/truoc/`. Việc đang làm dở của bạn trước nâng cấp: `output/backup/truoc-nang-cap.patch` và `truoc-nang-cap-tap-03.tar`.
