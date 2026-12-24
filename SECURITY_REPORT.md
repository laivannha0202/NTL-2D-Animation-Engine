# Báo cáo bảo mật (2026-12-23)

## Kiểm lại 2026-12-24

- Quét file trong repo (tracked và chưa track) và toàn bộ lịch sử Git theo mẫu key, token, private key: **0 kết quả**. Không có `.env`, `models.yml`, `auth*.json`, file khoá trong lịch sử.
- Không dependency npm, không font hay file âm thanh ngoài trong repo.
- Thư mục `%USERPROFILE%\.omp\backups\20261223-pre-ninerouter-removal` **vẫn còn** và chứa key cũ: thu hồi key (mục dưới) rồi xoá.
- Không đổi visibility, không commit, không push.

## Đã làm

| Việc | Kết quả đã kiểm chứng |
|---|---|
| Sao lưu `config.yml`, `models.yml` | `%USERPROFILE%\.omp\backups\20261223-pre-ninerouter-removal`, ACL chỉ tài khoản của bạn; bản sao khớp byte trước khi sửa |
| Gỡ provider `ninerouter` | `models.yml` còn `providers: {}`; không còn trong role, fallback, danh sách model |
| Model role | Tất cả về Anthropic; `web` giữ `web/parallel` |
| Fallback | `retry.modelFallback: false`, `fallbackChains: {}` |
| Chặn tự chuyển sang Team/Free | `disabledProviders: [openai-codex]` |
| Request HTTP | Không còn `http://` trong cấu hình OMP; không còn kết nối sống tới `:20128`; `omp stats` không tăng request `max1`/`max4` sau khi gỡ |

Trong lần thử ngay sau khi sửa, tiến trình OMP đang mở (phiên này) còn giữ một kết nối tới `:20128`; sau đó kết nối đã đóng. **Đóng và mở lại mọi cửa sổ OMP** để chắc chắn.
Không đụng tới dịch vụ ngoài OMP (RustDesk, Edge, router).

## Bạn cần làm: thu hồi key

Key `ninerouter` và nội dung đã đi qua HTTP không mã hoá. Xoá cấu hình **không** làm key hết hiệu lực.

1. Vào trang quản trị router **qua kênh mã hoá** (SSH tunnel tới `127.0.0.1:20128`, VPN, hoặc tại chính máy chủ).
2. Xoá API key cũ. Chỉ tạo key mới nếu dịch vụ khác còn cần, rồi cập nhật ở đó.
3. Đổi mật khẩu quản trị: lúc kiểm toán, Edge đang kết nối tới cổng này, nên mật khẩu có thể cũng đã đi dạng rõ.
4. Nếu router giữ token/tài khoản của nhà cung cấp, thu hồi và liên kết lại.
5. Xem log router để tìm request lạ.
6. `omp stats` ghi khoảng 216 request qua router, có thể gồm mã từ các dự án khác. Đổi mọi mật khẩu hoặc key từng nằm trong các phiên đó.
7. Đưa router sau HTTPS nếu còn dùng.
8. **Sau khi đổi key, xoá thư mục backup** (còn chứa key cũ).

## Bạn cần làm: đăng nhập lại ChatGPT Pro

1. Trong `%USERPROFILE%\.omp\agent\config.yml`, xoá khối `disabledProviders`. Role vẫn trỏ Claude nên chưa có gì tự dùng Codex.
2. Trong OMP: `/logout`, gỡ các tài khoản OpenAI Codex `free` và `team` (nếu bạn không muốn dùng chúng ở đây).
3. `/login` → OpenAI Codex, đăng nhập **đúng email Pro** (nên dùng cửa sổ ẩn danh).
4. Kiểm tra: `omp usage --provider openai-codex --redact` chỉ còn **một** tài khoản, `plan: pro`.
5. Chỉ sau đó mới đặt `slow`/`plan` về model `openai-codex/…` nếu muốn.

Nếu bước 4 không đúng, đặt lại `disabledProviders`.

## Tài khoản hiện tại

- Claude: một tài khoản, gói **Pro**, đang dùng.
- OpenAI Codex: `free` và `team` còn lưu nhưng bị chặn; `Pro` bị vô hiệu (401).

## Rủi ro điều khoản — cần bạn quyết định

- **Claude Pro qua OMP:** Anthropic nói hạn mức gói dành cho ứng dụng chính chủ; công cụ bên thứ ba có thể bị tính vào *usage credits*; công cụ tự nhận danh tính sai bị cấm ([nguồn](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account)). Phiên OMP tự xưng "Claude Code". Tôi **không xác nhận được cách dùng này được cho phép**. Bạn yêu cầu chỉ dùng phương thức được phép; nếu áp dụng chặt, hãy ngừng dùng Claude Pro trong OMP.
- **ChatGPT qua OMP:** OpenAI có chương trình [Sign in with ChatGPT](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites) cho ứng dụng tham gia; tôi chưa xác minh OMP thuộc diện đó.
- Cách chắc chắn hợp lệ để lấy ảnh: tạo trong ứng dụng ChatGPT rồi lưu vào `src/assets/`.
- Kiểm tra usage credits trên claude.ai đang **tắt** để không phát sinh phí.

Pipeline phim không phụ thuộc vào cả hai: render, âm thanh và QA chạy không cần AI.

## Dự án

- Không dependency npm, không cài phần mềm, không sửa driver hay Windows.
- Mã pipeline không có lời gọi mạng; Chrome render bị chặn DNS.
- `.gitignore` loại `models.yml`, `.env*`, khoá, cache và video.

## Còn tồn tại

- `tools.approvalMode: yolo` và `bash.gitGuard: false` chưa đổi (ngoài phạm vi yêu cầu).
- `dev.autoqaConsent: granted` chưa đổi.
- Driver NVIDIA 572.76 cũ; nên cập nhật trong nhánh R580 (cần bạn duyệt).
