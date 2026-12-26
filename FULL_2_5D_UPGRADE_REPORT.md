# Báo cáo nâng cấp 2.5D

Engine có chế độ 2.5D dùng được cho sản xuất. Ba tập đã chuyển, sáu video render xong và đạt QA tự động 30/30. **Chưa ai xem ở tốc độ thật hay nghe các bản này**; xem mục 19 trước khi phát hành.

## 1–3. Mã nguồn

- Commit gốc: `fe76c42`. Cả đợt là một commit, làm ở nhánh `feature/premium-2-5d-engine` rồi gộp vào `main`.
- 65 file cũ thay đổi (tính cả tài liệu và storyboard sinh lại). Xem: `git diff --stat fe76c42 main`.
- File mới chính: `src/engine/{projection,modes,shadows,transform,wind}.js`, `src/story/{depth,collide,physics}.js`, `src/assets/environments/weather.js`, `pipeline/produce.mjs`, `tests/depth*.test.mjs`, ba demo `episodes/demo-25d-*`, `episodes/motion-test-doc`.
- Không đổi: module nhân vật, `CHARACTER_LOCK.json`, `quality/baseline.json`, ngưỡng QA. Không thêm dependency.

## 4. Kiến trúc trước và sau

| | Trước | Sau |
|---|---|---|
| Vị trí | mỗi nơi tự tính ra điểm ảnh | một phép chiếu cho hình, kiểm tra và âm thanh |
| Nền | lớp trượt ngang | thêm tiến máy, sàn trượt theo chiều sâu |
| Bóng | theo `look`, trên mặt đất | bóng tiếp xúc, bóng đổ từ đường viền, rim light |
| Pan âm | chốt theo máy ngang | tính theo từng khổ |
| Chế độ | chỉ 2D | `2d` giữ nguyên, `2.5d` có ba mức |

Chi tiết: `docs/ENGINE_2_5D_ARCHITECTURE.md`.

## 5. Tính năng đã làm

- Chiều sâu: `depth`, `ground`, parallax khi tiến máy, xếp trước sau, làm mờ, khói xa.
- Ánh sáng theo `look`, bảy kiểu thời tiết, một luồng gió chung cho cây, vải và lông.
- Đạo cụ: `keep`, `fling`, vật lý xác định, va chạm, nguồn nước khi rót.
- Máy bám có trọng lượng (`rig`), chuyển cảnh `pass`, năm diễn xuất mới.
- Âm thanh theo khổ hình, sổ đối chiếu cue.
- Lệnh `produce`, `compare`, `depth`; `improve` có sáu trạng thái và tự trả lại khi không đạt.

## 6. Giữ lại

Rig xoay góc, khoá chân, vòng đời đạo cụ, `improve`/`approve`/`regress`, cache theo scene, bản thu CC0, toàn bộ bản 2D.

## 7–9. Lỗi

Mười tám nhóm cũ (`L01`–`L14`, `N01`–`N04`) vẫn còn phép canh trong `quality/known-issues.json`; bộ test và `check` không báo lại lỗi nào, riêng `L06` (storyboard khớp hình) phải xem bằng mắt.

Trong 14 mục của đợt này: 11 đã sửa, 1 giữ làm đối chứng (D12), 1 còn mở (D13), 1 bỏ qua do phần cứng (D14). D08–D11 do chính mã 2.5D mới gây ra, bị test, QA hoặc việc xem ảnh bắt được.

Các mức LOW/INFO còn lại, đều không chặn:

- tap-01 dọc: cùng một tiếng `thud` lặp trong 0,33 giây (s02, giây 18).
- tap-01, tap-02: vài mục INFO, trong đó có dáng Pipo đổi nhanh ở tap-02 (giây 23); tap-03: các mục INFO đã khai là chủ ý (bong bóng nổ, sách rơi chồng tiếng).
- demo phòng, khung dọc: hai cuốn sách chạm đất ngoài khung.
- comedy-after, acting-after khung dọc: mỗi demo một cú cắt gần như không đổi khung (MEDIUM, demo 2D cũ, không đổi để giữ đúng hình đã duyệt).

| ID | Tập | Cảnh | Shot | Frame | Thời điểm | Khổ | Nhân vật | Đạo cụ | Mức | Kỳ vọng | Thực tế | Nguyên nhân | Cách sửa | File | Bằng chứng trước | Bằng chứng sau | Phép canh | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| D01 | tap-03 | s04-dung-mo, s05-tach, s03-gau-bay |  | 1368, 1617, 761 | 45,60; 53,90; 25,37 | ngang, dọc | bruno |  | HIGH | chỉ đo chân khi đứng hoặc đi | 36,93 / 9,98 / 3,67 px mỗi frame | phép đo coi mọi thân đều đứng trên chân (lỗi của phép đo, không phải của hình) | `support` nói thân tựa vào đâu; chân chỉ đo khi planted hoặc walking | src/story/motion2.js, pipeline/motion-check.mjs, episodes/tap-03 | quality/baseline-25d/check-tap-03-full.json | npm run check -- tap-03: không còn foot-slide | depth-film: sleeping feet are not planted feet, and a real slide is still found | fixed |
| D02 | tap-03 | s01 sang s02, s04 sang s05 |  |  |  | ngang, dọc | bruno | bubble | HIGH | cùng chỗ khi thời gian chạy tiếp | 39,8 px và 69,8 px; Bruno tụt 58 px | nhịp thở không nối qua cảnh; `lift` cộng hai lần ở tư thế ngồi. Trước đây không ai đo vì bong bóng không phải props | props chung cho tập 3, nhịp thở nối cảnh, sửa tư thế ngồi | episodes/tap-03/common.js, scenes/*.js | phát hiện khi chuyển bong bóng sang props; baseline không đo được | npm run check -- tap-03: không còn seam-* | seam-position, seam-actor | fixed |
| D03 | tap-03 | s02, s04, s05 | 2, 2, 4; dọc 2, 2, 3, 4 | 450, 1182, 1770; dọc 1572, 1650 | 15,00; 39,40; 59,00; 52,40; 55,00 | ngang, dọc |  |  | MEDIUM | đổi cỡ hoặc vị trí rõ | cỡ đổi 2,6–7,7%, vị trí 0–5% | hai shot liền nhau có khung gần giống | dàn lại máy trong storyboard | episodes/tap-03/storyboard.js | quality/baseline-25d/check-tap-03-*.json | không còn jump-cut ở tap-03 | jump-cut | fixed |
| D04 | tap-03 | s02-chong-sach | 2 | 450 | 15,00 | dọc | mimi |  | HIGH | chủ thể ở trong khung | ra ngoài 3 frame; QA khung dọc FAIL ở baseline | khung dọc đổi trước khi Mimi vào | dàn lại khung dọc | episodes/tap-03/storyboard.js | quality/baseline-25d/qa-tap-03-vertical.txt | quality/final-25d/qa-tap-03-vertical.txt | framing | fixed |
| D05 | tap-03 | s05-tach |  | 1452, 1501 | 48,40; 50,03 | ngang, dọc | zipp, mimi |  | MEDIUM | trong giới hạn; chân yên | 3 frame vượt; 1,21 px mỗi frame | squash cộng dồn không chặn; đo chân khi đang ngồi | chặn squash ở motion 3; tư thế ngồi khai `support` | src/story/motion2.js, episodes/tap-03/scenes/s05-tach.js | quality/baseline-25d/check-tap-03-full.json | không còn joint-limit, foot-slide ở tap-03 | joint-limit, foot-slide | fixed |
| D06 | mọi tập |  |  |  |  | dọc |  |  | HIGH | pan theo máy quay của khổ đang xuất | tiếng ở x = 960 nghe bên phải dù trong khung dọc nằm bên trái | pan được chốt khi dựng cảnh, theo máy ngang | cảnh giữ `x`, `k`; pan tính lúc trộn | pipeline/audio.mjs, src/story/director.js, src/story/recorded.js | tests/depth-film (hai ca có toạ độ cụ thể) | như trên, đạt | depth-film: heard on the side its format shows it | fixed |
| D07 | mọi tập |  |  |  |  | ngang, dọc |  |  | HIGH | hoà từ ảnh cuối của cảnh trước, đúng cả chỉnh máy | chỉ dạng chuỗi được nhận ra | so sánh trực tiếp với chuỗi "dissolve" | đọc cả hai dạng; khoá cache gồm cảnh trước và chỉnh máy của nó | pipeline/episode.mjs, pipeline/render.mjs | tests/depth-film | đạt | depth-film: a dissolve gets the picture before it | fixed |
| D08 | tap-03 | s02-chong-sach, s03-gau-bay |  | 661–986 | 22,03–32,87 | ngang |  |  | HIGH | không lộ nền | 0,03–0,13% điểm ảnh, y 847–1015 | tường ở lớp 0,9 trượt lên khi máy ở cao, sàn thì không | kéo chân tường xuống dưới mép sàn ở cả ba phòng (chỉ 2.5D) | src/assets/environments/kit.js, sets.js | QA lần đầu: FAIL no gaps between layers | quality/final-25d/qa-tap-03-full.txt | no gaps between layers | fixed |
| D09 | tap-03 | art/thumbnail, art/shorts |  |  |  | ảnh bìa | bruno |  | HIGH | đứng trước ghế như bản 2D | ghế che gần hết thân | đồ đạc xếp theo `y`, mà người bay có `y` nhỏ | chỉ ai có `depth` mới đứng sau đồ đạc được | src/story/director.js | thấy khi xem ảnh bìa; phép kiểm tự động không bắt được | output/TAP-03-25D-THUMBNAIL.png | depth-film: somebody sitting or flying is in front of the furniture | fixed |
| D10 | mọi tập 2.5D |  |  |  |  | ngang, dọc |  |  | HIGH | frame là hàm thuần của t | mã băm khác nhau sau khi vẽ một phim khác | thu nhỏ bóng bằng lọc `medium` đọc cả canvas, mà cỡ canvas lớn dần | dùng lọc `low` | src/engine/shadows.js | tests/depth-film FAIL | đạt | depth-film: a frame is the same alone, in any order and after other films | fixed |
| D11 | mọi tập |  |  |  |  | ngang, dọc |  |  | HIGH | seam-position báo lỗi | không báo; do chính đợt nâng cấp này gây ra | `guide` được suy ra từ việc thiếu `draw` | `guide: true` phải khai rõ | src/story/director.js, src/story/props.js | tests/props FAIL | đạt | props: a prop must start a scene; depth-film: only a declared guide | fixed |
| D12 | motion-test, motion-test-old | clip | 2, 3 | 5,6 s; 9,0 s | 5,60; 9,00 | dọc | koko, pipo |  | HIGH | chủ thể ở trong khung | koko 204 frame (bản cũ 102), pipo 5 (bản cũ 3) | demo chỉ dàn cho khung ngang | giữ nguyên hai bản làm đối chứng; bản chạy đúng khổ dọc là motion-test-doc | episodes/motion-test-doc | quality/baseline-25d/check-motion-test-vertical.json | check motion-test-doc: không còn framing, face-cut | framing | accepted |
| D13 | motion-test | clip | 1 | 17 frame | 0,00 | ngang, dọc | pipo |  | MEDIUM | trong giới hạn squash | 17 frame vượt | diễn của demo gốc | không sửa để giữ đối chứng; motion-test-doc dùng cùng diễn nên cũng còn |  | quality/baseline-25d/check-motion-test-full.json | như trước | joint-limit | open |
| D14 |  |  |  |  |  |  |  |  | LOW | API nvenc 13.1 | driver có 13.0 | driver NVIDIA cũ hơn bản FFmpeg cần | cập nhật driver; hiện dùng h264_qsv |  | quality/baseline-25d/doctor.txt | SKIPPED | test nvenc (skipped) | skipped |

## 10–11. Kiểm thử và hồi quy

Chạy sau lần sửa mã cuối; kết quả gốc ở `quality/final-25d/`.

| Kiểm | Kết quả |
|---|---|
| `npm run validate` | đạt |
| `npm test` | 158 test: 157 đạt, 0 lỗi, 1 bỏ qua (NVENC) |
| `npm run regress` (2D) | 13 tập có baseline: 0 frame khác |
| `npm run regress -- --mode 2.5d` | 18 tập: 0 frame khác khi vẽ lại; baseline mới tạo trong đợt này |
| QA ba tập, hai khổ | 30/30 mỗi video |
| QA ba demo, hai khổ | 29/29 mỗi video |

`tap-03` không có trong baseline 2D, nên regress 2D không nói gì về tập này. Tap-03 cũng đã đổi diễn và khung hình ở cả hai chế độ (D02–D05).

## 12. Tốc độ

Vẽ một frame ở `balanced` chậm hơn 2D 1,8–2,5 lần. Cả tập render chậm hơn khoảng 1,3 lần, dưới 2 phút mỗi video. Số đo và giới hạn: `docs/PERFORMANCE_REPORT.md`.

## 13. So sánh hình ảnh

- 2D cạnh 2.5D: `output/DEMO-25D-{VUON,BEP,PHONG}-2D-25D-FULL.mp4` và `.png`.
- Màu A/B: `quality/color-ab/`. A là màu hiện có, B là tường kem. Đã **giữ A**: Koko cách tường ΔE 22,5 (B: 11,8); trong bếp, A tách nền rõ hơn B với Bruno, Koko, Mimi, Tuto, Pipo; B chỉ hơn ở Bibi. Riêng Bruno trước nhà thì B rõ hơn (37,0 so với 27,0).
- Tôi đã xem ảnh tổng hợp của sáu video, ảnh bìa và 18 frame liên tiếp quanh ba chỗ tiếp xúc.

## 14. So sánh âm thanh

| Video | LUFS trước | LUFS sau | Đỉnh thật trước (dBTP) | Đỉnh thật sau (dBTP) |
|---|---|---|---|---|
| tap-01 ngang | -16,3 | -16,3 | -2,8 | -2,8 |
| tap-01 dọc | -16,3 | -16,3 | -2,7 | -2,8 |
| tap-02 ngang | -16,1 | -16,5 | -2,8 | -2,8 |
| tap-02 dọc | -16,1 | -16,1 | -2,8 | -2,5 |
| tap-03 ngang | -16,5 | -16,4 | -2,7 | -2,9 |
| tap-03 dọc | -16,4 | -16,5 | -2,7 | -2,6 |

Khác biệt chính là hướng tiếng theo khổ hình. Đây là số đo; **chưa ai nghe**.

## 15. Video

| Tập | Ngang | Dọc |
|---|---|---|
| 1 | `output/TAP-01-25D-FULL.mp4` | `output/TAP-01-25D-VERTICAL.mp4` |
| 2 | `output/TAP-02-25D-FULL.mp4` | `output/TAP-02-25D-VERTICAL.mp4` |
| 3 | `output/TAP-03-25D-FULL.mp4` | `output/TAP-03-25D-VERTICAL.mp4` |

Bản 2D trước nâng cấp của ba tập: `output/backup/truoc-25d/`.

Ảnh bìa: `output/TAP-0x-25D-THUMBNAIL.png`, `-SHORTS.png`. `output/` không vào Git.

## 16–18. Hướng dẫn

- Chạy: `README.md`. Tạo tập mới: `docs/PRODUCTION_2_5D.md`. Quay lại: `docs/ROLLBACK_GUIDE.md`.

## 19. Cần người dùng duyệt

1. Xem sáu video ở tốc độ thật: nhịp hài, chuyển động, chiều sâu có dễ chịu không.
2. Nghe bản phối: cân bằng nhạc và tiếng, hướng tiếng khi đeo tai nghe.
3. Xem bản dọc trên điện thoại thật.
4. Chọn màu A hay B.
5. Tap-03: khung hình đã dàn lại ở vài shot để hết lỗi cắt cảnh.

## 20. Sản xuất hàng loạt

Đã thử một tập tạm: `npm run new` rồi `npm run produce` chạy không sửa gì, đạt 27/27 cả hai khổ và ra `COMPLETE`. Lần thử đầu dừng `FAILED` vì cảnh mẫu để đồ vật ra khỏi khung dọc; cảnh mẫu đã sửa. Đó là cảnh mẫu 6 giây, chưa phải một tập 3 phút.

Phần dựng, kiểm và xuất bản chạy tự động được. Kịch bản, storyboard và cú hài vẫn cần viết cho từng tập và cần người duyệt.

## Chưa kiểm chứng

Xem liên tục, nghe âm thanh, điện thoại thật, Linux, macOS, NVENC, máy 4 GB VRAM.
