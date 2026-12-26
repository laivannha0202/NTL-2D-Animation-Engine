# Quay lại bản trước

## Đợt 2026-12-26 (một commit trên `main`, ngay sau `f582b00`)

| Muốn | Làm |
|---|---|
| Lấy lại sáu video cũ | `cp output/backup/f582b00/TAP-* output/` |
| Bỏ điều hệ thống đã học | `npm run learn:rollback` (một bước), hoặc xoá `quality/learning/` |
| Tắt học | `npm run learn -- --off` |
| Trả một tập về kịch bản cảnh cũ | `git checkout f582b00 -- episodes/tap-01` |
| Bỏ cả đợt, giữ nguyên lịch sử | `git revert <commit>`. Tìm commit: `git log --oneline f582b00..main` |

`git checkout` ở trên ghi đè sửa đổi chưa commit của tập đó, nên commit trước. Video cũ chỉ có trên máy đã dựng: `output/` không nằm trong git.

Lần `improve` hoặc `produce` bị ngắt tự trả bản tốt ở lần chạy sau; `npm run learn:rollback` làm ngay.

# Quay lại 2D

| Muốn | Làm |
|---|---|
| Xuất một lần bằng 2D | `npm run render -- tap-01 --mode 2d` |
| Trả một tập về 2D | xoá dòng `render` trong `episodes/<id>/episode.json` |
| Tắt riêng một hiệu ứng | thêm vào `render`, ví dụ `"rim": 0`, `"focus": 0`, `"shadows": false`. Tên: bảng trong `STAGE_LIBRARY.md` |
| Bỏ chỉnh tự động của một tập | xoá `episodes/<id>/tuning.json` |
| Bỏ cả đợt nâng cấp | xem dưới |

Bản 2D và 2.5D có tên file và khoá cache khác nhau, nên không ghi đè nhau.

## Bỏ cả đợt nâng cấp

Bản ngay trước nâng cấp là commit `fe76c42`; cả đợt nằm trong một commit trên `main`. Xem lại bản cũ: `git switch --detach fe76c42`. Gỡ hẳn: `git revert <commit nâng cấp>`, cách này giữ nguyên lịch sử. Tìm commit: `git log --oneline fe76c42..main`.

## Kiểm tra sau khi quay lại

```bash
npm run regress   # mọi tập có baseline: 0 frames differ
npm test
```

`tap-03` chưa có trong `quality/baseline.json`, nên `regress` chỉ in `new` cho tập này, không so sánh.
