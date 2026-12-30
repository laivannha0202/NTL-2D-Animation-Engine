# Báo cáo đồ họa chuyển động V4 (`src/graphics`)

Mọi dữ liệu dùng để thử là giả: **DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ**. Chưa sản xuất phim nào.

## Đã đo trên máy này (Linux, Brave headless)

| Mục | Kết quả |
|---|---|
| `node --test tests/v4/graphics.test.mjs` | 15/15 đạt |
| Đo chữ bằng bảng advance so với `ctx.measureText` | 54 trường hợp, sai lớn nhất 0,196% |
| Đỉnh chữ có dấu chồng vượt hộp | 0 |
| Cùng một khung vẽ lại sau khung khác / nạp lại | PNG giống từng byte (cả hai khung hình) |
| Thời gian vẽ một khung 1080p (CPU, chưa mã hóa) | chỉ nền ≈14 ms; hai thẻ so sánh ≈18 ms (bóng thẻ đã đáp được vẽ sẵn); cảnh hoạt hình ep001 để so ≈20 ms. Bản đồ đo trước khi thêm nền nhiều mặt: ≈50 ms |
| Contact sheet đã xem bằng mắt | `quality/v4/graphics/contact-landscape.jpg`, `contact-portrait.jpg` |

## Giao diện

```js
fromData(shot) → { id, duration, light: false, camera, vertical, transitionIn?, sfx, load(), draw(g, t) }
measure(shot, { portrait = false }) → { boxes, safe, subtitle, problems }
COMPONENTS[tên] = { type: "object", required, properties, narrow?, dense? }
TRANSITIONS
```

- Hộp tính bằng px của khung chuẩn 1920×1080 hoặc 1080×1920, ở trạng thái hiện đầy đủ. Ngoài các trường trong hợp đồng: cột có `axis` (`x`/`y`), miếng tròn có `angle`, nước có `iso3`, `tiny`.
- `player.html` và `openRenderer().load` nhận thêm `data`, `previousData` (cảnh trước khi `dissolve` cũng dựng từ dữ liệu). Khóa cache của cảnh dữ liệu phải gồm cả `data`; `sourceHash` đi theo được mã, phông và JSON bản đồ, không thấy được dữ liệu và ảnh (ảnh có `sha256` trong `data`, `load()` từ chối ảnh đã đổi).
- `style`: tên preset hoặc bộ token (ghi đè lên preset `id`, mặc định `neutral-professional`).
- `camera`: bỏ trống/`still`, hoặc `{ type: "push", zoom ≤ 1.04 }`; tự đứng yên khi có biểu đồ, bản đồ, sơ đồ, bảng, niên biểu.
- Chuyển cảnh: `cut`, `match` (là cắt thẳng), `dissolve`, `wipe`, `iris`, `whip`, `leaves`, `pass` của engine sẵn có; `fade` (mặc định 0,3 s) do cảnh tự vẽ để watermark còn ngay khung đầu. `wipe`, `iris`, `whip` vẫn che watermark ở các khung đầu.
- Vào cảnh: thẻ, trục, bản đồ xuất hiện trong 0,2 s đầu kể cả khi số liệu chờ cue theo lời (test lấy mẫu ở 0,3 s cho từng component).
- Ngắt dòng: cân các dòng, không xé từ ghép trong danh sách ở `text.js`, không để một chữ đứng lẻ.
- Số suy ra ở `beforeAfter`: không có số 0 đuôi; phần trăm tương đối tối đa 1 chữ số thập phân.
- Chiều sâu: nền nhiều mặt phẳng trôi chậm một lần trong cảnh, hoa văn và màu phụ riêng (`motif`, `accent2` trong token), thẻ có bề dày, đáp xuống theo thứ tự với bóng khít dần.
- Cue: `target` là id trong props (hoặc `<lớp>/<id>`, iso3 với bản đồ, id lớp hoặc `*` cho `reveal`/`hide`).

## Quy tắc bố cục

| | 16:9 | 9:16 |
|---|---|---|
| Vùng an toàn | x 96, y 54, 1728×972 | x 60, y 150, 960×1500 |
| Vùng dành cho phụ đề | x 240, y 868, 1440×158 | x 60, y 1390, 960×250 |
| Chữ nhãn nhỏ nhất | 28 px | 32 px |
| Chữ nguồn, watermark nhỏ nhất | 22 px | 26 px |

Khung dọc được dàn riêng (nhãn nằm trên cột ngang, thẻ so sánh và niên biểu xếp dọc, bản đồ tự phóng vào nội dung), không cắt từ khung ngang.

Mã lỗi: `overflow`, `overlap`, `too-small`, `subtitle-collision`, `contrast`, `missing-glyph`, `missing-unit`, `empty-data`, `bad-data`, `bad-props`, `pie-misuse`, `too-many-series`, `unknown-component`, `unknown-style`, `unknown-target`, `unknown-country`, `tiny-country`, `disputed-region`, `offmap`, `bad-asset`, `missing-credit`, `low-resolution`, `unknown-character`, `unknown-mood`.

## Độ đúng của dữ liệu

| Yêu cầu | Cách làm |
|---|---|
| Cột tỷ lệ | Bắt đầu tại 0, không chiều dài tối thiểu, không phối cảnh |
| Số âm | Đi xuống/sang trái từ vạch 0, có hoa văn chéo |
| Thiếu số | Để trống, ghi "không có dữ liệu" hoặc dấu ×; đường không nối; cột chồng thiếu phần thì không in tổng |
| Biểu đồ tròn sai | `pie-misuse` HIGH, không vẽ hình tròn, đổi sang cột |
| 20% → 25% | "Tăng 5 điểm phần trăm (tăng tương đối 25,0%)" |
| Không dựa vào màu | Đường khác nét và ký hiệu; mảng khác hoa văn; luôn có chú giải |
| Số đếm chạy | Chỉ khi có `from`; số cuối là số dữ liệu |

`beforeAfter` tự tính mức chênh và phần trăm tương đối từ hai giá trị: bộ kiểm chứng số (`checkShots`) cần biết hai con số này là suy ra.

## Bản đồ

Natural Earth 1:110m, commit ghim trong `src/assets/geo/SOURCE.md`; 63 nước/vùng không có ở 1:110m (có Singapore) lấy từ 1:50m để đánh dấu. Phép chiếu Equal Earth; kinh tuyến giữa theo nội dung; tuyến là cung tròn lớn.

Vùng tranh chấp: `src/assets/geo/disputed.json` (sửa được). Cảnh có focus hoặc highlight chạm tới luôn nhận `disputed-region` MEDIUM và **cần người duyệt**. Với Việt Nam: Hoàng Sa và Trường Sa không hiện ở 1:110m; đường biên Crimea, Kashmir là của Natural Earth, không phải quyết định của dự án.

## Phông và phong cách

- Be Vietnam Pro Regular/SemiBold/Bold, OFL, kho `google/fonts` commit `beb9d301cb48781efa4443109be639bd0615ab8c` (`src/assets/fonts/OFL.txt`).
- Đổi phông: `node src/graphics/build/metrics.mjs`. Đổi phong cách: `node src/graphics/build/styles.mjs`.
- Mười preset trong `config/styles/`: các cặp chữ/nền ≥ 4,5:1, màu dữ liệu ≥ 3:1 trên thẻ (kiểm trong test).

## Chưa kiểm hoặc còn hạn chế

| Mục | Trạng thái |
|---|---|
| Windows 11 | Chưa chạy |
| Mã hóa video, màu BT.709 sau mã hóa, banding của nền chuyển sắc | Chưa kiểm (chỉ kiểm ảnh PNG/JPEG) |
| Màu dữ liệu phân biệt được khi bỏ màu | Dựa vào hoa văn/nét; chưa mô phỏng ảnh xám từng preset |
| Thẩm mỹ, độ đọc trên điện thoại thật | NEEDS_REVIEW bởi người xem |
| Chế độ 2.5D của `modes.js` (mờ theo độ sâu) với cảnh đồ họa | Chưa chạy; chiều sâu hiện là nền nhiều lớp, bóng tiếp xúc, hình tách lớp |
| `photo.focus` | Chưa dùng: ảnh luôn hiện trọn, không cắt, không méo |
| Niên biểu | Mốc cách đều, có ghi "không theo tỷ lệ thời gian" khi năm không đều |
| Sơ đồ nhiều nút, nhiều hàng, nhiều chuỗi | Báo lỗi để tách cảnh, không tự tách |
| Bản đồ khung dọc nhìn toàn cầu | Đọc được nhưng nhỏ; nên đặt `focus` |
