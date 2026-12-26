# Tiến độ nâng cấp

## Đợt cao cấp 2.5D (gốc `f582b00`, đã gộp vào `main`)

| Phần | Trạng thái |
|---|---|
| Ba tập, hai khổ và preview | COMPLETE: QA 31/31 |
| Va chạm, tiếng theo khổ, chuyển cảnh lá | COMPLETE |
| Học từ lần sửa | Đã triển khai; chưa đủ tốt để quyết định, đang `observe` |
| NVENC | SKIPPED: driver cũ |
| Xem ở tốc độ thật, nghe, điện thoại | NEEDS_REVIEW |
| `s01e01-fix` | NEEDS_REVIEW: bản ứng viên, còn lỗi dàn dựng |
| Linux, macOS | NOT_VERIFIED |

Kết quả: `PREMIUM_2_5D_UPGRADE_REPORT.md`.

## Đợt 2.5D (nhánh `feature/premium-2-5d-engine`, gốc `fe76c42`, đã gộp vào `main`)

| Phần | Trạng thái |
|---|---|
| Baseline, nghiên cứu | ĐẠT |
| Engine: chiều sâu, bóng, máy quay, đạo cụ, âm thanh theo khổ | ĐẠT |
| Ba tập, ba demo ở 2.5D | ĐẠT QA tự động cả hai khổ |
| Test, hồi quy 2D | ĐẠT; NVENC SKIPPED |
| Xem ở tốc độ thật, nghe, điện thoại thật | CẦN NGƯỜI DÙNG DUYỆT |
| Màu tường A/B | CẦN NGƯỜI DÙNG DUYỆT |
| Linux, macOS, máy 4 GB VRAM | CHƯA THỂ KIỂM CHỨNG |

Kết quả: `FULL_2_5D_UPGRADE_REPORT.md`. Khi tiếp tục: chạy `npm run regress` và `npm test` trước khi sửa.

## Đợt trước

Nhánh `nang-cap-engine`, gốc `d144588`. Kết quả và việc còn lại: `FULL_AUDIT_REPORT.md`.

| Phase | Trạng thái |
|---|---|
| 00 Kiểm toán, baseline | ĐẠT |
| 01 Engine, render, cache, phục hồi | ĐẠT trên Windows; Linux CHƯA THỂ KIỂM CHỨNG |
| 02 Đạo cụ, tay, nước | ĐẠT |
| 03 Chuyển động, diễn xuất | ĐÃ KIỂM THỬ; cảm giác hài CẦN NGƯỜI DÙNG DUYỆT |
| 04 Máy quay, chuyển cảnh, khung dọc | ĐẠT |
| 05 Âm thanh | ĐÃ KIỂM THỬ bằng số đo; phần nghe CẦN NGƯỜI DÙNG DUYỆT |
| 06 Màu, ánh sáng | ĐÃ TRIỂN KHAI; CẦN NGƯỜI DÙNG DUYỆT |
| 07 Tự kiểm, tự sửa, rollback | ĐẠT |
| 08 Thư viện, tập mới | ĐẠT |
| 09 Render bốn bản | ĐẠT QA 25/25; xem và nghe CẦN NGƯỜI DÙNG DUYỆT |
| 10 Hồi quy, tài liệu | ĐẠT |

Khi tiếp tục: đọc file này, chạy `npm run regress` và `npm test` trước khi sửa. `episodes/tap-03/` là việc đang làm của người dùng, chưa commit.
