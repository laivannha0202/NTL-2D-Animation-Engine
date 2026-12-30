# Chestnut Valley Pals: Series Bible

**Phạm vi:** chỉ áp dụng cho series hoạt hình này. Video kiến thức (`world-explainer-vi`) không theo quy định "không lời thoại" và "không chữ" dưới đây.

Tên **dự kiến**, chưa xác nhận pháp lý: không công bố, không đăng ký nhãn hiệu khi chưa kiểm tra. Tên cũ: *BUM & BIBI – Little Trouble*.
Thế giới: **Chestnut Valley – Thung lũng Hạt Dẻ**. Tập 1: *S01E01 – The Runaway Cake*.
File phát hành: `CHESTNUT-VALLEY-PALS-S01E01-THE-RUNAWAY-CAKE-1080P.mp4`.

## Khán giả

Trẻ em 4–12 tuổi và gia đình trên toàn thế giới.

## Thể loại và cách kể

Comedy, slapstick, phiêu lưu gia đình. Mỗi tập xem độc lập.

## Không lời thoại — BẮT BUỘC

- Không câu nói, không từ ngữ được đọc ra ở bất kỳ ngôn ngữ nào. Nhân vật chỉ dùng tiếng kêu, cười, thở, "hừm", beep.
- Chuyện phải hiểu được khi tắt tiếng.
- Chữ trên màn hình chỉ dùng cho logo và end card; không chữ nào cần đọc để hiểu cốt truyện. ZIPP dùng biểu tượng, không dùng chữ.

## Thiết kế nguyên bản — BẮT BUỘC

- Không sao chép nhân vật, logo, bối cảnh, giai điệu có sẵn; không dùng ảnh trên mạng làm asset.
- Mọi tài nguyên được tạo trong repo hoặc ghi rõ giấy phép (`ASSET_REGISTRY.json`).
- Nhân vật hoặc đạo cụ mới: ghi lại điểm dễ trùng với tác phẩm khác trong `ART_STYLE_GUIDE.md`.

## Ngoại hình không đổi giữa các tập — BẮT BUỘC

- Sau khi người dùng duyệt lần cuối: màu, tỷ lệ, phụ kiện, bộ phận và điểm xoay giữ nguyên ở mọi tập.
- Mọi tập dùng chung rig trong `src/assets/characters/`; không chép, không vẽ lại nhân vật riêng cho một tập.
- Trang phục hoặc đạo cụ theo tập là lớp thêm vào, không sửa thiết kế gốc.
- Muốn đổi thiết kế: cần người dùng duyệt. `npm run validate` chặn đổi màu và chiều cao đã duyệt.

## Nguyên tắc nội dung — BẮT BUỘC cho mọi tập

1. Vui nhộn, tích cực, dễ hiểu; nhân vật đáng yêu; màu hài hòa; âm thanh sinh động.
2. Không có nội dung người lớn, bạo lực chân thực, hình ảnh đáng sợ quá mức, ngôn ngữ tục tĩu (kể cả cử chỉ, biểu tượng), tình tiết phản giáo dục.
3. Không có hành vi nguy hiểm mà trẻ dễ bắt chước.
4. Hài phải an toàn, mang tính tưởng tượng, không gây tổn thương thực tế: va chạm mềm, bật ra ngay, không ai đau, không ai bị bỏ mặc.
5. Tình bạn, chia sẻ, sáng tạo, hợp tác được lồng qua hành động. **Không giảng bài.**
6. Người gây rắc rối không ác ý, cùng tham gia sửa. Không chế giễu ngoại hình, cân nặng hay khiếm khuyết; không ai bị loại khỏi nhóm.

### Kiểm tra an toàn khi storyboard

| Tình huống | Quy tắc |
|---|---|
| Bếp, lò nướng | Đeo găng bếp; không lửa, không hơi bỏng; lò đã tắt |
| Dao, nĩa, dụng cụ | Đặt xuống trước khi chạy; không chĩa vào ai |
| Chạy, đuổi | Phóng đại kiểu hoạt hình; không cầu thang, đường xe, độ cao, nước sâu |
| Trượt, ngã | Đáp mềm, bật dậy ngay |
| Mắc kẹt | Chỉ ở thân/mông, không đầu cổ; thoát bằng tiếng "pop" |
| Dây, khăn, túi | Không quấn cổ, không trùm đầu |
| Điện, máy móc | Không chạm ổ điện; sửa máy khi đã dừng |
| Ăn uống | Không nhét đầy miệng, không nghẹn để gây cười |

Áp dụng sẵn cho S01E01: cảnh 1 BRUNO dùng găng bếp; cảnh 3 BRUNO đặt nĩa xuống trước khi lao theo bánh.

## Nhân vật

BRUNO (gấu, trung tâm), BIBI (sóc, gây rắc rối), KOKO (vịt, phản ứng hài), MIMI (thỏ, hòa giải), TORO (rùa, sửa chữa), PIPO (chim, bất ngờ), ZIPP (robot, cứu hộ quá tay). Chi tiết: `CHARACTER_BIBLE.md`.

## Định dạng tập

3–5 phút (mục tiêu 4), 1920×1080, 30 fps, H.264 + AAC 48 kHz. Mã `SxxExx`.
Nhịp: mở đầu yên bình → sự cố → leo thang → đảo ngược → cả nhóm hợp tác → kết có một cú hài cuối.

## Rủi ro tên (tra web sơ bộ, chưa tra cơ sở dữ liệu nhãn hiệu)

- **Chestnut Valley Pals:** một lượt tra không thấy phim hay series trùng tên. Không phải xác nhận là còn trống.
- **BRUNO (trung bình):** đã có kênh hoạt hình thiếu nhi [Bruno the Bear](https://www.youtube.com/@BrunotheBear-x2f). Tránh dùng "Bruno" đứng một mình hoặc "Bruno the Bear" làm tiêu đề.
- **PIPO (thấp):** đã dùng ở [hoạt hình ZAG](https://zagtoon.fandom.com/wiki/Pipo).
- **BIBI:** vẫn là tên trong hai kênh [Bibi Bum TV](https://www.youtube.com/@BibiBumTV), [Mundo BibiBum](https://www.youtube.com/channel/UC0QwMlWYmJ0b5HbheTYg6IQ); đổi tên series đã bỏ cặp "Bibi + Bum".
- Trước khi công bố: tra nhãn hiệu chính thức (WIPO, USPTO, EUIPO, Cục SHTT Việt Nam) cho tên series và 7 tên nhân vật.
