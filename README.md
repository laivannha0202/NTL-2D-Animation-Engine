# Xưởng phim hoạt hình 2D (OMP-first)

Phim dựng bằng code: Canvas 2D → Chrome đã cài → FFmpeg. Render lại **không gọi AI** và không cần mạng.
Không có dependency npm, nên không cần `npm install`. Windows, Linux và macOS đều tự tìm Chrome và FFmpeg; GPU không bắt buộc.

Phim mẫu: *Quả táo cuối cùng*, 23 s, 1080p30, nhân vật "Bự" và "Tí Nị".

## Yêu cầu

Node ≥ 22, Google Chrome, FFmpeg/FFprobe (tự tìm trong PATH hoặc `%LOCALAPPDATA%\VideoTools`).

## Chạy

```bash
npm run doctor
npm run render -- ep001-qua-tao                      # output/ep001-qua-tao-full.mp4
npm run render -- ep001-qua-tao --profile vertical   # 1080x1920
npm run qa -- ep001-qua-tao
npm test                                             # khoảng 2–3 phút
npm run render -- comedy-after                       # demo hài 24 s
npm run render -- acting-after                       # demo diễn xuất 36 s (motion: 3)
node pipeline/compare.mjs acting-before acting-after acting-compare   # so sánh trái/phải
npm run motion -- acting-after                       # sai số chân trượt, giật tay
npm run check -- tap-01                              # chuyển động, đạo cụ, liên tục, máy quay, tiếng; không cần render
npm run improve -- tap-01 --final                    # kiểm, sửa an toàn, render hai khổ, QA, ghi quality/
npm run regress                                      # hình của mọi tập có đổi ngoài ý muốn không
npm run produce -- <tập>                             # cả tập: kiểm, sửa an toàn, hai khổ, QA, báo cáo
npm run produce:all                                  # cả ba tập; chạy lại là làm tiếp
npm run quality:report                               # file, dung lượng, SHA-256, âm lượng, QA của mọi video
npm run learn:status                                 # hệ học đã biết gì, ai đang quyết
npm run render -- tap-01 --mode 2d                   # bản 2D của một tập 2.5D
```

## Tài liệu

| File | Nội dung |
|---|---|
| `PRODUCTION_WORKFLOW.md` | Làm tập mới |
| `.agents/skills/ntl-2d-production/` | Skill OMP cho sản xuất |
| `ANIMATION_LIBRARY.md`, `AUDIO_LIBRARY.md`, `STAGE_LIBRARY.md` | Catalog sinh từ code (`npm run catalog`) |
| `docs/PRODUCTION_2_5D.md` | Làm phim 2.5D |
| `docs/ENGINE_2_5D_ARCHITECTURE.md`, `docs/TECHNICAL_RESEARCH_2_5D.md` | Kiến trúc 2.5D, đối chiếu với dự án khác |
| `docs/ROLLBACK_GUIDE.md` | Quay lại 2D, bản trước, trạng thái trước khi học |
| `docs/WINDOWS_P2000_GUIDE.md` | Chạy lại trên máy Windows có Quadro P2000 |
| `PREMIUM_2_5D_UPGRADE_REPORT.md` | Đợt chiều sâu, tự học: lỗi, kiểm thử, video, việc cần duyệt |
| `FULL_2_5D_UPGRADE_REPORT.md`, `docs/PERFORMANCE_REPORT.md` | Kết quả đợt 2.5D: lỗi, kiểm thử, tốc độ, việc cần duyệt |
| `ENGINE_UPGRADE_REPORT.md`, `CARTOON_COMEDY_REPORT.md`, `TOKEN_OPTIMIZATION_REPORT.md` | Đợt nâng cấp 2026-12-24 |
| `ARCHITECTURE.md` | Engine và pipeline |
| `PRODUCTION_GUIDE.md` | Đạo cụ, chất lỏng, bảng màu, máy quay, chuyển cảnh, âm thanh, tự cải tiến, rollback |
| `FULL_AUDIT_REPORT.md` | Đợt nâng cấp 2026-12-25: lỗi, số đo trước/sau, việc còn lại |
| `RENDER_BENCHMARK.md` | Số đo encoder, worker |
| `SECURITY_REPORT.md` | Việc đã làm và **việc bạn cần làm** |
| `TEST_REPORT.md` | Đã kiểm thử gì, chưa gì |
| `OMP_CAPABILITY_AUDIT.md` | Kiểm toán OMP (trạng thái trước khi gỡ ninerouter) |

## Bản quyền

Nhân vật, bối cảnh, nhạc, giọng và phần lớn hiệu ứng được viết hoặc tổng hợp trong repo. Tiếng động và tiếng nền của `tap-01`, `tap-02` (280 file FLAC trong `src/assets/audio/recordings/`) là **bản thu thật** từ BigSoundBank.com, giấy phép CC0 1.0; nguồn từng file ở `src/assets/audio/licenses.json`, kiểm kê bằng `npm run sounds`. Xem `LICENSE_MANIFEST.md`.
