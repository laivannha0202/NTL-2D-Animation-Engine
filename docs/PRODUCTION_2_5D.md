# Làm phim 2.5D

Tên bối cảnh, `look`, `weather`, cỡ cảnh, chuyển cảnh: `STAGE_LIBRARY.md`. Diễn xuất: `ANIMATION_LIBRARY.md`. Tiếng: `AUDIO_LIBRARY.md`.

## Bật chế độ

Tập mới từ `npm run new -- <id>` đã là 2.5D. Tập cũ thêm vào `episode.json`:

```json
"render": { "mode": "2.5d", "quality": "balanced" }
```

| Chất lượng | Khi nào |
|---|---|
| `preview` | thử nhịp; không làm mờ, không rim light |
| `balanced` | bản phát hành |
| `high` | ảnh bìa, cảnh đặc biệt |

`--mode` và `--quality` trên dòng lệnh thắng `episode.json`. Video 2.5D mang tên `<ID>-25D-<KHỔ>.mp4`, không ghi đè bản 2D.

## Viết cảnh

```js
export default scene({
  id: "s01", duration: 8, set: yard, motion: 3,
  look: "summerMorning", wind: 1,
  cast: [
    // Đi từ xa lại gần: Z tính bằng px sau vạch sân khấu.
    { who: "koko", x: [[0, 1700], [4, 1100]], depth: [[0, 900], [4, 0]] },
  ],
  props: {
    box: {
      grips: [[-18, -52], [18, -52]], box: [60, 70], weight: 0.6, material: "wood", surface: 880,
      path: [
        { t: 0, ground: [1150, 470, 0] },
        { t: 1, by: "koko" },
        { t: 5, fling: { v: [200, -300, 3], floor: 880, bounce: 0.3, friction: 600 }, sound: "n_thud" },
      ],
    },
  },
  shots: [
    { t: 0, x: 1000, y: 640, zoom: 1.3, see: ["koko"], rig: { dead: 40, damp: 0.4 }, v: { x: 1100, w: 800 } },
  ],
});
```

- Khung dọc có bố cục riêng (`v`). Mọi thứ trong `see` phải nằm trong **cả hai** khung.
- Nhân vật có `depth` thì đừng đặt `z` cố định, trừ khi luôn ở trước hoặc sau: hàng được tính từ chỗ đứng. Đạo cụ đổi hàng theo thời gian: `z: (t) => …`. Vòng quanh vật: cho `depth` lồi lên rồi về 0.
- Vật đang bay mà đi sâu: `y` là độ cao, `depth` là độ xa; hai thứ tách nhau.
- Trong nhà: `look: "indoorDaylight"`, bỏ `wind`.
- Lá rơi chỉ có khi khai `deep: { leaves: true }`.
- Cảnh đã duyệt mà chưa muốn đổi màu 2D: dùng `deep: { look }`, chỉ tác dụng ở 2.5D.
- Vật rơi cần đủ thời gian lấy đà: nghiêng trong 0,05 giây rồi rơi sẽ bị báo `prop-teleport`.

## Một lệnh cho cả tập

```bash
npm run produce -- <id>
```

Lệnh này chạy lần lượt: kiểm nhân vật, `check`, `improve`, render hai khổ, QA, ảnh bìa (chỉ khi tập có thư mục `art/`), preview của đúng phiên bản đó, báo cáo ở `output/`. Gặp lỗi thì dừng và in `FAILED`, không báo xong.

Từng bước riêng:

```bash
npm run check -- <id>                    # không cần render
npm run sheet -- <id> --profile vertical # một ảnh cho cả tập
npm run compare -- <id>                  # 2D cạnh 2.5D
npm run depth -- <id>                    # ms mỗi frame ở từng chế độ
```

## Người phải duyệt

QA không đánh giá được: cú hài có buồn cười không, nhịp xem ở tốc độ thật, nghe bản phối, xem trên điện thoại thật.
