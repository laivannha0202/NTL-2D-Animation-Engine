# Kiểm toán ban đầu V4

Ngày 2026-12-29. Gốc: `909c4c7d2ed3e5b1e0cae4eb180f6393503036fb` (HEAD của `main`, trùng `origin/main`). Nhánh làm việc: `upgrade/ntl-premium-v4-world-storytelling`.

Nhãn: **ĐỌC** đã đọc mã · **CHẠY** đã chạy kiểm thử · **TÁI HIỆN** đã tái hiện · **SUY LUẬN** cần xác minh · **CHƯA** chưa kiểm được.

## Máy thật lúc nâng cấp

| Mục | Dự kiến | Thực tế [CHẠY] |
|---|---|---|
| Hệ điều hành | Windows 11 | **Linux 6.14** (ổ dự án NTFS dùng chung với Windows) |
| CPU, RAM | i9-8950HK, 64 GB | đúng; 62,6 GB; CPU không có VNNI |
| Quadro P2000 | CUDA | lúc kiểm toán dùng `nouveau`, không có NVENC. **Sau đó người dùng cài driver 580.196.11 (kernel 7.0.0-56): NVENC chạy được** |
| Intel UHD 630 | QuickSync | tham số cũ thất bại; chạy được ở chế độ low-power CQP |
| Node.js | có | không có; đã đặt bản riêng ở `~/.local/share/ntl-studio` |
| Trình duyệt | Chrome | chỉ có Brave (Chromium 159) |

354 file bị git báo "đã sửa" chỉ khác kiểu xuống dòng CRLF/LF; không có thay đổi nội dung nào của người dùng bị mất. [CHẠY]

## Kiến trúc cũ [ĐỌC]

- Vào: `pipeline/cli.mjs`; tập phim là `episodes/<id>/episode.json` và các scene JavaScript.
- Hình: Chrome headless vẽ Canvas, nhiều worker, một bộ mã hóa mỗi cảnh, cache theo mã băm nguồn, rồi ghép.
- Tiếng: tổng hợp bằng mã và bản thu CC0, trộn theo stem, mastering đo lại trên AAC.
- Kiểm: `check` (không dựng hình), `qa` (trên phim giải mã), `improve` (thử sửa), `learn` (xếp thứ tự cách sửa).
- Không có: thuyết minh, phụ đề, nghiên cứu, kiểm chứng, đồ thị, bản đồ, quản lý tác vụ, khóa sản xuất.

## Baseline trên Linux trước khi sửa [CHẠY]

184 test: 182 đạt, 0 lỗi, 2 bỏ qua (QSV, NVENC). Nguyên văn: `quality/v4/baseline-tests-linux.txt`.

## Lỗi tìm thấy

| # | Lỗi | Bằng chứng |
|---|---|---|
| 01 | `versionOf` chỉ băm tên bản thu, không băm nội dung | ĐỌC, TÁI HIỆN |
| 02 | `verdict` đếm số khổ, không xét khổ nào; nhận báo cáo không ghi khổ, phiên bản hoặc file phim | ĐỌC, TÁI HIỆN |
| 03 | File tạm nhận chủ bằng PID; JSON ghi tạm cùng một tên; WAV ghi thẳng vào file thật | ĐỌC, TÁI HIỆN |
| 04 | Kiểm khung hình chỉ xét tâm và nửa bề ngang của chủ thể được khai | ĐỌC |
| 05 | S01E01 bản ứng viên: 24 lỗi MEDIUM mỗi khổ | CHẠY |
| 06 | Preview trượt QA thì bản ngang và dọc mới đã thay bản cũ | ĐỌC |
| 07 | Không có gì ngăn dựng cả tập | ĐỌC |
| 08 | Bộ đo tốc độ dừng khi FFmpeg không có VMAF | ĐỌC |
| 09 | QuickSync không chạy trên Linux | TÁI HIỆN |
| 10 | Đường dẫn Brave không được tìm | TÁI HIỆN |

Chưa kiểm được trên máy này: Windows, PowerShell, CUDA cho model AI (thiếu `libcublas.so.12`, không cài khi chưa được duyệt).
