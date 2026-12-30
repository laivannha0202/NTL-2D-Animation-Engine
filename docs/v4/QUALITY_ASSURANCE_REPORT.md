# Kiểm định

- Một phim chỉ vào `output/` khi **mọi khổ đã hứa** đều đạt, và báo cáo khớp mã băm của đúng file phim đó.
- Mỗi khổ qua ít nhất 25 phép kiểm trên phim đã giải mã: số frame, màu, khung đứng, nháy, nhảy hình, hở lớp, loudness, mất tiếng, lời đúng thời điểm.
- Trước khi dựng còn kiểm: số trên hình khớp dữ kiện, chữ trên hình không cụt nghĩa, phụ đề, vùng an toàn, tương phản.
- `npm run v4:verify` chạy nhóm T01–T24. Bài bị bỏ qua hoặc `todo` không bao giờ tính là đạt.

Kết quả lần chạy cuối: `FINAL_ACCEPTANCE_REPORT.md`; dữ liệu: `quality/v4/verify.json`, `quality/v4/e2e.json`.

Máy không chấm được: giọng có tự nhiên không, nhạc có hợp không, hình có đẹp không.
