# Âm thanh

| Bản phối (đo trên phim đã mã hóa AAC) | Loudness | Đỉnh thật |
|---|---|---|
| `voice` | −16 LUFS | −3 dBTP |
| `voice+sfx` | −16 LUFS | −3 dBTP |
| `voice+sfx+music` | −16 LUFS | −3 dBTP |

- Ba bản để nghe: `workspace/NGHE-THU-voice.mp4`, `NGHE-THU-voice-sfx.mp4`, `NGHE-THU-voice-sfx-music.mp4`.
- Đổi bản phối không đọc lại giọng, không vẽ lại hình.
- Lời trong phim được so dạng sóng với từng đoạn gốc; bài thử kỹ thuật còn được máy nghe lại.
- Lỗi cũ có bài kiểm riêng ở `tests/v4/contact-audio.test.mjs`: chổi và xô, hai cốc, chín cuốn sách, tiếng xoáy trễ, bên trái/phải của khổ dọc, PSNR ở cảnh lá.

**NEEDS_REVIEW:** cân bằng giọng, nhạc và hiệu ứng phải do người nghe quyết.
