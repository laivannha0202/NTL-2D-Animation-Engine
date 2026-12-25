# Changelog

## 2026-12-25: nâng cấp engine (nhánh `nang-cap-engine`)

### Thêm
- Đạo cụ có vòng đời (`props`): với tay, nắm, nhấc, mang, xoay, trao, đặt, rơi, nảy; tay bám điểm nắm, thân tự khom.
- Nước có mặt phẳng ngang, dòng chảy có đầu và đuôi, mức chỉ đổi khi rót hoặc uống.
- Bảng màu và ánh sáng theo tên (`look`), bóng đổ theo hướng nắng, tia nắng, hàng cây xa.
- Chuyển cảnh `leaves`, `whip`, `dissolve`; thời lượng, hướng, màu tuỳ chọn. Cỡ cảnh và chuyển động máy gọi theo tên; làm mờ nền.
- Khung dọc chọn được độ cao giữa khung (`v.y`).
- Nhạc theo cảm xúc, hai mood mới `warm`, `oops`; tiếng dẫn trước cảnh (`lead`).
- Sáu diễn xuất mới; nhịp mặt, tay và độ nảy riêng cho từng nhân vật ở `motion: 3`.
- Lệnh `check`, `improve`, `approve`, `regress`, `sounds`.
- Cảnh kết: 6 cú hài, 17 thẻ, cú hài riêng cho một tập.

### Sửa
- Tập 1: chổi được nhặt và dựng lại; xô được xoay, úp, lật và đặt; vị trí khớp qua mọi ranh giới cảnh.
- Tập 2: cốc được nhấc, trao, cụng đúng điểm, uống, đặt; nĩa, nắp, bình không còn nhảy chỗ. Tập dài hơn 2,2 giây.
- Tắt nhạc không còn làm mất tiếng động và tiếng nền; bảng cue có đủ mọi tiếng.
- Đỉnh âm đo và giới hạn trên chính file AAC.
- Render dừng ngay khi cảnh lỗi, không để sót FFmpeg hay Chrome; cache hỏng không được dùng lại.
- Tay không giật khi bắt đầu bước; khung cuối ở 60 FPS được phủ kín.
- `motion-test-old` nạp lại được.

### Đổi
- File thu của `tap-01`, `tap-02` chuyển sang `src/assets/audio/recordings/`.
- `episodes/*/scenes/end.js` nhận thêm `guest`, `variant`; quy tắc chống lặp tính theo khoảng cách giữa các tập.
