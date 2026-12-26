---
name: ntl-2d-production
description: Sản xuất phim, tập, cảnh hoạt hình 2D bằng engine NTL-2D theo NTL-2D Universal Production Standard (ý tưởng, kịch bản, storyboard, shot list, diễn xuất, âm thanh, render, QA, nghiệm thu). Dùng khi làm hoặc sửa phim, series, tập, cảnh, gag; không dùng cho việc sửa engine.
---

# NTL-2D Universal Production Standard

Bản nháp: chưa phim nào được người dùng nghiệm thu theo chuẩn này. Đây là tiêu chí nội bộ, không phải chứng nhận.
`AGENTS.md` và Series Bible của dự án là luật; skill này là chuẩn chung và cách làm.

## Tầng quy tắc

Chuẩn chung (skill này) → hồ sơ thể loại → Series Bible → Character Bible → storyboard của tập → hồ sơ xuất bản (`config/render.json`, `episodes/<id>/episode.json`). Lời thoại, nhạc, hài, phong cách, fps, tỷ lệ khung là lựa chọn của dự án; đừng đưa tên nhân vật, cốt truyện hay số shot vào chuẩn chung. Tầng dưới được cụ thể hoá, không được bỏ an toàn, bản quyền hay cổng duyệt.

| Thể loại | Trọng tâm |
|---|---|
| Hài | quy tắc ba, leo thang, đảo ngược, double take, khoảng lặng; `skill://ntl-2d-production/references/comedy-timing.md` |
| Phiêu lưu | khám phá, không gian rõ, giữ hướng màn hình, đà, hồi hộp |
| Cảm xúc | diễn tiết chế, khoảng giữ có nghĩa, máy ít động |
| Giáo dục | thông tin đúng, phân cấp thị giác, nhịp đủ để hiểu |
| Thiếu nhi, gia đình | hành động rõ, hài an toàn, cảm xúc dễ đọc |

## Chuẩn chung

- **Chuyện:** có động cơ, mục tiêu, xung đột, leo thang, bước ngoặt, cao trào, kết có dư âm (cấu trúc co theo thể loại). Mỗi shot có mục đích, mỗi hành động có nguyên nhân và hậu quả.
- **Diễn:** thấy → nghĩ → quyết → lấy đà → làm → phản ứng → hồi phục. Mắt đi trước đầu, đầu trước thân. Đứng yên có chủ ý được phép.
- **Hoạt:** 12 nguyên lý dùng khi phục vụ cảnh; key pose, timing, spacing trước hiệu ứng. Không dùng hiệu ứng hay compositing để che lỗi rig.
- **Máy quay, dựng:** mỗi cắt và mỗi chuyển động máy có lý do; giữ hướng màn hình và eyeline; khung dọc được dàn lại, không crop.
- **Hình:** nhân vật nổi trên nền, giữ màu nhận diện; đạo cụ không đổi chỗ vô lý giữa các shot; lập color script (một màu chủ và hướng sáng cho mỗi cảnh) trong storyboard.
- **Âm thanh:** lên kế hoạch từ storyboard (giọng, foley, SFX, môi trường, nhạc nếu có). Cue lấy từ sự kiện chuyển động; lệch hành động tối đa khoảng 1 frame trừ khi cố ý. Một âm chính tại mỗi khoảnh khắc; chừa khoảng lặng.
- **Xuất bản:** 48 kHz stereo, AAC, H.264, Rec.709. Loudness đo theo ITU-R BS.1770: video online −16 đến −14 LUFS, đỉnh thật ≤ −1 dBTP; phát sóng theo yêu cầu đài (EBU R128: −23 LUFS, −1 dBTP).
- **Bản quyền, bảo mật:** asset tự tạo hoặc có giấy phép ghi rõ; không nhái giọng người thật hay nhân vật có chủ; không đưa khoá, token vào repo.

## Cổng duyệt

1. Brief và ý tưởng. 2. Storyboard. 3. Animatic (timing, âm tạm). 4. Người xem và nghe bản render ở tốc độ thật.
Engine không tự chặn: dừng lại chờ người dùng ở mỗi cổng, trừ khi dự án cấu hình khác. Tài nguyên đã duyệt được dùng lại, không làm lại.

## Đọc gì (chỉ khi tới bước đó)

| Cần | Đọc |
|---|---|
| Kịch bản, storyboard, shot list, khung tập | `skill://ntl-2d-production/references/episode-plan.md` |
| Gag, nhịp hài, ví dụ cảnh | `skill://ntl-2d-production/references/comedy-timing.md` |
| Chiều sâu, ánh sáng, máy quay 2.5D | `docs/PRODUCTION_2_5D.md`, `STAGE_LIBRARY.md` |
| Trước khi giao | `skill://ntl-2d-production/references/quality-checklist.md` |
| Tên act, tham số, tiếng tự sinh | `ANIMATION_LIBRARY.md` (grep theo ID hoặc nhóm) |
| Tên âm thanh | `AUDIO_LIBRARY.md` |
| Nhân vật | bảng trong `CHARACTER_BIBLE.md` |
| Đạo cụ, bối cảnh (chữ ký hàm) | khối `props`, `sets` của `ASSET_REGISTRY.json` |
| Đạo cụ, nước, `look`, máy quay, chuyển cảnh, nhạc theo cảm xúc | `PRODUCTION_GUIDE.md` |
| Lệnh | `PRODUCTION_WORKFLOW.md` |

Không đọc `src/engine/`, `src/story/`, `src/assets/characters/` để làm một tập. Chỉ mở khi catalog không đủ hoặc engine lỗi.
Không đọc `cache/`, `output/`, `renders/` (trừ ảnh sheet cần xem), tài liệu `*_REPORT.md`, hay scene của tập khác ngoài `templates/scene.js`.
Chỉ khi cần ví dụ diễn xuất đầy đủ: `episodes/acting-after/common.js`.

## Engine cho cảnh mới

`motion: 3` trong `scene()` (template đã bật): chân trụ đứng yên, gối gập, bước chỉnh khi dừng, mắt → đầu → thân, tự lấy đà và phanh. Đừng thêm `run`, `lean` hay `sfx` bước chân để giả những thứ này. Cảnh đã duyệt không bật, giữ nguyên hình.

## Cảnh kết của kênh (bắt buộc cho tập mới)

`npm run new` tự tạo `episodes/<id>/scenes/end.js` (ngang, 5 giây), `episodes/<id>/scenes/end-vertical.js` (Shorts, 3 giây) và `"endcard": true` trong `episodes/<id>/episode.json`; render, qa, sheet, motion tự chọn bản theo khung. Đừng thêm hai cảnh này vào `scenes`.

- Đổi cú hài, khách mời hoặc thời lượng ở `card` trong `episodes/<id>/scenes/end.js`; danh sách cú hài: `GAGS` trong `src/story/endcard.js`.
- **Không lặp cú hài**: chữ ký của cảnh kết là `gag/guest/variant`; cùng chữ ký chỉ được trở lại sau 12 tập, cùng `gag` sau 2 tập. `npm run new` tự phát thẻ hợp lệ, `npm run qa` và `npm test` báo khi trùng. Cú hài riêng của tập: `gag: { id, play }`.
- Bản dọc dàn riêng; chừa trống 20% dưới và 15% phải. Không vẽ nút hay logo YouTube, không nhắc bình luận hay chuông.

## Luồng

1. Brief → ý tưởng → nhịp → **duyệt** nếu là tập mới.
2. `npm run new -- <id>`; điền `episodes/<id>/storyboard.js`; `npm run storyboard -- <id>` → **duyệt** storyboard và animatic.
3. Dựng từng cảnh: `npm run scene -- <id> <tên>`. Chọn act và đạo cụ có sẵn trước khi viết pose mới.
4. `npm run check -- <id>` và `--profile vertical` (hết `CRITICAL`, `HIGH`), rồi `npm run sheet -- <id>` (và `--profile vertical`), `npm run motion -- <id>` (cột `foot slide` phải bằng 0 với `motion: 3`).
5. `npm run render -- <id>`, `npm run qa -- <id>`; hoặc cả vòng: `npm run improve -- <id> --final`. Tập đã duyệt: `npm run approve -- <id>`.
6. Giao video cho người dùng xem và nghe. Không tự nhận là tự nhiên, hài hay nghe ổn.

## Bất biến

- Tiếng không tự sinh thì ghi `on: "<ai hoặc vật nào>"`, không ghi `pan`; va chạm nào cũng có `sound`, `group` hoặc `mute`.
- Theo Series Bible về lời thoại, nhạc, an toàn. Phim không lời phải hiểu được khi tắt tiếng.
- Không sửa nhân vật, `CHARACTER_LOCK.json`; không vẽ lại nhân vật trong tập.
- Một hằng số thời gian cho hình và tiếng; tiếng từ act, bước, `fx` là tự sinh.
- Không `Math.random`, `Date`, state giữa frame.
- Chỉ thêm nhân vật khi chuyện cần. Một agent làm một cảnh.
- Không render lại cả tập đã duyệt, không commit, không push khi chưa được yêu cầu.

## Hiệu năng và token

- Render, âm thanh, encode, QA, test là việc của máy: không gọi AI cho frame hay việc code làm chính xác được.
- Sửa cảnh nào dựng cảnh đó (`npm run scene`, `sheet`); `render` tự dùng cache theo cảnh. Không `clean` hay dựng lại cả tập khi không cần.
- Các worker chia frame trong từng cảnh, nên cảnh dài cũng chạy song song; độ dài cảnh chỉ theo nhịp kể. Cache vẫn theo cảnh.
- Chỉ đổi stem (`stems`, `music` trong `episodes/<id>/episode.json`) thì không dựng lại hình; sửa file cảnh thì cảnh đó dựng lại.
- Số worker lấy từ `npm run bench -- <id>` (ghi `cache/bench.json`); đo lại khi đổi engine, driver hoặc máy. Encoder: Quick Sync, dự phòng libx264. Không đổi driver.
- Đọc đúng phần cần: tra catalog bằng grep, không nạp lại file chưa đổi, xem một contact sheet thay vì video.
- Việc tra cứu, sửa dữ liệu lặp lại giao model rẻ; ý tưởng, đạo diễn, lỗi khó dùng model mạnh. Một việc một agent.
- Chỉ nêu số tiết kiệm đã đo; token trước/sau chưa đo.

## Giới hạn engine (tính vào storyboard)

- Âm thanh: nhạc và tiếng nền chỉ có khi khai báo (`music`, `ambience`); mặt đất bằng `surface`; chi tiết ở `AUDIO_LIBRARY.md`.
- Giọng là tổng hợp (mỗi lần phát đổi nhẹ cao độ); muốn tự nhiên hơn cần file tự thu hoặc có giấy phép. Chưa có EQ, compressor; nhạc tổng hợp là mono.
- Đạo cụ cầm, trao, đặt, rơi: **bắt buộc** khai trong `props` của `scene()` (không vẽ tay trong `over`), để tay bám đúng và `npm run check` kiểm được. Nhặt vật ở quá tầm tay thì check báo `grip`: đưa nhân vật lại gần.
- Không có va chạm vật lý giữa hai vật thể, vải và dây mô phỏng, mưa, on-twos. Bóng đổ theo hướng sáng và bảng màu: `look`.
- `motion: 3` không khoá chân cho ZIPP và PIPO đang bay.
