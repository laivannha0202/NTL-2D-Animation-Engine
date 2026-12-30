# Windows và Quadro P2000

**Chưa kiểm trên Windows.** Mọi kết quả trong `docs/v4` đo trên Linux. `START-NTL-STUDIO.cmd` và `.ps1` đã viết nhưng chưa chạy.

## Linux (máy hiện tại)

Driver 580.196.11 hoạt động, không cần cài thêm. Kiểm lại lúc nào cũng được: `npm run v4:doctor`. Giữ PRIME On-Demand; không cần ép xung hay đổi MUX.

## Lần đầu trên Windows

1. Cài Node.js 22 trở lên, FFmpeg, Chrome hoặc Brave, Python 3.
2. `npm run v4:doctor`, cài thứ có dấu `✗`.
3. `npm run v4:tts:prepare` (cần mạng một lần; môi trường của Linux không dùng chung được).
4. `npm run v4:benchmark`, rồi `npm run thegioi:test`.

Đừng mở dự án từ hai hệ điều hành cùng lúc. Khóa của máy kia chỉ được coi là bỏ sau 10 phút im lặng.
