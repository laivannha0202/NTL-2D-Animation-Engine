# Giọng đọc tiếng Việt và căn từ

Đo ngày 2026-12-29, i9-8950HK, không dùng mạng. Số gốc: `quality/v4/tts-20.json`, `quality/v4/tts-bench.json`.

| Mục | Kết quả |
|---|---|
| Model | VieNeu-TTS v3 Turbo, ONNX, chạy bằng CPU, 48 kHz (Apache-2.0) |
| Giọng `narrator-vi-v1` | "Xuân Vĩnh", nam miền Bắc. **NEEDS_REVIEW: chưa có người nghe và duyệt** |
| 22 câu kỹ thuật, chặn mạng ở mức hệ điều hành | 22/22 tạo được, 22/22 qua kiểm tín hiệu |
| Máy nghe lại (Whisper) | trung bình 92% số từ |
| Tốc độ khi máy rảnh | 0,81–0,97 giây tính cho 1 giây tiếng |
| Một câu đã đọc rồi | 1–2 mili giây (lấy từ cache) |
| RAM | 1,4 GB; hai worker 2,8 GB và **không nhanh hơn** |
| Số luồng tốt nhất | 1–2; 4–6 luồng chậm hơn (RTF 1,3–1,4) |

Hai câu máy nghe kém nhất: chuỗi thanh điệu "Ba má mả mã mạ" (62%) và "sửa cũ kỹ" (77%). Không rõ lỗi ở giọng hay ở máy nghe, nên cần tai người.

## Căn từ

| Phép đo (tiếng ghép từ từng từ, biết trước vị trí) | Kết quả | Mục tiêu |
|---|---|---|
| Sai số trung vị | 0,064 frame | ≤ 1: đạt |
| P95 | 3,06 frame (8 câu); 5,8 frame (tập con 2 câu trong bài test) | ≤ 2: **CHƯA ĐẠT** |
| Lớn nhất | 7,06 frame | |

Sai số lớn nằm ở những từ tổng hợp riêng lẻ mở đầu bằng tiếng bật rồi khoảng lặng. Bài test giữ trạng thái `todo`, không nới ngưỡng. Muốn chỉnh tay một mốc: `corrections.json` (xem hướng dẫn).

So các model Whisper trên cùng bài đo: `small`, `medium`, `large-v3-turbo` cho sai số **giống hệt nhau**, còn thời gian mỗi đoạn là 2,4 / 6,7 / 9,0 giây (kể cả tải lần đầu và nghe). Bài đo có khoảng lặng giữa các từ nên chưa chứng minh model nhỏ tốt ngang trên lời nói liền; vì vậy vẫn dùng model lớn.

Khẩu hình: `pipeline/alignment/visemes.mjs` có, nhưng lời thuyết minh ngoài hình không điều khiển miệng nhân vật.
