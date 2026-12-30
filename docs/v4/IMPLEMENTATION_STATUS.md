# Tiến độ V4

Gốc `909c4c7`, đã gộp vào `main`. Khóa sản xuất: **BẬT**.

- **Đã làm:** toàn bộ phần chạy được khi còn khóa. Bảng 15 hạng mục và T01–T24: `FINAL_ACCEPTANCE_REPORT.md`.
- **Đang làm:** không.
- **Còn lại:** P95 căn từ; người dùng nghe giọng và duyệt hình; thử trên Windows; một lần thử chủ đề thật sau khi mở khóa.
- **Bị chặn:** Whisper trên GPU, cần gói `libcublas` (chờ duyệt).
- **Dependency:** không thêm gói npm. Node và ba môi trường Python nằm ngoài dự án, ở `~/.local/share/ntl-studio` (5,2 GB gồm model).
- **Lệnh tiếp tục:** `npm run v4:doctor`, rồi `npm run v4:verify`.

## Mục lục

| Tài liệu | Nội dung |
|---|---|
| `WORLD_STORYTELLING_GUIDE.md` | Cách dùng, cho người không lập trình |
| `FINAL_ACCEPTANCE_REPORT.md` | Kết quả nghiệm thu |
| `FULL_BUG_FIX_REPORT.md` | Lỗi đã sửa và còn lại |
| `INITIAL_AUDIT.md`, `VIDEO_CLEANUP_REPORT.md` | Hiện trạng ban đầu, video đã xóa |
| `ENGINE_ARCHITECTURE.md`, `CONTRACT.md`, `TECHNOLOGY_RESEARCH.md` | Kiến trúc, giao diện, công nghệ |
| `OMP_INTEGRATION_GUIDE.md`, `RESEARCH_ENGINE_REPORT.md`, `FACT_CHECKING_REPORT.md`, `ASSET_LICENSE_REPORT.md` | OMP, nghiên cứu, kiểm chứng, ảnh |
| `VIETNAMESE_TTS_REPORT.md`, `AUDIO_ENGINE_REPORT.md`, `MOTION_GRAPHICS_REPORT.md` | Giọng, âm thanh, đồ họa |
| `SELF_LEARNING_REPORT.md`, `QUALITY_ASSURANCE_REPORT.md` | Tự học, kiểm định |
| `PERFORMANCE_REPORT.md` | Hiệu năng, P2000, **token** (gộp `TOKEN_OPTIMIZATION_REPORT`) |
| `WINDOWS_P2000_GUIDE.md`, `ROLLBACK_GUIDE.md` | Windows, khôi phục |
