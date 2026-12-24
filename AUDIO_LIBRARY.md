# Audio library

Toàn bộ âm thanh tổng hợp bằng code (`pipeline/sounds.mjs`, `pipeline/audio.mjs`): không mẫu ngoài, không phí, không vướng giấy phép. 48 kHz stereo, chuẩn hóa −16 LUFS khi ghép.

Trong cảnh: `sfx: [[giây, tên, { gain, rate, pan, dur }]]`, `music: [[giây, mood, bpm]]`, `ambience`.

| Nhóm | Tên |
|---|---|
| BRUNO | `bruno_yum bruno_hmm bruno_gasp bruno_grr stomach` |
| BIBI | `bibi_giggle bibi_chirp` |
| KOKO | `koko_quack koko_grumble` |
| MIMI · TORO · PIPO | `mimi_ooh` · `toro_hum` · `pipo_tweet` |
| ZIPP | `zipp_beep zipp_boop zipp_scan zipp_done` |
| Foley | `step step_soft step_small click motor blink rub clink squeak land skid splash leaves mechanical oven_ding success` |
| Hoạt hình | `thud bonk boing pop whoosh chop chomp rustle surprise stretch whistle whistle_down stars sparkle hmm giggle laugh` |
| Nhạc | `morning sneaky chase party` |
| Nền | `kitchen garden indoor` |

**Giới hạn:** giọng nhân vật là giọng tổng hợp đơn giản, chưa được người nghe đánh giá. Nếu chưa đạt, có thể thay bằng bản thu có giấy phép (pipeline chưa nạp file ngoài).
