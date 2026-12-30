# Tích hợp OMP (V4)

Kiểm tra với `omp/19.8.16` trên Linux ngày 29/12/2026. **Chưa thử trên Windows.**

## Lệnh `/thegioi` và skill

```
node pipeline/omp/install.mjs      # chép templates/omp/thegioi.md → .omp/commands/thegioi.md
```

File `.omp/commands/thegioi.md` đã bị bạn sửa thì được giữ nguyên (báo `conflict`). Skill: `.agents/skills/ntl-world-storytelling/SKILL.md` (OMP tự tìm thấy).

Lệnh chỉ bảo model ghi chủ đề vào `cache/thegioi/topic.txt` rồi chạy dòng cố định `node pipeline/thegioi.mjs --topic-stdin < cache/thegioi/topic.txt`; chủ đề không bao giờ nằm trên dòng lệnh. OMP tách tham số kiểu shell nên **dấu nháy kép quanh một cụm từ bị bỏ**. Đây là chỉ dẫn cho model, không phải ràng buộc kỹ thuật: hàng rào thật là khóa sản xuất trong chương trình.

Đã kiểm trong phiên mới (`omp --mode rpc`, `get_available_commands`): thấy `thegioi` và `skill:ntl-world-storytelling`. Đã gửi chủ đề có `$(touch …)`, dấu huyền ngược, `$1`, `{{x}}`: mở rộng đúng nguyên văn (trừ dấu nháy), không lệnh nào chạy (phiên thử không có công cụ). Chưa chạy trọn `/thegioi` tới chương trình.

Không có slash command: dùng `npm run thegioi`.

## Gọi OMP từ chương trình: `askOmp`

```js
askOmp({ task, prompt, schema, tools = [], maxTime = 300, maxCost, model, signal, searchProviders, searchFallbacks, command })
  → { data, usage: { tokens, cost } | "UNKNOWN", ms, model, provider, searches: [{ query, provider, error, sources }] }
```

Chạy `omp -p --mode json --no-session --no-tools [--tools web_search] --no-skills --no-rules --no-extensions --no-context-files --no-lsp --no-title --config <overlay> --max-time N [--max-cost X] [--model m] --output-schema <file> --output-schema-mode strict`, đề bài qua stdin, thư mục làm việc là thư mục tạm rỗng.

| Mã lỗi | Khi nào |
|---|---|
| `OMP_MISSING` | không thấy `omp` (đặt `NTL_OMP_BIN` nếu cài chỗ khác) |
| `OMP_TIMEOUT` | hết `maxTime` hoặc bị hủy; cả nhóm tiến trình bị dừng |
| `OMP_BUDGET` | chạm `--max-cost` |
| `OMP_QUOTA` | hết hạn mức, 429 |
| `OMP_PROVIDER` | lỗi provider, lỗi nằm trong kết quả, model bị đổi, search engine ngoài danh sách |
| `OMP_EXIT` | thoát mã khác 0 không rõ nguyên nhân |
| `BAD_JSON` / `BAD_SCHEMA` | không có dữ liệu đọc được / sai schema |
| `NO_SOURCES` | yêu cầu web_search mà không có nguồn thật |
| `RECURSION` | gọi từ trong một OMP con (`NTL_OMP_CHILD`) |

`pipeline/thegioi.mjs` nên dừng ngay nếu `insideOmpChild()` đúng.

## An toàn: điều phát hiện khi thử thật

OMP **tự đính kèm nội dung file** khi đề bài có `@đường/dẫn`, kể cả qua stdin trong chế độ `-p` (đã thử: đọc được file canary). Dữ liệu web đưa vào đề bài có thể lợi dụng điều này, nên `askOmp` đổi `@` → `＠` và `^` → `ˆ` (đã thử lại: không đọc được). Mọi chỗ khác gọi OMP phải đi qua `askOmp`. Ngoài ra: chỉ cho `web_search`, tắt từ khóa đặc biệt (`magicKeywords`), tắt đổi model dự phòng.

## Provider, chi phí

- Model: `config/research/default.json` → `model` (`smol`, hiện là Haiku trên máy này). Để `null` sẽ dùng model mặc định của bạn (đắt hơn).
- `web_search`: theo cấu hình `web` của bạn, **không tự chuyển engine**. Ngày thử, engine mặc định `parallel` (dịch vụ không cần khóa) có lúc trả 429; khi đó pipeline báo `OMP_QUOTA`/`OMP_PROVIDER`. Muốn cho phép dự phòng, ghi rõ: `"searchFallbacks": ["web/anthropic"]` (có thể tốn phí của tài khoản đó); lọc engine chấp nhận: `"searchProviders": [...]`.
- `cost` là số OMP tự tính theo giá niêm yết; tài khoản thuê bao có thể không trả theo số này. Phí tìm kiếm có thể không nằm trong đó.
- Không file nào ở đây đọc hay in khóa đăng nhập; chuỗi giống khóa trong thông báo lỗi được che.

## Kiểm tra

`node --test tests/v4/omp.test.mjs` (OMP giả, không cần mạng): 9/9 đạt. Một lượt `askOmp` thật với schema nhỏ: đạt, 5,5 s, 6 045 token, 0,0013 USD.
