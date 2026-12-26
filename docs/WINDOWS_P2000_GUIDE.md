# Chạy trên Windows, i9-8950HK và Quadro P2000

```powershell
cd "D:\Phim hoạt hình 2d"
powershell -ExecutionPolicy Bypass -File scripts\produce-all.ps1
```

Script kiểm Node, Chrome, FFmpeg, encoder và ổ đĩa, dựng lần lượt ba tập, QA, rồi in vị trí file. Khoảng 27 phút khi dựng mới hoàn toàn. Mã thoát: 0 đạt, 1 có tập chưa đạt, 2 thiếu công cụ hoặc ổ đĩa.

| Muốn | Thêm |
|---|---|
| Một tập | `-Episodes tap-02` |
| Dựng lại từ đầu | `-Fresh` |
| Nhanh hơn | `-Quality balanced` |
| Đòi nhiều ổ trống hơn | `-MinFreeGB 20` |

**Bị ngắt:** chạy lại cùng lệnh. Tập xong được bỏ qua, cảnh xong được giữ. Nhật ký: `output/logs/`, `output/produce-all.log`.

## P2000 làm được gì

Hình vẽ trên CPU; mã hoá bằng Intel QuickSync (`h264_qsv`), không được thì `libx264`. P2000 gần như rảnh khi render (trung bình 4%). NVENC cần driver 610 trở lên, máy đang có 572.76; `npm run doctor` cho biết khi nào dùng được. Trước khi cập nhật, kiểm trên trang NVIDIA rằng nhánh driver đó còn hỗ trợ P2000. Không cập nhật cũng không sao: QuickSync đang đạt QA.

## Máy chậm hoặc nóng

- 6 worker là nhanh nhất trên máy này; 8 worker chậm hơn. Dùng máy khi render: `npm run render -- tap-01 --workers 3`.
- RAM thiếu thì số worker tự giảm.
- Đo lại: `npm run bench -- tap-01`.
