# Dọn video cũ

| Mục | Kết quả |
|---|---|
| Video đã xóa | **295** |
| Dung lượng giải phóng | **2.093.358.326 byte (2,09 GB)** |
| Chạy lần hai | xóa thêm 0 |
| Giữ lại vì không chứng minh được nguồn | 1: `output/color-test.mp4` (10 KB, 3 giây) |
| File khác bị mất | 0 trên 1.118 file đã đối chiếu tên trước và sau |

Gồm 43 file ở `output/`, 21 bản sao ở `output/backup/` và 231 phân cảnh ở `cache/segments/`.

- Danh sách trước khi xóa (tên, kích thước, SHA-256, lý do): `quality/v4/cleanup-manifest.json`.
- Sổ đã xóa: `quality/v4/removed-videos.json`. Khôi phục sau lỗi đọc sổ này và không đưa video đã xóa trở lại.
- Cách xóa: từng file một, kiểm lại mã băm, đường dẫn thật, liên kết, git và mốc thời gian ngay trước khi xóa. Công cụ chỉ nhận video làm trước 2026-12-29 nên không chạm video tương lai.
- Còn giữ: WAV, ảnh bìa, báo cáo, mã nguồn ba tập. `output/backup/truoc-nang-cap-tap-03.tar` là file nén, không được mở hay xóa.
- `tap-01`, `tap-02`, `tap-03` đã ra khỏi hàng đợi; hàng đợi mặc định trống.

Muốn xóa file còn lại: tự xóa `output/color-test.mp4` nếu bạn không cần.
