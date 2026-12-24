---
name: ntl-2d-production
description: Sản xuất tập hoặc cảnh hoạt hình 2D không lời bằng engine NTL-2D (ý tưởng, kịch bản, storyboard, shot list, cảnh, âm thanh, hài, render, QA, xuất video). Dùng khi làm hoặc sửa tập phim, cảnh, gag; không dùng cho việc sửa engine.
---

# Sản xuất phim hoạt hình không lời

`AGENTS.md` và `SERIES_BIBLE.md` là luật; skill này chỉ nói làm thế nào.

## Đọc gì (chỉ khi tới bước đó)

| Cần | Đọc |
|---|---|
| Kịch bản, storyboard, shot list, khung tập | `skill://ntl-2d-production/references/episode-plan.md` |
| Gag, nhịp hài, ví dụ cảnh | `skill://ntl-2d-production/references/comedy-timing.md` |
| Trước khi giao | `skill://ntl-2d-production/references/quality-checklist.md` |
| Tên act, tham số, tiếng tự sinh | `ANIMATION_LIBRARY.md` (grep theo ID hoặc nhóm) |
| Tên âm thanh | `AUDIO_LIBRARY.md` |
| Nhân vật | bảng trong `CHARACTER_BIBLE.md` |
| Đạo cụ, bối cảnh (chữ ký hàm) | khối `props`, `sets` của `ASSET_REGISTRY.json` |
| Lệnh | `PRODUCTION_WORKFLOW.md` |

Không đọc `src/engine/`, `src/story/`, `src/assets/characters/` để làm một tập. Chỉ mở khi catalog không đủ hoặc engine lỗi.

## Luồng

1. Ý tưởng → nhịp → người dùng duyệt nếu là tập mới.
2. `npm run new -- <id>`; điền `episodes/<id>/storyboard.js`; `npm run storyboard -- <id>`.
3. Dựng từng cảnh: `npm run scene -- <id> <tên>`. Chọn act và đạo cụ có sẵn trước khi viết pose mới.
4. `npm run sheet -- <id>` (và `--profile vertical`), `npm run motion -- <id>`.
5. `npm run render -- <id>`, `npm run qa -- <id>`.
6. Giao video cho người dùng xem và nghe. Không tự nhận là tự nhiên, hài hay nghe ổn.

## Bất biến

- Không lời; chuyện hiểu được khi tắt tiếng.
- Không sửa nhân vật, `CHARACTER_LOCK.json`; không vẽ lại nhân vật trong tập.
- Một hằng số thời gian cho hình và tiếng; tiếng từ act, bước, `fx` là tự sinh.
- Không `Math.random`, `Date`, state giữa frame.
- Chỉ thêm nhân vật khi chuyện cần. Một agent làm một cảnh.
- Không render lại cả tập đã duyệt, không commit, không push khi chưa được yêu cầu.
