# Lỗi đã sửa và còn lại, 2026-12-26

Lỗi của đợt này. Các đợt trước: `quality/known-issues.json`.

| # | Trạng thái | Lỗi | Nguyên nhân gốc | Cách sửa | Phép kiểm canh |
|---|---|---|---|---|---|
| P01 | ĐÃ SỬA | Chuyển cảnh lá: PSNR 29,3 dB ở frame 1528 bản preview tập 1 | nén màu 4:2:0 mất chi tiết của lá nhỏ, nét; nén không mất dữ liệu cũng chỉ đạt 30,02 dB | lá to hơn, nhoè theo chuyển động (chỉ 2.5D), trôi liên tục qua lần cắt; ngưỡng 30 giữ nguyên | QA frames match source |
| P02 | ĐÃ SỬA | Bản dọc: vài tiếng nghe sai phía | vị trí tiếng tính theo khung ngang hoặc ghi pan cố định | `on` đặt tiếng theo nhân vật, đạo cụ, tính riêng từng khổ | contact-side; tests/premium |
| P03 | ĐÃ SỬA | Sách tập 3 rơi: 9 va chạm không khớp tiếng khai | tiếng dồn chung, không gắn với từng cuốn | nhóm `crash`: 5 tiếng cho 9 cú, mỗi tiếng ở giữa hai cú, xa nhất 0,68 frame; mốc của nhóm siết còn 1 frame | contact-unheard, contact-sound; QA đo trên AAC |
| P04 | ĐÃ SỬA | Hai va chạm khác nhau ở giây 18 của tập 1 dùng chung một tiếng | Bibi đâm chậu và Koko úp xô cùng gọi `thud1` | úp xô dùng tiếng xô | repeated-take |
| P05 | ĐÃ SỬA | Tiếng xoáy vào trễ 0,15–0,19 giây | khoảng lặng đầu file thu | `skip` khi phát, không sửa file gốc | QA contacts; npm run sounds |
| P06 | ĐÃ SỬA | `improve` có thể báo giữ một bản đã trả lại | kết luận và hành động tính ở hai nơi | một hàm `verdict`; hết giờ thì trả lại | tests/improve, tests/premium |
| P07 | ĐÃ SỬA | Hai lệnh QA, đo tốc độ hoặc test chạy cùng lúc xoá file của nhau | chung thư mục `cache/qa`, chung danh sách ghép | mỗi tiến trình một thư mục | tests/premium |
| P08 | ĐÃ SỬA | `audio` khổ dọc ghi đè WAV khổ ngang | tên file không có khổ | tên theo khổ | tests/premium |
| P09 | ĐÃ SỬA | `produce` để lại preview của phiên bản cũ | preview làm trước bước sửa | preview làm sau cùng, từ phiên bản đã đạt | produce |
| P10 | ĐÃ SỬA | Storyboard cuối vẽ bằng 2D dù tập là 2.5D | không truyền chế độ vẽ | vẽ đúng chế độ của tập | xem bảng |
| P11 | ĐÃ SỬA | Tiếng đã khai cho một cú nắm bị mất mà không báo | bộ kiểm chỉ xét các loại va chạm mạnh | đã khai tiếng thì phải nghe được | tests/props |
| P12 | CHỜ DUYỆT | S01E01: máy nhảy ở 74,0 và 165,7 giây, rung nhẹ, khớp quá giới hạn | keyframe máy của tập cũ | chỉ sửa trên bản ứng viên `episodes/s01e01-fix`; bản gốc giữ nguyên, chờ duyệt | camera-jump |
| P13 | CÒN | S01E01: nhân vật lệch chỗ qua nhiều lần cắt | dàn dựng gốc của tập | chưa sửa: phải dựng lại cảnh; còn 24 lỗi MEDIUM | seam-actor |
| P14 | CÒN | Đo thử: bộ kiểm chỉ thấy 102 trên 160 lỗi tạo sẵn | dời hoặc phóng máy vừa phải không làm mất chủ thể nên không bị coi là lỗi; rung, giật máy và trễ tiếng thấy đủ | chưa sửa; cần người xem bố cục | learn:evaluate, mục kinds |
| D12 | ĐÃ SỬA ở bản kế nhiệm | Demo chuyển động mất chủ thể khi xem dọc | demo chỉ dàn cho khung ngang | `motion-test-doc` sạch; bản đối chứng giữ nguyên | framing |
| D13 | ĐÃ SỬA ở bản kế nhiệm | Pipo biến dạng quá giới hạn trong demo | diễn của demo gốc | như trên | joint-limit |
| D14 | SKIPPED | NVENC không chạy | driver 572.76 có API 13.0, FFmpeg cần 13.1 | cập nhật driver lên 610 trở lên; tôi không tự làm | test NVENC |

## Bộ kiểm mới chạy trên bản cũ

Kịch bản cảnh cũ (commit `f582b00`) và mới, cùng engine mới, `npm run check`:

| Tập | Khổ | MEDIUM trước | MEDIUM sau |
|---|---|---|---|
| 1 | ngang | 2 | 0 |
| 1 | dọc | 2 | 0 |
| 2 | ngang | 0 | 0 |
| 2 | dọc | 0 | 0 |
| 3 | ngang | 9 | 0 |
| 3 | dọc | 9 | 0 |

Cả 22 mục là va chạm không có tiếng. CRITICAL, HIGH, LOW đều bằng 0 cả trước lẫn sau. INFO còn lại là chuyển động có chủ ý, mỗi mục ghi lý do.
