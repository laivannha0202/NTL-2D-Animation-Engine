# Ảnh và quyền sử dụng (V4)

## Luồng `findImages(need, { adapters, limits, dir, now, log })`

Tìm bằng API có metadata → quyền → đúng chủ thể, nơi, thời gian → tải qua `net.mjs` vào sandbox → nhận dạng magic byte → ffprobe và giải mã FFmpeg → kích thước, tỷ lệ, độ nét, trùng lặp → `assets`, `rejected` (kèm mã lý do), `fallback`. File không đạt bị xóa.

`need = { needId?, shotIds?, subject, keywords?, query?, location?, locationAliases?, year? | period: { from, to }, type?, minWidth?, orientation? }`

| Nguồn | Lấy giấy phép từ | Ghi chú |
|---|---|---|
| Wikimedia Commons API | `extmetadata` | tải bản 1920 px, lưu cả URL gốc |
| Openverse API | trường `license` | trang tổng hợp: ghi điều kiện "đối chiếu trang gốc khi duyệt"; không có ngày chụp nên cảnh cần đúng thời gian sẽ bị từ chối |
| NASA Image Library | API không có trường giấy phép | chỉ nhận mục của NASA/JPL không có dấu hiệu bản quyền bên thứ ba (`NASA-PD-USGov`), dựa trên [hướng dẫn của NASA](https://www.nasa.gov/nasa-brand-center/images-and-media/); đây là suy đoán từ metadata |

## Chính sách tự động

| Giấy phép | Kết quả | Điều kiện ghi lại |
|---|---|---|
| CC0, Public Domain / PD | dùng được | — |
| CC BY | dùng được khi có tác giả và liên kết giấy phép | ghi công, nêu đã chỉnh sửa |
| CC BY-SA | như trên | thêm: bản phái sinh của ảnh phải cùng giấy phép |
| NC, ND, fair use, "all rights reserved", GFDL đơn lẻ, không rõ | **từ chối** | — |
| Có hạn chế khác (nhân vật nhận diện được, nhãn hiệu, huy hiệu...) | `NEEDS_REVIEW`, không tự dùng | — |
| SVG | **từ chối** (không chạy, không rasterise) | — |

Không có ảnh đạt: `fallback = { type: "original-graphics", component }` (bản đồ, biểu đồ, sơ đồ tự vẽ). `credits(assets)` tạo phần ghi công; `writeAssets(dir, assets)` ghi `assets.jsonl` và `credits.txt`.

## Giới hạn ảnh (`config/research/default.json` → `assets`)

Tối thiểu 1280 px một cạnh, tải ≤ 15 MB, ≤ 60 triệu điểm ảnh, tỷ lệ ≤ 3,2, độ nét (phương sai Laplacian) ≥ 30, trùng khi băm cảm quan lệch ≤ 6/64 bit.

## Kiểm thử

| Kiểm tra | Kết quả |
|---|---|
| `node --test tests/v4/assets.test.mjs` (T21, ảnh FFmpeg tự vẽ, máy chủ cục bộ) | 5/5 đạt: thiếu giấy phép, sai năm, sai nơi, ảnh hỏng, ảnh mờ, file giả định dạng, chuyển hướng tới metadata, SVG có script, thay bằng đồ họa gốc |
| Tìm thật (chỉ metadata) Openverse, NASA, Commons | mỗi nguồn trả 5 ứng viên, phân loại giấy phép được |
| Probe tải một ảnh PD từ Commons | đạt |

## Chưa được kiểm chứng

- "Đúng nội dung, đúng nước, đúng thời" chỉ dựa trên chữ trong metadata; **không nhìn ảnh**. Người duyệt phải xem.
- Ngưỡng độ nét 30 mới thử trên ảnh tổng hợp, chưa hiệu chỉnh trên ảnh tư liệu thật.
- Không phát hiện watermark.
- Giấy phép do người đăng khai; phần mềm không xác minh được người đăng có quyền.
- Font (Be Vietnam Pro, OFL), Natural Earth (PD), giọng VieNeu (Apache-2.0 cho mã và model theo repo), âm thanh tổng hợp bằng code không đi qua module này.
