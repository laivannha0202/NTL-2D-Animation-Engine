# Changelog

## 2026-12-26: chiều sâu, âm thanh theo khung, học từ lần sửa (nhánh `nang-cap-premium-3`)

### Thêm
- Ba tập: nhân vật vào từ xa, vòng quanh đồ vật; tiếng đi theo người và vật ở cả hai khổ.
- `sfx` có `on`; đạo cụ có `group`, `mute`; bản thu có `skip`.
- `check` và QA đối chiếu từng va chạm với tiếng của nó.
- Lệnh `produce:all`, `improve:all`, `quality:report`, `learn`, `learn:evaluate`, `learn:status`, `learn:rollback`, `feedback`; `improve --dry`, `--suggest`; script `scripts/produce-all.ps1`.

### Đổi
- Chuyển cảnh `leaves` ở 2.5D: lá lớn hơn, nhoè theo gió, trôi qua lần cắt.
- `improve` chỉ giữ bản sửa khi cả hai khổ cùng đạt; bị ngắt thì lần sau tự trả bản tốt.
- Tiếp đất êm hơn; bóng mềm dần khi nhân vật rời đất.

### Sửa
- Preview tập 1 không còn trượt QA ở cảnh lá.
- Nhiều lệnh chạy cùng lúc không còn xoá file tạm của nhau; WAV hai khổ không còn ghi đè.
- Bảng storyboard cuối đúng chế độ hình của tập.

## 2026-12-26: chế độ 2.5D (nhánh `feature/premium-2-5d-engine`)

### Thêm
- Chế độ `2.5d` với ba mức `preview`, `balanced`, `high`; tập mới dùng sẵn, tập cũ bật trong `episode.json`. Bản 2D không đổi.
- Nhân vật và đạo cụ đi vào chiều sâu (`depth`, `ground`), bóng đổ, bóng tiếp xúc, rim light, khói xa, làm mờ, gió và thời tiết.
- Đạo cụ: `keep`, `fling`, va chạm `solid`, `capacity`, `guide`. Máy bám có trọng lượng (`rig`). Chuyển cảnh `pass`. Diễn xuất `A.sneak A.crouch A.toss A.catch A.slip`.
- Lệnh `produce` (làm trọn một tập), `compare` (2D cạnh 2.5D), `depth` (đo tốc độ). Thư viện `STAGE_LIBRARY.md`.
- Ba demo `demo-25d-vuon`, `demo-25d-bep`, `demo-25d-phong`; `motion-test-doc` cho khổ dọc.

### Sửa
- Tiếng trong bản dọc nghe đúng phía của khung dọc.
- `dissolve` viết dạng object nhận đúng ảnh cảnh trước.
- Tập 3: bong bóng và Bruno không nhảy chỗ qua cú cắt; các cú cắt đổi khung rõ hơn; Mimi không rời khung dọc.
- Phép đo chân trượt không còn báo nhầm người đang ngủ, ngồi hay rơi.
- Cảnh mẫu của `npm run new` đạt QA cả hai khổ.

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
