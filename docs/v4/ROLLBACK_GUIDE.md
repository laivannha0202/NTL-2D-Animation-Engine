# Quay lại và khôi phục

| Tình huống | Cách làm |
|---|---|
| Tác vụ bị ngắt | `npm run thegioi:resume`. Bước đã xong được đối chiếu mã băm rồi dùng lại; file hỏng thì làm lại |
| Bản mới không đạt | Không cần làm gì: file mới chỉ vào `output/` của tác vụ khi mọi khổ đã đạt kiểm định |
| Tập hoạt hình dựng dở | Lần chạy sau tự trả lại bản tốt cuối (`cache/stable/`). Video đã xóa có chủ ý không quay lại |
| Hệ học học sai | `npm run learn:rollback`, hoặc `npm run learn -- --off` |
| Bỏ toàn bộ V4 | Lưu thay đổi của bạn trước, rồi `git revert <mã commit V4>` trên `main`. Bản trước V4 là `909c4c7` |
| Khóa bị báo đang dùng dù không có gì chạy | Chạy lại lệnh: khóa của tiến trình đã chết được tự gỡ; ở máy khác thì sau 10 phút im lặng |

Video cũ đã xóa **không khôi phục được**; dựng lại từ mã nguồn khi mở khóa.
