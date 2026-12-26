# Art Style Guide — Chestnut Valley Pals (khóa theo design v3)

## Hình khối

Tròn, mập, mềm. Mỗi nhân vật có một dấu silhouette riêng:

| Nhân vật | Dấu nhận diện |
|---|---|
| BRUNO | khối tròn lớn, hai tai tròn |
| BIBI | đuôi xoắn khổng lồ, tai nhọn |
| KOKO | cao, cổ và chân dài, ba sợi tóc |
| MIMI | tai dài, một thẳng một gập |
| TORO | thấp, mai vòm |
| PIPO | quả bóng nhỏ, mào ba sợi |
| ZIPP | hộp bo góc, ăng-ten, bánh xe |

## Nét và khối

- Viền màu mận `#4a3040`, không dùng đen. Độ dày 6 px ở scale 1 (PIPO 3,5–4,5).
- Một lớp bóng cel mềm ở phía dưới phải (`blob()` trong `src/engine/rig.js`). Không gradient trên nhân vật.
- Mắt: tròng trắng, con ngươi mận, một đốm sáng. Má hồng cho nhân vật có lông.
- Không hiệu ứng 3D, không texture nhiễu.

## Góc nhìn

Một rig cho mọi góc, tham số `yaw`: `0` chính diện, `0.75` góc 3/4, `π/2` nghiêng (nhìn sang phải), `π` sau lưng; âm là quay trái.
Không lật ảnh (`scale(-1,1)`): phụ kiện bất đối xứng phải giữ đúng bên.

## Cánh, mỏ, đuôi

- **Cánh KOKO:** một bộ phận liền, mép trước tròn, ba lông bay chồng lớp ở mép sau, lông phủ gần vai, màu `#f4e2bd` đậm hơn thân. Không ngón, không bàn tay. Sáu trạng thái: `fold spread hip up adjust droop`.
- **Ngôn ngữ lông:** chim dùng lông nhọn đầu xếp lớp (`feather()` trong `toon.js`), không bàn tay.
- **Đuôi KOKO:** cụm ba lông vểnh lên, xoè khi nhìn từ sau, chồng lớp khi nhìn nghiêng.
- **Cánh PIPO:** nhỏ, ba lông chồng sát thành một khối, đầu lông so le; không có nét chia gần vai như KOKO.
- **Mỏ KOKO:** dẹt, rộng, bo tròn. **Mỏ PIPO:** chóp nhọn ngắn, hai mảnh rời, khoang miệng sẫm và lưỡi hồng khi mở. Không dùng lẫn hai kiểu.
- **Đuôi BIBI:** lớn, luôn lệch sang một bên thân, kể cả nhìn từ sau (che dưới 30% đầu và thân); chuyển động quanh gốc bằng `tail`, `tailCurl`.

## Màu

Mỗi nhân vật có 4 màu chủ đạo và danh sách màu phụ (`shades`) khai báo trong module. Màu ngoài danh sách bị `npm run validate` chặn.

### Bảng màu bối cảnh (`look`)

`scene({ look: "summerMorning" })` chọn màu bầu trời, cỏ, tường, ánh sáng và hướng bóng trong `src/assets/environments/looks.js`: `summerMorning summerNoon summerAfternoon goldenHour cloudyDay indoorDaylight indoorWarm evening night`. Màu nhân vật không bao giờ đổi theo `look`. Không khai báo thì bối cảnh vẽ như bản đã duyệt. Tập 1 dùng `summerMorning` (mặt nhà cam đào để Koko kem nổi lên), tập 2 dùng `indoorDaylight` (tường xanh bạc hà để Bruno và nước cam nổi lên).

### Chế độ 2.5D

Bóng, rim light và khói xa lấy hướng và màu từ `look`; không đổi màu nhân vật. Viền nhân vật `#4a3040`, viền bối cảnh `#7a5560` giữ nguyên. So sánh màu tường: `quality/color-ab/`.

## Biểu cảm

Mười biểu cảm dùng chung, định nghĩa một lần ở `src/assets/characters/toon.js`: `normal happy sad angry surprised scared confused smug tired panic`.
ZIPP diễn bằng màn hình LED; KOKO, PIPO diễn bằng mỏ.

## Bối cảnh (cho PHASE 05)

Xem `WORLD_BIBLE.md`.

## Nguyên bản và nguy cơ tương đồng

Vẽ hoàn toàn bằng code trong repo, không ảnh tham khảo hay ảnh AI.
Các mô-típ phổ biến cần để ý khi công bố: gấu nâu mõm kem; vịt đeo kính và nơ; robot mặt màn hình. Khác biệt đang dựa vào bảng màu, tỷ lệ và phụ kiện (khăn xanh ngọc, túi lá, mai ô lục giác). Chưa đối chiếu có hệ thống với tác phẩm khác.
