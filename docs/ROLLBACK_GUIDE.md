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
