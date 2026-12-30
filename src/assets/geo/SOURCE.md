# Dữ liệu bản đồ

- Nguồn: Natural Earth, kho `nvkelso/natural-earth-vector`, commit `ca96624a56bd078437bca8184e78163e5039ad19`.
- Tệp: `geojson/ne_110m_admin_0_countries.geojson` (sha256 `6866c877d39cba9c357620878839b336d569f8c662d3cfab4cb1dbe2d39c977f`), `geojson/ne_50m_admin_0_countries.geojson` (sha256 `3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb`; chỉ lấy các nước không có ở 1:110m).
- Giấy phép: public domain (LICENSE.md của kho: "Everything here is public domain"). Ghi công tùy chọn: "Made with Natural Earth".
- Tạo lại: `node src/graphics/build/geo.mjs <110m> <50m>` → `world.json` (tọa độ làm tròn 0,01°; `bbox` là của mảnh lớn nhất).
- Đường biên là của Natural Earth, không phải phán quyết của dự án. Vùng tranh chấp: `disputed.json`, luôn cần người duyệt.
