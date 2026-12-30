# Công cụ nghiên cứu tự động (V4)

## Luồng

Đề bài → truy vấn theo nhóm (Việt, Anh) → `web_search` của OMP (chỉ lấy địa chỉ) → **chương trình tự mở trang** qua `net.mjs` → đọc HTML/PDF/CSV/JSON → gộp trùng → xếp tầng, ngày, kỳ số liệu → bằng chứng và bộ số liệu → `sources.jsonl`, `evidence.jsonl`, `datasets.json`, `research-problems.json`, `research.md`.

| File | Việc |
|---|---|
| `pipeline/research/index.mjs` | `research()`, `ompProvider()`, `fixtureProvider()`, `createStore()`, `generateQueries()` |
| `pipeline/research/net.mjs` | `safeFetch()`: chặn địa chỉ nội bộ, ghim IP, giới hạn |
| `pipeline/research/extract.mjs` | HTML, PDF (có số trang), CSV, JSON (cả World Bank API), bảng → dataset |
| `pipeline/research/evaluate.mjs` | URL chuẩn, gộp gần trùng (`originFamily`), tầng nguồn, phát hiện chỉ dẫn cài cắm, bọc dữ liệu ngoài |
| `pipeline/research/probe.mjs` | kiểm thử mạng thật có giới hạn (T17) |
| `config/research/default.json`, `sources.json` | ngân sách, TTL, tầng nguồn |

```js
research(brief, { provider, limits, store, now, log, refresh, signal }) → { sources, evidence, datasets, problems, stats, brief }
ompProvider({ model, maxCost, maxTime, searchProviders, searchFallbacks, signal }) · fixtureProvider(dir) · createStore(dir)
```

Bổ sung ngoài hợp đồng: `evidence = [{ evidenceId, sourceId, text ≤ 400, locator, kind: "passage"|"table", lang }]`; `sources` có thêm `url, tier 1–4, type, official, leadOnly, mime, lang, updatedAt`, `status` là `USABLE | LEAD_ONLY | STALE`.

## Quy tắc đã cài

| Quy tắc | Cách làm |
|---|---|
| Không tin đoạn mô tả tìm kiếm | bằng chứng chỉ lấy từ trang đã tự mở; URL do model tự viết bị bỏ |
| Mạng xã hội, YouTube, diễn đàn | ghi là `LEAD_ONLY`, không mở, không có bằng chứng |
| Đăng lại cùng một thông cáo | trùng hash hoặc ≥ 50% cụm 5 từ → cùng `originFamily` |
| Trang chứa lệnh cho máy | vấn đề `prompt-injection`, câu đó không vào bằng chứng; danh sách mẫu câu Việt/Anh, không bắt được mọi kiểu |
| Cache | có phiên bản; TTL tin thời sự 6 giờ, số liệu 30 ngày, lịch sử 180 ngày, chung 7 ngày; `refresh: true` đọc mới |
| Ngân sách | 2 lượt, 14 truy vấn, 20 nguồn, 60 request, 40 MB, 2 lần thử lại, 3 kết nối, 15 phút, 1,5 USD; vượt thì ghi `budget-exhausted` hoặc `search-failed: OMP_BUDGET`, không tự tăng |

## Đã chạy thật

| Kiểm tra | Kết quả |
|---|---|
| `node pipeline/research/probe.mjs` (29/12/2026, lần 2) | 4/4 bước đạt: web_search 3,6 s (0,0007 USD theo OMP), mở trang nodejs.org 77 259 byte, metadata ảnh PD trên Commons, tải đúng một ảnh 500×610 (30 414 byte) |
| Lần 1 cùng ngày | bước Commons lỗi "Search is currently too busy" trong body HTTP 200; đã thêm thử lại |
| `research()` thật, 2 truy vấn kỹ thuật | 5,6 s, 4 nguồn, 21 đoạn bằng chứng, 679 KB, 0,0011 USD; gộp đúng hai bản sao tài liệu Node |
| `node --test tests/v4/research.test.mjs` | 13/13 đạt, dữ liệu giả có nhãn, không cần mạng |

## Chưa được kiểm chứng hoặc còn hạn chế

- Chưa nghiên cứu thử một chủ đề kiến thức thật (khóa sản xuất); chất lượng nguồn cho chủ đề tiếng Việt chưa đánh giá.
- Bảng PDF dò theo khoảng trắng: mọi số lấy từ PDF đều kèm `dataset-from-layout`, phải đối chiếu trang.
- PDF bản quét: chỉ báo `pdf-no-text`, **không có OCR**.
- Bộ đọc HTML không chạy JavaScript; trang dựng bằng JS sẽ ít hoặc không có chữ.
- Không đọc `robots.txt` (mỗi địa chỉ chỉ tải một lần, không crawl); 401/403/429 thì bỏ, không vượt.
- Không đi qua proxy HTTP của hệ thống.
- Kỳ số liệu (`referencePeriod`) suy từ các năm trong bảng và đoạn trích, không phải lúc nào cũng đúng.
