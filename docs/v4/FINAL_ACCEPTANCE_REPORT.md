# Báo cáo nghiệm thu V4

Ngày 2026-12-29 · gốc `909c4c7` · đã gộp vào `main` · Linux 7.0.0-56, NVIDIA 580.196.11.

## Ba câu hỏi

1. **Chạy đến đâu trên máy này?** Tìm web qua OMP, mở trang nguồn, đọc giấy phép và tải một ảnh: đã chạy thật một lượt (`quality/v4/probe.json`, ghi trước khi đổi driver). Giọng Việt offline: chạy thật bằng CPU. Renderer: chạy thật. GPU P2000: NVENC chạy được; chưa dùng cho model AI.
2. **Đầu vào mô phỏng qua trọn pipeline?** **Có**: phim ngang và dọc dưới 30 giây có giọng, hình, phụ đề và QA thật. Phần AI viết kịch bản dùng câu trả lời ghi sẵn.
3. **Chủ đề thật ra video dài?** `NOT_RUN_BY_REQUEST`

## T01–T24

| Nhóm | Nội dung | Kết quả | Đạt | Lỗi | Bỏ qua | Cần người |
|---|---|---|---|---|---|---|
| T01 | Dọn video an toàn | PASS | 1 | 0 | 0 |  |
| T02 | Khóa sản xuất | PASS | 4 | 0 | 0 |  |
| T03 | Cache và nghiệm thu | PASS | 12 | 0 | 0 |  |
| T04 | Chiều sâu và vật lý | PASS | 52 | 0 | 0 |  |
| T05 | Camera và khung hình | PASS | 7 | 0 | 0 |  |
| T06 | Chuyển cảnh và tiếng va chạm | PASS | 18 | 0 | 0 |  |
| T07 | Giọng đọc tiếng Việt | PASS | 12 | 0 | 0 | nghe giọng và 20 câu thử |
| T08 | Căn thời gian | PARTIAL | 8 | 0 | 1 |  |
| T09 | Màu và nhận diện | PASS | 30 | 0 | 0 | duyệt màu và phong cách |
| T10 | Tự học | PASS | 7 | 0 | 0 |  |
| T11 | Hiệu năng và phục hồi | PASS | 38 | 0 | 0 |  |
| T12 | Sau khi dọn | PASS | 5 | 0 | 0 |  |
| T13 | Phối âm | PASS | 1 | 0 | 0 | nghe ba bản phối |
| T14 | Trực quan hóa dữ liệu | PASS | 32 | 0 | 0 |  |
| T15 | Profile kể chuyện thế giới | PASS | 1 | 0 | 0 |  |
| T16 | Lệnh một chủ đề | PASS | 3 | 0 | 0 |  |
| T17 | Kết nối Internet | PASS | 4 | 0 | 0 |  |
| T18 | OMP và schema | PASS | 9 | 0 | 0 |  |
| T19 | Từ đầu đến cuối | PASS | 1 | 0 | 0 | xem và nghe video kỹ thuật |
| T20 | Kiểm chứng dữ kiện | PASS | 29 | 0 | 0 |  |
| T21 | Quyền và an toàn tài nguyên | PASS | 18 | 0 | 0 |  |
| T22 | Cập nhật từng phần | PASS | 7 | 0 | 0 |  |
| T23 | Timeline dài (mô phỏng) | PASS | 11 | 0 | 0 |  |
| T24 | Kiểm tra toàn hệ thống | PASS | 79 | 0 | 0 |  |

Tổng số bài khác nhau: **336 đạt, 0 lỗi, 1 chưa đạt mục tiêu (todo)**. Chạy lúc 2026-12-29T16:49:12.225Z.

T17 đọc bản ghi của lượt thử mạng, không gọi mạng lại.

## 15 hạng mục

| # | Hạng mục | Trạng thái |
|---|---|---|
| 1 | Sửa lỗi hiện hữu | xong sáu lỗi, có bài kiểm lại |
| 2 | Không gian 2.5D | xong cho đồ họa kiến thức; cần người duyệt hình |
| 3 | Chuyển động, vật lý | giữ engine cũ, các bài kiểm đạt |
| 4 | Biểu cảm | giữ engine cũ, các bài kiểm đạt |
| 5 | Thuyết minh offline | chạy được; **giọng chưa được người duyệt** |
| 6 | Đồng bộ | trung vị đạt, **P95 chưa đạt** |
| 7 | Camera | phát hiện tốt khi lệch kế hoạch; kế hoạch dở sẵn chỉ bắt 66% |
| 8 | Chuyển cảnh | xong, có bài kiểm |
| 9 | Âm thanh | loudness đạt; cần người nghe |
| 10 | Màu, phong cách | xong; cần người duyệt |
| 11 | Nhận diện | bảy nhân vật không đổi |
| 12 | Tự học | chỉ lợi nhẹ; giữ `observe` |
| 13 | Kiểm định | chạy trên phim đã giải mã |
| 14 | Phần cứng | đã đo; chưa dùng CUDA cho AI |
| 15 | Tự phục hồi | ngắt ba lần vẫn không mất phần đã xong |

## Chưa xác minh

- Windows và hai file `START-NTL-STUDIO`.
- `/thegioi` chạy trọn từ OMP tới chương trình (mới kiểm: OMP nhận ra lệnh và mở rộng đúng).
- Kịch bản do AI thật viết, nhiều nguồn thật, phim dài; chi phí và token của một phim.
- Giọng đọc và căn từ trên GPU.

## Mức sẵn sàng

Sẵn sàng cho **một lần thử thật có người theo dõi** sau khi bạn duyệt giọng và hình. Chưa sẵn sàng để sản xuất hàng loạt.

## Bằng chứng

- Phim và trang duyệt: `workspace/jobs/20261229-163326-38ab5a/output/` (mở `REVIEW.html`).
- `quality/v4/verify.json`, `e2e.json`, `benchmark.json`, `tts-bench.json`, `learning-eval.json`.
