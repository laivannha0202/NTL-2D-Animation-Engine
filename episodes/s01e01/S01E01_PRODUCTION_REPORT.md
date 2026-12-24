# S01E01 – Báo cáo sản xuất

## Sản phẩm

- Video ngang, dọc: `output/S01E01-THE-RUNAWAY-CAKE-{FULL,VERTICAL}.mp4`.
- `output/S01E01-THE-RUNAWAY-CAKE-THUMBNAIL.png` (1280×720), `-POSTER.png` (1080×1620): `npm run art -- s01e01`.
- Storyboard, shot list bản dựng: `S01E01_FINAL_STORYBOARD.md`, `S01E01_FINAL_SHOT_LIST.json` (`S01E01_STORYBOARD.md`, `_SHOT_LIST.json` là bản kế hoạch).
- QA: `S01E01_QA_REPORT.md`, `output/*.qa.json`.

## Benchmark render (i9-8950HK, 64 GB, Quick Sync, 3 worker)

| Việc (60 fps, 14.400 frame) | Thời gian |
|---|---|
| Bản ngang, render cả 11 cảnh (hai lần đo) | 543 s, 558 s |
| Bản dọc, render cả 11 cảnh (hai lần đo) | 514 s, 490 s |

Khoảng 26–29 fps cho cả phim. Chọn worker và encoder: `RENDER_BENCHMARK.md`.

## Tài nguyên đã dùng

- Node, Chrome, FFmpeg 9.1, Intel Quick Sync. Không thêm dependency, không dịch vụ trả phí, không NVENC.
- Toàn bộ hình và âm sinh từ mã trong repo; không ảnh AI, không file âm thanh ngoài. Phông Segoe UI của Windows (xem `LICENSE_MANIFEST.md` trước khi phát hành).
- AI chỉ viết mã và tài liệu; render, âm thanh, QA không gọi AI. Token không đo.
- Đĩa: `cache/` 475 MB, `output/` 436 MB (gồm cả bản preview cũ).

## Tái sử dụng cho tập sau

Rig 7 nhân vật, lớp đạo diễn (`src/story/`), thư viện diễn xuất, 5 bối cảnh, đạo cụ, giọng/nhạc tổng hợp, QA khung hình, công cụ storyboard và art.
