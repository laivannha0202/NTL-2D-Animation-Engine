# Kiểm chứng và biên tập V4

Chưa sản xuất phim, chưa viết kịch bản thật. Toàn bộ dữ liệu thử là `DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ`.
"Đạt" nghĩa là phát biểu **liên kết được tới bằng chứng phù hợp**, không bảo đảm thông tin đúng 100%.

## Thành phần

| Tệp | Việc làm |
|---|---|
| `pipeline/schemas/validate.mjs`, `*.json` | Tập con JSON Schema không phụ thuộc; từ chối component/prop lạ |
| `pipeline/factcheck/numbers.mjs` | Đọc số tiếng Việt (chữ số và chữ), phần trăm, điểm phần trăm, CAGR, đơn vị, tỷ giá, danh nghĩa/thực |
| `pipeline/factcheck/calc.mjs` | Tính lại `calculation` trên ô dữ liệu bằng bộ phân tích riêng, không `eval` |
| `pipeline/factcheck/index.mjs` | `checkClaims`, `checkLines`, `checkShots` |
| `pipeline/editorial/` | Các bước AI (lời nhắc có phiên bản), kiểm tra bằng code, `direct`, `compileShots`, `fixtureAi` |

## Giao diện bổ sung so với hợp đồng

| Mục | Nội dung |
|---|---|
| `extractClaims(brief, { sources, evidence, datasets }, { ai }) → claims` | Hợp đồng chưa có bước tách claim |
| Trường claim tùy chọn | `central`, `historical`, `by`, `quote`, `attribution`, `policy` |
| `ai.ask` | `input = { instructions, EXTERNAL_DATA }`; tác vụ: `analyzeTopic extractClaims outline writeScript critique` |
| `storyboard.json` | `{ shots: [...] }` |
| Kho trang giả | `index.json = { label, pages: [...] }` theo `fixtureProvider` của phần nghiên cứu |

## Nguồn khác ngôn ngữ

`extractClaims` → `judgeSupport(claims, { sources, evidence, datasets }, { ai })` → `checkClaims({ …, judgements })`.

| Bước | Ai làm |
|---|---|
| Trích dẫn `support: [{ sourceId, quote }]` phải có nguyên văn trong nguồn (bỏ qua khoảng trắng, dạng Unicode) | code (`QUOTE_NOT_FOUND`) |
| Số, đơn vị, bậc số (billion/tỷ…), điểm phần trăm, kỳ, chiều tăng/giảm, nước (`countries.json`: 193 thành viên LHQ và vài nền kinh tế) | code |
| Trích dẫn có nói đúng điều claim nói không | lượt AI riêng, `yes`/`no`/`partly`; chỉ được bác bỏ hoặc xác nhận chủ đề, không lật được lỗi của code |

Claim được đỡ ghi `method: "code"` hoặc `"code+ai"`. Thiếu phán quyết thì `UNVERIFIED` (`NO_JUDGEMENT`).

## Quy tắc trạng thái

| Tình huống | Kết quả |
|---|---|
| Từ 2 nguồn gốc độc lập (khác nội dung, khác cơ quan) | `SUPPORTED` |
| Một nguồn chính thức; trích dẫn, dự báo, sự kiện một nguồn | `ATTRIBUTED` |
| Số liệu/nhân quả/luận điểm chính chỉ có một nguồn không chính thức; chỉ có mạng xã hội; nguồn không nêu giá trị, đơn vị, kỳ, địa điểm hoặc kết luận | `UNVERIFIED` |
| Hai nguồn đưa số khác nhau | `DISPUTED` |
| Kỳ dữ liệu quá cũ (số liệu > 3 năm, giá/tỷ giá > 1 năm) hoặc nguồn mới hơn đã sửa số | `OUTDATED` |
| Thiếu bằng chứng | `policy`: `narrow`, `drop`, hoặc `NEEDS_RESEARCH` nếu là luận điểm chính |

## Kết quả đã đo

`node --test tests/v4/factcheck.test.mjs tests/v4/editorial.test.mjs`: 28/28 đạt.

| Phép đo | Kết quả |
|---|---|
| Câu đúng tiếng Việt bị báo nhầm | 0 / 34 |
| Câu sai trong bảng thử | 18 / 18 bị bắt |
| T20: đăng lại chung nguồn, nguồn cũ, nguồn không hỗ trợ, số sai, số mới mâu thuẫn, sai đơn vị, chưa kiểm chứng | đều bị phát hiện |
| T14: 20% → 25%, điểm phần trăm, tăng tương đối, giá trị âm, số thiếu, đơn vị | đạt, có cả trường hợp sai |
| Dự án thử qua nghiên cứu (trang giả) → claim → lời → storyboard | 0 lỗi chặn |
| Shot biên dịch (ngang và dọc) | đúng schema; `measure` của bộ đồ họa không báo lỗi trên 4 shot |

| 20 claim đúng mới dựa trên nguồn tiếng Anh, chạy một lần trước khi sửa (phán quyết giả `yes`) | **4 / 20 bị báo nhầm** |

Ba lỗi đơn vị (dân số không ghi đơn vị, "vehicles"/xe, "years"/tuổi) và một lỗi coi ước tính đã làm tròn là dự báo đã được sửa; sau đó 0/20, nhưng 20 câu này không còn là bộ kiểm độc lập.

Lưu ý: 34 câu đúng do chính người viết bộ kiểm soạn và đã dùng để chỉnh bộ kiểm; đây **không** phải tỷ lệ báo nhầm trên văn bản lạ.

## Chưa kiểm chứng và giới hạn

| Mục | Trạng thái |
|---|---|
| Chạy với mô hình thật qua OMP (lời nhắc, chất lượng lời, phản biện) | `NEEDS_REVIEW`: chỉ chạy bằng `fixtureAi` |
| Nguồn tiếng Anh | Đã hỗ trợ qua trích dẫn nguyên văn + `judgeSupport`; phán quyết của mô hình thật chưa chạy (`NEEDS_REVIEW`). Số viết bằng chữ tiếng Anh, ngôn ngữ ngoài Anh/Việt: `PARTIAL` |
| Mâu thuẫn giữa nguồn khác ngôn ngữ | Chưa bắt được (so theo từ) |
| Nhân quả, dự báo, tương quan, ngược nghĩa | Nhận diện theo từ khóa; câu diễn đạt vòng có thể lọt |
| Đổi nghĩa không đụng con số, năm, địa điểm | Code không bắt được; trông vào bước `critique` và người duyệt |
| Mâu thuẫn giữa nguồn | Chỉ bắt khi hai câu/bảng đủ giống nhau về chủ đề (≥ 75% từ) và cùng năm |
| Bản đồ | Chỉ nhận các nước trong danh sách tên tiếng Việt của `direct.mjs`; nước giả không lên bản đồ |
| Thời lượng ước tính | Mặc định 4 âm tiết/giây là giả định; cần truyền tốc độ đo từ giọng thật |
