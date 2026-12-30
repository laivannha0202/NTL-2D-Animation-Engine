# Hợp đồng giao diện V4

Các module V4 nói chuyện với nhau qua dữ liệu dưới đây. Đổi một trường: sửa file này, schema và mọi bên dùng nó trong cùng một lần.

## Luật chung

- ES module, Node ≥ 22, **không thêm npm dependency**. Python chỉ trong môi trường riêng (`toolHome()/tts-venv`).
- Kiểu mã của repo: ít dòng, chú thích nói lý do, không lớp thừa. Thông báo cho người dùng bằng tiếng Việt.
- `src/` chạy cả trong Chrome lẫn Node: không `Math.random`, `Date`, state giữa frame; không đọc file ngoài `load()`.
- Dữ liệu do AI hoặc Internet tạo **không bao giờ** thành mã: không `eval`, `Function`, `import()` từ nội dung đó, không ghép vào shell. Luôn `spawn(cmd, [args])`.
- Thời gian trong timeline là **số mẫu nguyên ở 48 000 Hz**, tuyệt đối từ đầu phim. 30 fps = 1600 mẫu mỗi frame. Giây chỉ dùng để hiển thị.
- Ghi file: ghi tên tạm duy nhất rồi `rename` (`writeJson` trong `pipeline/learning/history.mjs`).
- Trạng thái không đạt là dữ liệu (`problems: [{ code, severity, message, ref }]`, severity như `pipeline/issues.mjs`), không nuốt lỗi.
- Khóa sản xuất: `pipeline/lock.mjs`. Module không tự đọc cấu hình khóa theo cách khác.
- Test: `tests/v4/<mảng>.test.mjs`, `node:test`, không cần mạng, dữ liệu ghi ở thư mục tạm. Test cần model hoặc mạng thật thì tách riêng và `skip` có lý do.
- Dữ liệu giả luôn mang nhãn `DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ`.

## Câu thuyết minh (`narration.json`)

```json
{ "narratorId": "narrator-vi-v1", "lines": [ { "lineId": "l-001", "chapterId": "ch-1", "claimIds": ["claim-001"], "displayText": "", "spokenText": "", "emotion": "neutral", "emphasis": [], "pauseBefore": 0, "pauseAfter": 0.35, "narratorId": "narrator-vi-v1" } ] }
```

`spokenText` rỗng nghĩa là TTS tự chuẩn hóa từ `displayText`. Pause tính bằng giây.

## TTS — `pipeline/tts/index.mjs`

```js
openNarrator({ voice = "narrator-vi-v1", device = "AUTO", offline = true, cacheDir, signal, log })
  → { voice, backend, speak(line) → Clip, close() }
Clip = { lineId, file, samples, sampleRate: 48000, sha256, key, cached, computeSeconds, rtf, spokenText, validation: { ok, problems } }
normalize(displayText, { lexicon }) → { display, spoken, tokens: [{ display: [from, to], spoken: [from, to] }] }   // chỉ số ký tự
```

WAV 48 kHz mono s16. `pipeline/alignment/index.mjs`:

```js
alignLines([{ lineId, file, displayText, spokenText, tokens }], { signal }) → [{ lineId, method: "asr" | "estimated", coverage, words: [{ text, from, to, start, end, matched }] }]
```

`words` là từ của **displayText** (`from`/`to`: chỉ số ký tự); `start`/`end`: mẫu, tính từ đầu clip.

## Timeline — `pipeline/timeline.mjs` (orchestrator)

```js
{ rate: 48000, fps: 30, samples, frames,
  lines: [{ lineId, chapterId, start, end, words: [{ text, from, to, start, end, matched }] }],
  shots: [{ shotId, start, end, startFrame, frames, lineIds }] }
```

## Storyboard (`storyboard.json`)

Mỗi shot theo phần 12 của `TASK_V4.md`: `{ shotId, chapterId, lineIds, claimIds, type, purpose, assetIds, layers, camera, animation, labels, transition, audioEvents, fallback }`. `start`/`end` do timeline điền. `layers`: `[{ id, component, props, cues }]` với `component` thuộc danh mục dưới. `cues` trong storyboard neo vào lời: `{ lineId, word | at: "start" | "end", action, target }`.

## Đồ họa — `src/graphics/shot.js`

```js
export function fromData(shot) → scene      // { id, duration, light: false, camera, vertical, transitionIn, sfx, load(), draw(g, t) }
export function measure(shot, { portrait }) → { boxes: [{ id, layer, kind, x, y, w, h, text?, fontSize?, lines?, value? }], safe, subtitle, problems }
export const COMPONENTS                       // { tên: { schema của props } }
```

`shot` đã biên dịch: `{ id, duration, type, style, layers: [{ id, component, props, cues: [{ t, action, target }] }], camera, transition: { in }, source, watermark, subtitles?: [{ start, end, lines }] }`, thời gian tính bằng giây từ đầu shot. `action`: `reveal` `highlight` `unhighlight` `hide`.

Engine dùng nguyên `src/engine/stage.js`: khung ngang world 1920×1080; khung dọc dàn lại trong 1080×1920 (`vertical` trả `{ x: 960, y: 540, w: 1080 }`, tức world x 420–1500, y −420–1500).

| component | props |
|---|---|
| `title` | `text, kicker?` |
| `chapterTitle` | `number, text` |
| `statistic` | `value, unit, label, decimals?, from?` |
| `quote` | `text, by` |
| `summary` | `items: [{ id, text }]` |
| `barChart` `hbarChart` `rankingChart` | `series: [{ id, label, value }], unit, decimals?, axisTitle?` |
| `lineChart` `areaChart` `stackedChart` | `x: [nhãn], series: [{ id, label, values: [số hoặc null] }], unit, decimals?` |
| `pieChart` `donutChart` | `slices: [{ id, label, value }], unit` |
| `comparison` `beforeAfter` | `left: { id, label, value }, right: { … }, unit, decimals?` |
| `progress` | `value, max, unit, label` |
| `dataCard` | `title, rows: [{ id, label, value, unit }]` |
| `timeline` | `events: [{ id, date, label }]` |
| `worldMap` | `highlight: [iso3], markers: [{ id, lon, lat, label }], routes: [{ id, from: [lon, lat], to: [lon, lat], label? }], focus?: { iso3 } hoặc { bbox }` |
| `flow` | `nodes: [{ id, label }], edges: [{ id, from, to, label? }], layout: "process" "cause" "money" "supply" "network"` |
| `exploded` | `layers: [{ id, label }]` |
| `photo` | `src, sha256, credit, width, height, focus?: [0..1, 0..1]` |
| `character` | `who, mood` |
| `callout` `magnifier` | `target: "<layer>/<id>", text?` |
| `lowerThird` | `title, subtitle?` |

`highlight` nhận `target` là `id` trong props hoặc iso3. Chữ nguồn và watermark là trường của shot, không phải layer.

## Nghiên cứu — `pipeline/research/index.mjs`

```js
research(brief, { provider, limits, store, now, log }) → { sources, evidence, datasets, problems }
provider = { name, search(query, { lang, limit }) → [{ title, url, snippet }], open(url) → Document }
Document = { url, canonicalUrl, title, publisher, author, publishedAt, mime, text, tables, contentHash, sizeBytes }
```

`sources`: đúng mẫu ở phần 8 `TASK_V4.md`. `datasets`: `[{ datasetId, sourceId, title, unit, period, rows: [{ id, label, value, period }], locator }]`: nguồn số duy nhất cho lời, chữ và đồ thị.

## OMP — `pipeline/omp/adapter.mjs`

```js
askOmp({ task, prompt, schema, tools = [], maxTime, maxCost, model, signal }) → { data, usage: { tokens, cost } | "UNKNOWN", ms }
```

Lỗi có `code`: `OMP_MISSING OMP_EXIT OMP_TIMEOUT OMP_BUDGET OMP_QUOTA OMP_PROVIDER BAD_JSON BAD_SCHEMA NO_SOURCES RECURSION`. Các bước cần AI nhận `ai = { name, ask({ task, input, schema }) → data }`; bản thật bọc `askOmp`, bản fixture trả dữ liệu ghi sẵn có nhãn.

## Kiểm chứng — `pipeline/factcheck/index.mjs`

```js
checkClaims({ claims, sources, evidence, datasets, now }) → { claims, problems }        // claim theo mẫu phần 9
checkLines({ lines, claims, datasets }) → problems      // số, đơn vị, năm trong lời phải khớp claim
checkShots({ shots, claims, datasets }) → problems      // số trong đồ thị phải khớp dataset
```

## Biên tập — `pipeline/editorial/index.mjs`

```js
analyzeTopic(topic, { ai }) → brief      outline(brief, facts, { ai }) → outline
writeScript(outline, facts, { ai }) → narration      critique(narration, facts, { ai }) → problems
direct({ narration, claims, datasets, assets, profile }) → storyboard                    // code, không AI
compileShots({ storyboard, timeline, assets, claims, style, profile, watermark }) → shot[]  // cho src/graphics
```

## Asset — `pipeline/assets/index.mjs`

```js
findImages(need, { adapters, limits, dir, now, log }) → { assets, rejected, fallback }     // asset theo mẫu phần 10, thêm `file`
credits(assets) → string
```

## Phụ đề — `pipeline/subtitles/index.mjs`

```js
subtitles(timeline, lines, { portrait }) → cues: [{ start, end, lines: [text] }]   // mẫu 48 kHz
toSrt(cues) · toVtt(cues)
```
