# Tối ưu token (2026-12-24)

**Token trước/sau: chưa đo.** Không có hai phiên sản xuất cùng nhiệm vụ để so, nên không đưa tỷ lệ tiết kiệm.

2026-12-25: `SKILL.md` thêm danh sách file không đọc và file chỉ mở khi cần; chân, ánh mắt, lấy đà, tiếng bước do engine lo nên cảnh mới không phải viết tay. Chưa đo token.

## Đã làm

- Skill theo lớp: chỉ mô tả nằm sẵn trong prompt; `SKILL.md` 2,4 KB; ba reference 1,1–2,0 KB đọc khi cần.
- Catalog sinh từ code: agent tra ID, tham số, tiếng mà không đọc engine.
- Chữ ký đạo cụ trong `ASSET_REGISTRY.json` (khối `props` ~2,3 KB).
- Preset gọi lại được: act `A.*`/`C.*`, `fx`, template cảnh.
- Dùng sẵn của OMP: nén ngữ cảnh (đang bật), `AGENTS.md`. Memory backend giữ `off`.
- Render, QA, motion check, catalog không gọi AI; contact sheet thay cho xem từng frame.

## Chỉ số thay thế (byte phải đọc để viết một cảnh, không phải token)

| Cách | Gồm | Byte |
|---|---|---|
| Đọc mã (giả định) | `director.js`, `acts.js`, `motion2.js`, `act.js`, một cảnh mẫu | 62.008 |
| Qua skill | `SKILL.md`, 2 reference, 2 catalog trọn vẹn, khối `props` | 24.231 |

Đây là hai tập đọc giả định, không phải đo từ phiên thật. Grep catalog theo nhóm sẽ đọc ít hơn; cảnh khó vẫn phải mở mã.

## Muốn đo thật

Giao cùng một mô tả cảnh cho hai phiên OMP mới (một ở commit trước, một ở bản này), so bằng `omp stats`. Việc này tốn hạn mức model nên chưa chạy.
