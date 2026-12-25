# Báo cáo kiểm thử

## 2026-12-25: `motion: 3`

- `npm test`: xem dòng cuối mục này. Test mới `tests/locomotion.test.mjs` (12): chân trụ không trượt ở 100/300/600/900/1200 px/s, ngang, chéo, quay lại (6 nhân vật có chân); không chui đất (ngang, quay lại), chân không dài quá 1,03×; pha bay và sải chân; tiếng bước đúng frame chạm đất; bước chỉnh sau dừng/xoay; nhảy; không phụ thuộc thứ tự frame; trạng thái chân; xương gối; thứ tự mắt → đầu → thân; trần lông mày; demo (chân, xương, giới hạn, khung ngang và dọc); hài cùng chân khoá.
- QA có thêm mục "no dead air" cho mix `natural`.
- Demo `acting-before`, `acting-after` (1920×1080, 30 fps, 36 s): QA 17/17 mỗi bản; `acting-after` bản dọc 17/17.
- Phim đã duyệt: so 6 frame mỗi cảnh, `sfx` và mix âm thanh của `s01e01`, `ep001-qua-tao`, `comedy-before`, `motion-test` với commit `6f56cd1`: giống nhau (một frame `s04` lệch khi dùng chung tab render giữa hai bản, giống hệt khi mỗi bản một trình duyệt).
- **Chưa ai xem chạy liền ở 1x hoặc nghe.** Chỉ xem khung tĩnh và chuỗi frame.
- `npm test` sau cùng: 62/62.

## 2026-12-24: nâng cấp hài, catalog, skill, template

- `npm test`: **50/50** (trước nâng cấp: 39/39). Gồm `npm run validate` (thiết kế nhân vật không đổi).
- Mới (`tests/comedy.test.mjs`): thể tích và giới hạn squash/stretch của 7 nhân vật, hồi phục, giọng phản ứng, thời lượng smear và bụi, impact hold không nhảy hình, giới hạn eye pop, lỗi giật tay khi dừng chạy (đã thử: fail trên mã cũ), số lượng và thời điểm tiếng của demo, khung hình ngang và dọc, ánh mắt, catalog khớp mã, skill, template.
- Demo `comedy-before`, `comedy-after` (1920×1080, 60 fps, 24 s): QA 16/16 mỗi bản. Chưa render hay QA bản dọc của demo (chỉ kiểm khung bằng hình học).
- S01E01: hash 6 frame mỗi cảnh và hash mix âm thanh so trước/sau: chỉ `s02-invention` và âm thanh đổi, do sửa lỗi nhịp chân trong `motion2.js`. Video đã xuất không bị render lại.
- `npm run motion -- s01e01` còn nêu nhiều khung cần người xem; xem `ENGINE_UPGRADE_REPORT.md`.
- Chưa ai xem hoặc nghe video demo.

## 2026-12-23: engine và phim mẫu

## `npm test`: 21/21 đạt

- **Đơn vị:** keyframe, IK (ngoài tầm, trùng gốc), squash, footfall khớp tiếng bước, vị trí cue theo sample, mọi SFX hữu hạn và nghe được, mix 5 phút đúng độ dài, từ chối tập không hợp lệ, đo lệch audio.
- **Tích hợp:** preview qua QA; cache (không đổi → 0 cảnh, sửa một cảnh → 1); sửa `ti.js` chỉ làm mới s03, s04; render lỗi giữa chừng không để lại file dở; QSV lỗi → libx264; frame xác định khi render khác thứ tự; bản dọc qua QA.
- **QA bắt được lỗi cố ý:** frame đen, hình đứng, lệch màu, mất tiếng, tiếng trễ 40 ms.

Lỗi test phát hiện và đã sửa: cùng một frame khác pixel tuỳ thứ tự render do `lineCap`/`lineJoin` rò giữa các frame (`src/engine/stage.js`).

## Phim mẫu `output/ep001-qua-tao-full.mp4`

H.264 High, yuv420p, 1920×1080, 30 fps, 690 frame, AAC LC 48 kHz stereo, 23,000 s, 10,1 MB.

| Kiểm tra QA | Bản ngang | Bản dọc |
|---|---|---|
| Codec, kích thước, fps, số frame, độ dài A/V | đạt | đạt |
| Giải mã toàn file | không lỗi | không lỗi |
| Frame đen ngoài chuyển cảnh, hình đứng ≥ 0,7 s, nhảy cảnh bất thường | không | không |
| PSNR nhỏ nhất so với frame nguồn (12 mẫu) | 34,8 dB | 36,0 dB |
| Loudness / true peak | −15,9 LUFS / −1,4 dBFS | như trên |
| Lệch audio/timeline | 0,00 ms | 0,00 ms |

- Phát trong Chrome 6 s: 184 frame, **0 frame rớt**, có giải mã audio.
- Xem bằng mắt: contact sheet 16 frame (ngang và dọc) và 4 frame ở các pha hành động.
- CLI: `new`, `scene`, `preview`, `audio`, `clean` và các đầu vào sai (thời gian ngoài phim, tập không có, profile sai, `--workers 0`, tên chứa `../`, tạo trùng) đều phản hồi đúng.

## Chưa kiểm thử / giới hạn

- **Chưa ai nghe âm thanh.** Chỉ đo mức và đồng bộ; bạn cần nghe để đánh giá chất lượng và độ hài.
- **Chưa ai xem trọn phim bằng mắt người.** Độ mượt và nhịp diễn cần bạn duyệt.
- "Đồng bộ audio" kiểm độ lệch của cả track so với timeline, không kiểm ý đồ diễn xuất từng cue.
- "Biến dạng ngoài ý muốn" chỉ kiểm bằng mắt trên frame mẫu.
- Chuyển cảnh `wipe`, `fade` đã viết nhưng phim mẫu và test chỉ dùng `iris`.
- Chưa render phim dài 5 phút.
- Chưa có character model sheet/turnaround; rig chỉ có góc nghiêng lật trái/phải.
- Bản dọc: Bự đi vào khung nên bị cắt mép ở đầu cảnh 1.
- Ambience riêng và nạp file âm thanh ngoài: chưa có.
- Tạo ảnh bằng ChatGPT Pro: chưa làm (tài khoản chưa đăng nhập lại); phim mẫu không dùng ảnh AI.
- Chưa commit Git.
