# Audio library

Âm thanh tổng hợp bằng code (`pipeline/sounds.mjs`, `foley.mjs`, `space.mjs`, `audio.mjs`); file tự thu hoặc có giấy phép thay được từng tiếng. 48 kHz stereo, mặc định −16 LUFS, đỉnh thật ≤ −1 dBTP đo trên AAC (`config/render.json`: `I`, `TP` trần trước mã hoá, `maxTP`).

## Cách dùng

- Ưu tiên tiếng tự sinh từ chuyển động: bước chân, tiếp đất, vỗ cánh, act (`A.*`, `C.*`), `fx`.
- Tiếng còn lại: `sfx: [[giây, tên, { gain, rate, pan, dur, surface, weight }]]`, dùng cùng hằng số thời gian với chuyển động.
- **Tiếng ở đâu:** `on: "pail"` (nhân vật, đạo cụ hoặc `things`) đặt tiếng đúng chỗ của vật đó, tính riêng cho khung ngang và dọc. Giọng nhân vật tự theo người kêu (`motion: 3`). Đừng ghi `pan` cố định: hai khổ có máy quay khác nhau.
- **Va chạm nào cũng phải có tiếng:** đặt `sound` trên pha của đạo cụ. Nhiều va chạm nghe như một: chung `group: "crash"`, tiếng ghi `contact: "crash"`, mỗi va chạm cách một tiếng của nhóm tối đa 1 frame. Cố ý im: `mute: "lý do"`. Thiếu thì `check` báo `contact-unheard`, và QA đo từng va chạm trên file AAC.
- **Mặt đất:** `surface: "wood"` hoặc `[[giây, "tile"], …]` trong `scene()`: `grass soil wood tile concrete carpet metal water snow`. Bỏ trống thì theo `set`. Cân nặng nhân vật tự đổi tiếng bước.
- **Không gian:** `ambience: "kitchen"` = tiếng nền + vang của chỗ đó (`kitchen living bedroom indoor workshop garden forest street outdoor`). Không khai báo thì không có tiếng nền, vang theo `set`.
- **Nhạc:** chỉ phát khi khai báo. `music: [[giây, mood, bpm, { to, gain, fadeIn, fadeOut, duck }]]`; `to` dừng sớm để chừa khoảng lặng; `mood` có thể là file trong `src/assets/audio/music/`. Trong `episodes/<id>/episode.json`: `"music": false` tắt hết.
- **Bản thu theo tập:** `recorder()` của `src/story/recorded.js` đổi tiếng tổng hợp sang file trong `src/assets/audio/recordings/<tập>/`. Mỗi tiếng vào đúng stem (`RECORDED_STEMS`, còn lại là foley; `beds` là ambience) và có mặt trong bảng cue. Tiếng chảy, tiếng dài: `[t, "pour", gain, undefined, { on, from, dur, fadeIn, fadeOut }]` để khớp đúng lúc hình chạy. `skip: { whirl1: 0.19 }` bỏ khoảng lặng đầu file.
- **Nhạc theo cảm xúc:** `score([[0, "calm"], [4.2, "curious"], [9, null]])` (`src/story/score.js`), đổi đoạn đúng phách, `null` là khoảng lặng. J-cut: `lead: giây` cho một cue.
- **Stem:** `vocal foley sfx ambience music`. `episode.json`: `"stems": { "music": { "gain": 0.6 hoặc [[giây, gain], …], "pan": 0, "mute": false, "solo": false } }`. `npm run audio -- <id> --stems` xuất từng stem. Đổi stem chỉ ghép lại tiếng, không dựng lại hình.
- **File thay thế:** `src/assets/audio/voices/<id>.wav` (thêm bản: `<id>.2.wav`) hoặc `sfx/<id>.wav`; bắt buộc ghi `{ "source", "license" }` cho từng file trong `src/assets/audio/licenses.json`.
- Tập dùng `"mix": "natural"`: chọn bộ `n_*`; tiếng ghi "(cũ)" thuộc bộ trộn mặc định.
- Mood: `morning sneaky chase party suspense warm oops`.

Mỗi tập mới hỏi người dùng có dùng nhạc nền không nếu Series Bible chưa quy định.

## Danh mục

<!-- catalog:start -->
91 âm thanh. "s" và "Đỉnh" đo từ chính hàm tổng hợp; "Chưa dùng" = không scene hay module diễn xuất nào gọi.

| ID | Nhóm | s | Đỉnh | Nhân vật | Dùng khi | Trạng thái |
|---|---|---|---|---|---|---|
| `boing` | Boing | 0.6 | 0.53 | — | nảy (cũ) |  |
| `n_spring` | Boing | 0.4 | 0.3 | — | lò xo mềm |  |
| `stretch` | Boing | 0.45 | 0.29 | — | kéo giãn |  |
| `bibi_chirp` | Character vocal | 0.34 | 0.3 | bibi | chíp tinh nghịch |  |
| `bruno_grr` | Character vocal | 0.83 | 0.47 | bruno | bực nhẹ |  |
| `bruno_hmm` | Character vocal | 0.85 | 0.59 | bruno | thắc mắc |  |
| `bruno_snore` | Character vocal | 2.1 | 0.59 | bruno | ngáy: hít rồi thở ra |  |
| `bruno_yum` | Character vocal | 0.93 | 0.58 | bruno | thích món ăn |  |
| `hmm` | Character vocal | 0.5 | 0.27 | — | hừm chung |  |
| `koko_angry` | Character vocal | 1 | 0.67 | koko | giận |  |
| `koko_grumble` | Character vocal | 0.93 | 0.47 | koko | càu nhàu |  |
| `koko_quack` | Character vocal | 0.6 | 0.56 | koko | quạc |  |
| `n_tweet` | Character vocal | 0.36 | 0.22 | pipo | hót (bản foley) |  |
| `pipo_mimic` | Character vocal | 0.7 | 0.25 | pipo | nhại |  |
| `pipo_sing` | Character vocal | 0.9 | 0.26 | pipo | hót dài |  |
| `pipo_tweet` | Character vocal | 0.64 | 0.28 | pipo | hót |  |
| `toro_hum` | Character vocal | 1.03 | 0.45 | toro | hừm chậm |  |
| `toro_yawn` | Character vocal | 1.68 | 0.57 | toro | ngáp |  |
| `whistle` | Character vocal | 1 | 0.2 | — | huýt sáo |  |
| `leaves` | Environmental | 1 | 0.54 | — | lá (cũ) |  |
| `n_leaves` | Environmental | 0.6 | 0.4 | — | lá |  |
| `n_pour` | Environmental | 0.9 | 0.23 | — | rót nước; `dur` |  |
| `n_splash` | Environmental | 0.6 | 0.3 | — | nước |  |
| `splash` | Environmental | 0.8 | 1.12 | — | nước (cũ) | chưa dùng |
| `blink` | Foley | 0.09 | 0.25 | — | chớp mắt |  |
| `chomp` | Foley | 0.3 | 0.63 | — | nhai |  |
| `clink` | Foley | 0.5 | 0.43 | — | sứ (cũ) |  |
| `n_chime` | Foley | 0.9 | 0.23 | — | ý hay, kết vui |  |
| `n_clink` | Foley | 0.5 | 0.37 | — | sứ chạm |  |
| `n_cloth` | Foley | 0.42 | 0.22 | — | vải, lông cọ |  |
| `n_sip` | Foley | 0.3 | 0.2 | — | nhấp một ngụm |  |
| `n_sparkle` | Foley | 0.7 | 0.13 | — | lấp lánh |  |
| `n_squeak` | Foley | 0.16 | 0.18 | — | cao su cọ |  |
| `rub` | Foley | 0.8 | 0.15 | — | dụi |  |
| `rustle` | Foley | 0.9 | 0.42 | — | sột soạt |  |
| `sparkle` | Foley | 0.7 | 0.21 | — | lấp lánh (cũ) |  |
| `squeak` | Foley | 0.6 | 0.25 | — | rít (cũ) |  |
| `stars` | Foley | 1.3 | 0.16 | — | sao quay |  |
| `stomach` | Foley | 1.2 | 0.65 | bruno | bụng réo |  |
| `success` | Foley | 1.6 | 0.5 | — | hoàn thành | chưa dùng |
| `n_step` | Footstep | 0.18 | 0.74 | — | tự sinh khi chân chạm đất; theo `surface` |  |
| `n_step_soft` | Footstep | 0.18 | 0.23 | — | nhân vật nhẹ |  |
| `step` | Footstep | 0.14 | 0.54 | — | bước nặng (cũ) |  |
| `step_small` | Footstep | 0.07 | 0.23 | — | bước nhỏ (cũ) |  |
| `step_soft` | Footstep | 0.12 | 0.29 | — | bước êm (cũ) | chưa dùng |
| `bonk` | Impact | 0.45 | 1.26 | — | cốc đầu kiểu hoạt hình |  |
| `chop` | Impact | 0.2 | 0.91 | — | cắt |  |
| `land` | Impact | 0.6 | 0.99 | — | đáp (cũ) |  |
| `n_clap` | Impact | 0.09 | 0.5 | — | vỗ tay |  |
| `n_thud` | Impact | 0.3 | 0.62 | — | đáp, va chạm mềm |  |
| `thud` | Impact | 0.5 | 1.13 | — | rơi (cũ) |  |
| `bibi_giggle` | Laugh | 0.88 | 0.43 | bibi | khúc khích |  |
| `bibi_laugh` | Laugh | 1.5 | 0.73 | bibi | cười lớn |  |
| `bruno_cheer` | Laugh | 0.9 | 0.67 | bruno | reo vui |  |
| `giggle` | Laugh | 0.55 | 0.28 | — | cười chung |  |
| `laugh` | Laugh | 1.2 | 0.45 | — | cười chung dài |  |
| `mimi_cheer` | Laugh | 0.75 | 0.52 | mimi | reo |  |
| `click` | Mechanical | 0.18 | 0.45 | — | bấm nút (cũ) |  |
| `mechanical` | Mechanical | 0.7 | 0.29 | — | lách cách (cũ) | chưa dùng |
| `motor` | Mechanical | 1 | 0.19 | — | xe chạy (cũ) |  |
| `n_alert` | Mechanical | 0.5 | 0.26 | — | cảnh báo (foley) |  |
| `n_beep` | Mechanical | 0.34 | 0.23 | — | beep (foley) |  |
| `n_click` | Mechanical | 0.16 | 0.9 | — | bấm nút |  |
| `n_ding` | Mechanical | 1.1 | 0.28 | — | chuông lò |  |
| `n_door` | Mechanical | 0.45 | 0.28 | — | cửa lò | chưa dùng |
| `n_motor` | Mechanical | 0.56 | 0.4 | — | xe chạy; `dur`, `rate` |  |
| `n_scan` | Mechanical | 1 | 0.13 | — | quét (foley) |  |
| `n_servo` | Mechanical | 0.55 | 0.2 | — | tay duỗi |  |
| `n_tick` | Mechanical | 0.06 | 0.21 | — | tách nhỏ |  |
| `oven_ding` | Mechanical | 1.6 | 0.47 | — | chuông lò (cũ) | chưa dùng |
| `zipp_alert` | Mechanical | 0.7 | 0.24 | zipp | cảnh báo |  |
| `zipp_beep` | Mechanical | 0.3 | 0.23 | zipp | beep |  |
| `zipp_boop` | Mechanical | 0.24 | 0.28 | zipp | boop | chưa dùng |
| `zipp_done` | Mechanical | 0.7 | 0.37 | zipp | xong |  |
| `zipp_scan` | Mechanical | 1.1 | 0.2 | zipp | quét | chưa dùng |
| `n_pop` | Pop | 0.09 | 0.45 | — | bật ra, mắt mở to |  |
| `pop` | Pop | 0.11 | 0.59 | — | pop (cũ) |  |
| `n_skid` | Slide | 0.45 | 0.35 | — | phanh |  |
| `skid` | Slide | 0.6 | 0.67 | — | phanh (cũ) |  |
| `bibi_gasp` | Surprise | 0.4 | 0.48 | bibi | giật mình |  |
| `bruno_gasp` | Surprise | 0.5 | 0.67 | bruno | giật mình |  |
| `bruno_oh` | Surprise | 0.68 | 0.55 | bruno | ồ, tụt giọng |  |
| `koko_gasp` | Surprise | 0.44 | 0.53 | koko | giật mình |  |
| `mimi_ooh` | Surprise | 0.73 | 0.43 | mimi | ồ mềm |  |
| `surprise` | Surprise | 0.35 | 0.4 | — | vút cao |  |
| `n_fall` | Whoosh | 0.55 | 0.28 | — | rơi |  |
| `n_flap` | Whoosh | 0.11 | 0.45 | — | vỗ cánh |  |
| `n_takeoff` | Whoosh | 0.34 | 0.45 | — | cất cánh |  |
| `n_whoosh` | Whoosh | 0.36 | 0.4 | — | lao, vung |  |
| `whistle_down` | Whoosh | 0.55 | 0.25 | — | huýt tụt |  |
| `whoosh` | Whoosh | 0.45 | 1.06 | — | vút (cũ) |  |
<!-- catalog:end -->

**Giới hạn:** giọng nhân vật là giọng tổng hợp đơn giản, chưa được người nghe đánh giá (mỗi lần phát đổi nhẹ cao độ). Nhạc tổng hợp nằm giữa (mono); chưa có EQ hay compressor; khi ghép có limiter đỉnh thật.
