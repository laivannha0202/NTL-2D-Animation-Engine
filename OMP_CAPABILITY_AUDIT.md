# OMP_CAPABILITY_AUDIT — OMP 19.8.11

Ngày kiểm toán: 2026-12-23. Thư mục: `D:\Phim hoạt hình 2d` (trống trước kiểm toán, chưa phải git repo).

Nhãn bằng chứng:

- **[TEST]**: đã chạy thật trên máy này.
- **[CFG]**: đọc từ cấu hình hoặc CLI đang cài.
- **[DOC]**: tài liệu nhúng trong bản cài (`omp://`) hoặc trang chính thức, chưa chạy.
- **[SUY LUẬN]**: chưa kiểm chứng.

## 0. Kết luận và việc cần xử lý trước khi sản xuất

| # | Mức | Vấn đề | Bằng chứng | Đề xuất (cần bạn duyệt) |
|---|---|---|---|---|
| 1 | **Nghiêm trọng (bảo mật)** | Provider `ninerouter` gọi `http://vpn.nha.name.vn:20128` (IP công cộng, **HTTP không mã hoá**). API key, prompt và mã nguồn đi dạng rõ | [CFG] `models.yml`, DNS lookup | Gỡ khỏi mọi model role và fallback, đổi key. Chỉ dùng lại nếu có HTTPS/VPN và biết rõ upstream |
| 2 | **Chặn** | Tài khoản **ChatGPT Pro đang bị vô hiệu** (refresh token lỗi 401, khoảng 2,5 ngày) | [TEST] `omp usage` | Đăng nhập lại bằng `/login` |
| 3 | **Rủi ro tài khoản/chi phí** | Anthropic nói hạn mức gói dành cho app chính chủ. Công cụ bên thứ ba có thể bị trừ vào *usage credits*. Công cụ giả danh bị cấm. System prompt của phiên OMP này tự xưng là "Claude Code" | [DOC] [Claude Help](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account); [bài khác](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan) ghi app bên thứ ba hiện vẫn trừ hạn mức gói | Kiểm tra trên claude.ai rằng usage credits/extra usage đang **tắt**. Bạn tự quyết có chấp nhận rủi ro |
| 4 | Trung bình | `tools.approvalMode: yolo`, `bash.gitGuard: false`, dự án chưa có git | [CFG] | `git init`; cân nhắc `approvalMode: write` |
| 5 | Trung bình | `dev.autoqa` đã đồng ý, báo lỗi tool gửi tới `qa.omp.sh` | [CFG] | Tắt nếu không muốn gửi |
| 6 | Trung bình | **NVENC không chạy** với FFmpeg 9.1 và driver 572.76 | [TEST] | Dùng libx264 (mục 8) |

**Đủ để làm phim 2D dưới 5 phút mà không mua thêm gì**: Claude viết và điều phối, Canvas/SVG dựng hình, Chrome chụp frame, FFmpeg libx264 mã hoá, âm thanh tổng hợp bằng code.

## 1. Môi trường đã xác minh [TEST]

| Thành phần | Kết quả |
|---|---|
| OMP | 19.8.11 (`%LOCALAPPDATA%\omp\omp.exe`) |
| Windows | 11 IoT Enterprise LTSC, build 26100 |
| CPU / RAM | i9-8950HK 6C/12T; 63,8 GB, trống 47,9 GB lúc đo |
| GPU | Quadro P2000 4 GB (driver 572.76), Intel UHD 630 (31.0.101.2135) |
| Ổ đĩa | 2 SSD; D: còn khoảng 442 GB |
| Node / npm / Python / Git | 26.12.0 / 11.20.0 / 3.15.0 / 2.56.0 |
| Bun | hệ thống 1.4.4; eval của OMP dùng 1.5.0 |
| Python libs | Pillow, NumPy có; IPython không có (eval vẫn chạy) |
| FFmpeg/FFprobe | 9.1 essentials tại `%LOCALAPPDATA%\VideoTools\ffmpeg-9.1-essentials_build\bin` |

`ffmpeg` **không có trong PATH của shell OMP** dù PATH trong registry có thư mục này. Khả năng do tiến trình khởi động trước khi PATH đổi [SUY LUẬN]. Pipeline nên khai báo đường dẫn tuyệt đối trong config.

## 2. Tool built-in [CFG: `omp --help`]

**Bật mặc định:** `read`, `edit`, `write`, `bash`, `grep`, `glob`, `find`, `eval`, `task`, `wait`, `todo`, `ask`, `web_search`, `lsp`, `ast_edit`, `debug`.

**Tắt mặc định:** `ast_grep`, `github`, `gitlab`, `checkpoint`, `rewind`, `context_notes`, `new_context`, `retain`, `recall`, `reflect`, `memory_edit`, `learn`, `manage_skill`, `security_scan`.

**Tool tuỳ biến theo cờ, đang tắt:** `generate_image` (`generate_image.enabled`), `tts` (`speechgen.enabled`).

**Prelude trong eval:** `browser` (bật), `computer` (tắt), `archive`, `commit`, `judge`, `agent`/`workpool`, `dsm` (phân tích binary), `ratchet` (tắt).

### Kết quả kiểm thử

Các tool đang tắt được thử bằng một overlay `--config` tạm với `--no-session`. Cấu hình lưu trên máy không đổi. Mọi model role trong overlay được ghim về Anthropic.

| Năng lực | Kết quả | Chi tiết |
|---|---|---|
| `bash` | ✅ [TEST] | Shell nhúng, chạy lệnh và thoát mã đúng |
| `eval` Python | ✅ [TEST] | 3.15.0, thấy 12 luồng, `sh()` chạy |
| `eval` JavaScript | ✅ [TEST] | Bun 1.5.0, gọi được `browser` và spawn FFmpeg |
| `task` | ✅ [TEST] | Subagent `claude-haiku-5-5` chạy bash, thấy skill `playwright-cli` |
| `browser` | ✅ [TEST] | Điều khiển Chrome đã cài (khai báo `app` = đường dẫn `chrome.exe`). Chromium managed/WebKit riêng của OMP không thử, để tránh tải thêm |
| `computer` | ✅ một phần [TEST] | `capabilities()`, `displays()`: capture/input/AX được cấp, 2 màn hình 1080p. **Không** chụp màn hình hay gửi input (riêng tư) |
| `checkpoint` / `rewind` | ✅ [TEST] | Rewind thu báo cáo và thay context; gọi rewind lần hai bị từ chối đúng |
| `generate_image` | ✅ [TEST] | 1 ảnh qua `openai-codex/gpt-image-2`, 1672×941, quality `low`, khoảng 24 s |
| `web_search` | ✅ [TEST] | Đã dùng trong kiểm toán |
| `learn`, `manage_skill` | 🔶 chỉ đăng ký [TEST] | Xuất hiện khi bật `autolearn`. Không gọi vì sẽ ghi dữ liệu lâu dài |
| `tts` | 🔶 chỉ đăng ký [TEST] | Không gọi vì sẽ tự tải model |
| `speech` (đọc câu trả lời), dictation | ⛔ không chạy | Đang tắt, model chưa tải |
| `security_scan`, `ast_grep` | 🔶 chỉ đăng ký [TEST] | |
| `retain`/`recall`/`reflect`/`memory_edit` | không đăng ký với backend `local` [TEST] | Cần `mnemopi` hoặc `hindsight` [DOC] |
| `find`, `judge` | ⛔ cố ý không thử | Role `judge` đang trỏ `ninerouter` |
| `ask`, `lsp`, `debug`, `ast_edit`, `github`, `gitlab` | ⛔ chưa thử | Không cần cho kiểm toán hoặc phim |

## 3. Commands, extensions, hooks, agents

### CLI [CFG]

`acp agents anonymize auth auth-broker auth-gateway bash bench browser-relay cleanse clip collab commit completions compress config debug dry-balance find gallery gc git grep grievances if-bench images install join login models mv play plugin predict ps read render render-system say search secrets session setup sh share shell size-bench skill spot ssh stats stream tiny-models token toks ttsr update usage wm-bench worktree zsh`

Lưu ý: `omp token` và `omp auth export` in ra thông tin xác thực. **Không chạy** trong pipeline.

### Slash commands [TEST: RPC `get_available_commands`, 61 lệnh]

- **Builtin (55):** `/security /plan /goal /guided-goal /loop /model /switch /fast /ultrafast /slow /skillful /extended-context /computer /ratchet /prewalk /modelpreset /sampling /effort /advisor /export /trace /dump /share /browser /todo /session /jobs /usage /stats /perf /changelog /tools /context /mcp /commit /ssh /fresh /compact /reload /shake /handoff /pin /unpin /retry /memory /rename /move /wt /add-dir /remove-dir /dirs /marketplace /plugins /force /forget-approvals`
- **Khác:** `/autoresearch` (extension), `/green /review /annotate` (custom đi kèm), `/init`, `/skill:playwright-cli`.
- Lệnh chỉ có trong TUI (ví dụ `/login`, `/settings`) không nằm trong danh sách RPC.

### Extensions, hooks, plugins, MCP

| Loại | Đã có |
|---|---|
| Plugin | 0 [TEST `omp plugin list`] |
| Extension/hook/custom tool/rule của người dùng | 0 (không có thư mục tương ứng trong `~/.omp/agent`) |
| MCP server | 0 (`mcp.json` rỗng) |
| Hook TTSR dựng sẵn | bật (`ttsr.enabled`, `builtinRules`) |

Cơ chế hỗ trợ [DOC]: extension/hook JS/TS (`pi.on("tool_call", …)`, đăng ký lệnh và tool), custom tools, marketplace.

### Agent đi kèm [TEST: `omp agents unpack` vào thư mục tạm]

`task`, `scout`, `sonic`, `reviewer`, `security-reviewer`. Theo cấu hình hiện tại `scout` và `sonic` dùng role `smol`, tức **ninerouter**.

### Automation

| Khả năng | Trạng thái |
|---|---|
| `-p`, `--mode json`, `--mode rpc`, `--config` overlay, `--max-time`, `--no-session` | [TEST] |
| `--max-cost`, `--output-schema`, `--mode acp`, `/loop`, `/goal` | [CFG], chưa chạy |
| `task` song song, job nền, service có tên trong `bash` | [TEST] `task`/job nền; service [DOC] |
| `eval` `agent()`/`workpool()` | [DOC] |

## 4. Skills

- Đã nạp: **`playwright-cli`** ở `~/.agents/skills` (CLI toàn cục 0.1.23) [TEST].
- **`.agents/skills` cấp project được nhận diện** [TEST]: tạo skill thăm dò trong project tạm, `omp skill list` thấy và `omp read skill://audit-probe` đọc được. Đã xoá sau thử.
- Quy tắc [DOC]: chỉ quét một cấp `<root>/<tên>/SKILL.md`. Trùng tên thì nguồn ưu tiên cao giữ tên gốc.
- `~/.codex/skills` (docx, pptx, …) không được OMP nạp: skill Codex chỉ đọc ở cấp project [DOC]. `omp skill list` xác nhận không thấy.
- `npx skills add … --agent universal` ghi vào `.agents/skills`, nên tương thích [SUY LUẬN: chưa chạy installer].
- Chưa đánh giá HyperFrames/Remotion/các repo trong master prompt, và không cài gì. Cảnh báo Snyk/Socket bạn nêu vẫn còn nguyên giá trị.

## 5. Model roles và tài khoản

### Roles hiện tại [CFG]

| Role | Model | Đi qua |
|---|---|---|
| default | `claude-sonnet-5-6:medium` | Claude |
| task, advisor | `claude-haiku-5-5:medium` | Claude |
| vision | `claude-sonnet-5-6:medium` | Claude |
| slow / plan | `gpt-6.3-astra` high / medium | ChatGPT (Codex) |
| web | `web/parallel` | bên thứ ba |
| smol, memory | `ninerouter/max1` | ⚠️ HTTP |
| judge | `ninerouter/max2` | ⚠️ HTTP |
| commit, tiny, widget | `ninerouter/max4` | ⚠️ HTTP |
| fallback `anthropic/*` | `ninerouter/max1` | ⚠️ HTTP, toàn bộ context khi Claude lỗi |

`ninerouter` đã thực sự được dùng: `omp stats` ghi 191 request `max4` và 24 request `max1` [TEST]. Các role phụ của chính phiên kiểm toán cũng cấu hình tới đó, tôi không chặn được trong phiên đang chạy [SUY LUẬN: có thể đã gửi].

### Claude Pro

- ✅ [TEST] Chạy được qua OAuth (haiku-5-5 và phiên sonnet-5-6). Gói hiển thị: Pro.
- Hạn mức lúc đo: 5 giờ 17%, 7 ngày 38%.
- Không thể xác minh từ máy này usage credits có đang bật hay không.

### ChatGPT Pro

- ❌ [TEST] Tài khoản Pro **disabled** (401). Hai tài khoản còn hoạt động là gói `team` và `free`.
- Ảnh thử đã tạo qua `openai-codex`, tức bằng `team` hoặc `free`; không xác định được cái nào. **Tạo ảnh bằng GPT Pro chưa được xác minh.**
- Hai tài khoản này đăng nhập bằng email khác nhau. Xác nhận bạn được phép dùng chúng cho dự án.

### Chi phí API

- Không thấy biến môi trường API key của Anthropic/OpenAI/Gemini/xAI [TEST].
- Cột "API-equivalent estimate" ($38,06) trong `omp stats` là quy đổi, không phải hoá đơn.
- Chi phí phía `ninerouter` và upstream của nó: **không biết**.

## 6. Model local

| Model | Vai trò | Tải | Trạng thái |
|---|---|---|---|
| `local/phonon-31m` | TTS, chạy CPU | khoảng 68 MB | **chưa tải** [TEST `omp setup speech --check`] |
| `local/fluid-speech-pro` | Speech-to-text | khoảng 800 MB | **chưa tải** [TEST] |

- Phonon chỉ tiếng Anh; Fluid hỗ trợ 25 ngôn ngữ châu Âu, **không có tiếng Việt** [DOC].
- Phim ít thoại: **không cần cả hai**. Phonon có thể dùng cho vài tiếng kêu tiếng Anh, chưa đánh giá chất lượng.
- Model `tiny` local (LFM2.5, Qwen2.5, Gemma…) cũng chưa tải. SmolLM2 chưa tải.

## 7. Tiết kiệm token, cache, memory, routing

| Cơ chế | Trạng thái [CFG] |
|---|---|
| Prompt cache: `cacheRetention: auto`, `cacheWarming: idle`, Anthropic `cacheKeepalive` | bật |
| Compaction tự động (`remote → snapcompact → handoff → spotlight → shake → smolscan → soft`), idle compaction | bật |
| `supersedeReads`, `dropUseless` | bật |
| `read` tóm tắt cấu trúc code, `shellMinimizer`, đẩy output dài ra artifact | bật |
| Skill nạp theo nhu cầu (chỉ tên và mô tả trong prompt) | bật |
| Tool ít dùng gắn thành lệnh bash, không nhét schema (`tools.commands`) | bật |
| `retry.modelFallback` | bật (đang trỏ ninerouter) |
| `checkpoint`/`rewind`, `memory.backend`, `autolearn` | **tắt** |
| `prewalk`, `contextPromotion`, `extendedContext`, `advisor` | tắt |

Số đo [TEST `omp stats`, toàn máy]: khoảng 1,9K request, cache rate **98,7%**, tiết kiệm nhờ cache 90,9%. Riêng ninerouter `max4` 6,9%, `max1` 0%. System prompt của một phiên mới khoảng 17,6 KB.

Khuyến nghị:

- Không bật `advisor` (nhân đôi request) và `extendedContext` (có thể tính giá cao).
- Mỗi tập một phiên; trạng thái nằm trong file (`episode.json`, manifest), không nằm trong chat.
- Script làm render và QA. Model chỉ xem contact sheet, không xem từng frame.
- Memory: `local` là đủ nếu cần; chưa cần lúc đầu. Nó tốn token để tổng hợp và dùng role `memory` (đang là ninerouter).

## 8. FFmpeg và encoder

Nguồn thử: 20 s, 1920×1080, 24 fps (480 frame), nền gradient và một sprite hoạt hình chuyển động, đầu vào y4m thô.

| Encoder | FPS | Thời gian (s) | CPU % | RAM đỉnh (MB) | Dung lượng (MB) | SSIM | VMAF |
|---|---|---|---|---|---|---|---|
| libx264 medium, crf 20 | 123,6 | 3,88 | 55,6 | 785 | 4,11 | 0,9991 | 99,87 |
| libx264 veryfast, crf 20 | 243,0 | 1,97 | 58,9 | 544 | 3,89 | 0,9987 | 99,37 |
| h264_qsv, global_quality 23 | 144,6 | 3,32 | 9,7 | 163 | 0,34 | 0,9984 | 99,90 |
| h264_nvenc p5, cq 23 | ❌ lỗi | — | — | — | — | — | — |

- Cả ba file thành công đủ 480 frame, H.264 High, yuv420p [TEST ffprobe].
- VRAM NVIDIA không tăng. Nhiệt GPU 41→42 °C. **Nhiệt CPU không đo** (không có công cụ).
- Nội dung đơn giản và thang chất lượng giữa các encoder không tương đương, nên đừng suy rộng VMAF/dung lượng sang cảnh phức tạp.
- **NVENC:** FFmpeg cần API 13.1 (driver ≥ 610), máy có 13.0. Nhánh R580 là [nhánh cuối cho Pascal](https://nvidia.custhelp.com/app/answers/detail/a_id/5706), nên P2000 sẽ không lên 610. Muốn NVENC phải dùng bản FFmpeg build với SDK cũ hơn [SUY LUẬN, chưa thử]. Không đáng làm.
- Nên cập nhật driver trong nhánh R580 vì lý do bảo mật (cần bạn duyệt).
- Chạy song song x264 medium, tổng FPS: 1 job **130**, 2 job **173**, 4 job **205**.
- Âm thanh: tổng hợp bằng `aevalsrc`, `loudnorm`, AAC 48 kHz và mux vào MP4 ✅.

## 9. Khả năng phần cứng

| Tài nguyên | Đánh giá |
|---|---|
| CPU | Nút chính. Mã hoá nhanh hơn thời gian thực khoảng 5× (x264 medium) |
| RAM 64 GB | Dư. Mỗi tiến trình FFmpeg dưới 0,8 GB. Không cần đặt mục tiêu 32–40 GB. Không giữ toàn bộ frame thô: 5 phút × 24 fps ≈ 60 GB, phải stream |
| P2000 4 GB | Không dùng được NVENC hiện tại. Không phù hợp model sinh video/ảnh local [SUY LUẬN] |
| Intel UHD 630 | QSV chạy được. Chrome spawn cũng render WebGL trên chip này [TEST] |

### Thử đường render Canvas → FFmpeg [TEST]

96 frame 1080p, 40 hình chuyển động, Chrome đã cài, điều khiển bằng `browser`:

| Cấu hình | FPS chụp | FPS tổng (gồm x264) |
|---|---|---|
| 1 tab, PNG | 27,8 | 18,6 |
| 1 tab, JPEG 0.95 | 25,1 | 17,3 |
| 4 tab, JPEG 0.95 | 48,4 | 24,5 |

Lần đo này mã hoá **sau** khi chụp xong. Stream song song sẽ nhanh hơn [SUY LUẬN]. Phim 3 phút (4320 frame) ở 24,5 fps mất khoảng **3 phút**. Khởi đầu với 4 tab render, rồi đo lại với cảnh thật.

## 10. Phân loại thành phần

| Nhóm | Thành phần |
|---|---|
| **Đã có, dùng được** | read/edit/write/bash/eval/task/wait/todo/web_search, `browser` (Chrome đã cài), Claude Pro, FFmpeg/FFprobe + libx264 + QSV, Pillow, NumPy, `.agents/skills`, cache và compaction |
| **Chưa bật** | `generate_image`, `tts`, `checkpoint`/`rewind`, `learn`/`manage_skill`, `computer`, memory |
| **Chưa cài/chưa tải** | phonon-31m, fluid-speech-pro, tiny models, thư viện render/engine của dự án |
| **Lỗi, cần sửa** | ChatGPT Pro (đăng nhập lại), PATH FFmpeg trong shell OMP |
| **Không tương thích** | NVENC (FFmpeg 9.1 + driver 572.76) |
| **Thực sự cần bổ sung** | (1) đăng nhập lại GPT Pro; (2) loại ninerouter; (3) `git init`; (4) **một** dependency điều khiển Chrome trong project (`puppeteer-core`, dùng Chrome sẵn có) để render lại mà không tốn token |
| **Không cần** | NVENC, speech/dictation, `computer`, MCP, plugin, agent khác, Skill mới, Remotion/Motion Canvas/PixiJS ở giai đoạn đầu |

`playwright-cli` trùng chức năng với `browser` của OMP. Đã cài sẵn nên giữ; không thêm skill trình duyệt khác.

## 11. Pipeline 2D tối giản đề xuất

```mermaid
flowchart LR
  A[Y tuong] --> B[episode.json + storyboard SVG]
  B --> C[Rig SVG/Canvas tai su dung]
  C --> D[Animatic do phan giai thap]
  D --> E[Render canh: frame = f t]
  E --> F[Am thanh tong hop + mix]
  F --> G[FFmpeg x264 + AAC]
  G --> H[QA: ffprobe, blackdetect, freezedetect, contact sheet]
```

- **Engine:** Canvas 2D/SVG viết bằng JS, hàm thuần theo thời gian (`render(t)`), easing, squash/stretch, rig phân cấp. GSAP chỉ thêm khi easing tự viết không đủ.
- **Nhân vật:** vẽ rig SVG tách bộ phận. `generate_image` dùng cho concept và phông nền: ảnh thử đẹp và đúng phong cách, nhưng là raster phẳng, **nền trắng đục**, không tách được tay chân. Nó không thay được rig. Tính nhất quán giữa nhiều ảnh chưa thử.
- **Âm thanh:** `boing`, `pop`, `whoosh`, va chạm tổng hợp bằng NumPy/FFmpeg. Nhạc/SFX ngoài chỉ lấy loại có giấy phép rõ (ví dụ CC0).
- **Cache:** hash theo cảnh (spec + asset + code); chỉ render cảnh đổi, ghép bằng FFmpeg concat.
- **Model:** Sonnet để code, Haiku cho việc cơ khí, GPT cho ảnh và lỗi khó. Không model nào cho render/QA tự động.

## 12. Tác động của kiểm toán

- Không sửa cấu hình lưu trên máy, không cài phần mềm, không tải model.
- Tiêu một ít hạn mức Claude, một lượt tạo ảnh ChatGPT (`team` hoặc `free`).
- `omp stats` đồng bộ session vào cơ sở dữ liệu thống kê của nó.
- Đã mở và đóng Chrome với profile riêng của OMP.
- File tạm (overlay, video benchmark, ảnh thử, skill thăm dò) đã xoá. File mới duy nhất trong dự án: báo cáo này.
- Báo cáo không chứa API key, token hay email.
