# Character Bible — Chestnut Valley Pals — ĐÃ KHÓA (design v3)

Xem hình: `npm run design` → `renders/design/lineup.png` và một sheet mỗi nhân vật (xoay góc, thước cao, bảng màu, 10 biểu cảm, 5 dáng, bộ phận tách rời kèm điểm xoay).

**Nguồn chuẩn** cho màu, tỷ lệ, bộ phận, điểm xoay, giới hạn: `src/assets/characters/<id>.js` (tổng hợp ở `ASSET_REGISTRY.json`). Sau khi duyệt, không đổi nếu người dùng không yêu cầu.

Người dùng duyệt design v3. Màu, tỷ lệ, bộ phận, điểm xoay, giới hạn, biểu cảm ghi ở `CHARACTER_LOCK.json`; `npm run validate` fail nếu bất kỳ mục nào đổi. Chỉ thiết kế lại khi người dùng yêu cầu. Reference sheet đã lưu: `docs/reference/character-v3/`.

`BRUNO` là tên nội bộ tạm thời cho đến khi kiểm tra thương hiệu xong.

Đơn vị cao: BRUNO = 100 = 360 px ở scale 1, đo từ chân đến đỉnh đầu (không tính tai, đuôi, mào, ăng-ten).

| Nhân vật | Loài | Cao | Vai trò | Màu chính |
|---|---|---|---|---|
| BRUNO | gấu nâu | 100 | trung tâm | `#BD824E #F6DFB5 #48A99A #54372E` |
| BIBI | sóc | 65 | gây rắc rối | `#9B83C9 #E9DDF8 #D47E9E #503B70` |
| KOKO | vịt | 115 | xung đột, phản ứng | `#FFF4DC #EDAC4D #D95E58 #55483E` |
| MIMI | thỏ | 85 | hòa giải | `#E8A1A6 #FFE5D5 #7FAF88 #86566A` |
| TORO | rùa | 55 | kỹ thuật | `#78956B #A9B88A #B68A56 #465C40` |
| PIPO | chim nhỏ | 25 | bất ngờ | `#D9AC43 #F5DB85 #C87942 #735A36` |
| ZIPP | robot | 50 | cứu hộ | `#72BBAF #C9E9E3 #344D59 #F3C969` |

## Tính cách, cử chỉ, âm thanh, chuyển động

| Nhân vật | Tính cách | Cử chỉ đặc trưng | Âm thanh | Chuyển động |
|---|---|---|---|---|
| BRUNO | hiền, ham ăn, thích ngủ, vụng | xoa bụng, liếm môi, phồng má, ôm đồ ăn, lăn tròn | bụng đói, ngáy, hừm trầm, reo, thở hổn hển | nặng, tăng tốc chậm, quán tính cao, co giãn rõ |
| BIBI | thông minh, tò mò, nghịch, quá tự tin, không ác ý | nhướng một mày, xoa tay, bật nhảy, lén nhìn | khúc khích, chíp, huýt sáo, reo ngắn | nhanh, đổi hướng gắt, đuôi trễ |
| KOKO | ngăn nắp, cầu toàn, có trách nhiệm, dễ nóng | chỉnh kính, chống hông, giậm chân, đo thước, đứng hình | quạc, càu nhàu, thở dài | chính xác, cứng; phóng đại khi mất bình tĩnh |
| MIMI | tốt bụng, kiên nhẫn, bình tĩnh, yêu cây | nghiêng đầu, vỗ tay, chăm cây, chỉ giải pháp | cười nhẹ, reo, "ồ" mềm | mềm, đều, tai theo cảm xúc |
| TORO | bình tĩnh, chậm, thực tế, kiên trì | gãi đầu, lấy dụng cụ, rụt vào mai | ngáp, hừm, lách cách | chậm, chính xác, ít động tác thừa |
| PIPO | tò mò, bắt chước, thích vật sáng | nghiêng đầu, bay vòng, gắp đồ, đậu lên đầu bạn | hót, huýt, vỗ cánh, nhại hiệu ứng | giật từng nhịp, bay theo cung |
| ZIPP | ngây thơ, trung thành, hiểu máy móc | quét, hiện biểu tượng, quay đầu 180°, vươn tay | beep, boop, quét, động cơ, "xong" | cơ khí, ease ngắn, tăng tốc gắt |

## Rig

`draw(c, character, { x, y, scale, yaw, pose, face, only })`. `(x, y)` là điểm giữa hai chân.

Pose dùng chung: `hands`, `feet` (`[ngang, y, trước]`), `lift`, `lean`, `roll`, `tilt`, `headYaw`, `sx`, `sy`, `look`.
`blink` (0–1) nhắm mắt, dùng chung mọi nhân vật. Riêng: BRUNO `puff flap`; BIBI `tail tailCurl ears`; KOKO `spread bend glasses hairs` (cánh: `wings(trái, phải)`); MIMI `ears`; TORO `retract hold`; PIPO `crest button beak`; ZIPP `icon scan spin antenna`.

## Lưu ý khi diễn hoạt

- **BIBI:** xoay qua phía trước hoặc từ trước ra sau đều sạch. Riêng đường ngay sau lưng (±180°) đuôi đổi bên đột ngột: **không xoay liên tục xuyên qua ±180°**; xoay vòng qua phía trước hoặc cắt cảnh. Cú xoay chính diện → 3/4 làm đuôi quét rất nhanh, nên dùng ease-in.
- **PIPO:** `beak` 0 là đóng; mọi giá trị trên 0,05 mở ngay một khe đủ thấy ở cỡ nhỏ.

## Đã có và chưa có

- Có: hồ sơ, 4 góc, thước cao, bảng màu, 10 biểu cảm, 5 dáng, bộ phận tách rời, điểm xoay, giới hạn; trạng thái đuôi BIBI, cánh KOKO, mỏ PIPO.
- Kiểm tự động: `npm run validate` (asset, silhouette, rig, màu, đa góc).
- Chuyển động: `ANIMATION_LIBRARY.md`. Chưa có: ép giới hạn tự động trong lúc diễn.
- Định dạng: module Canvas (sửa được bằng code), không phải SVG; PNG trong suốt chưa xuất.
