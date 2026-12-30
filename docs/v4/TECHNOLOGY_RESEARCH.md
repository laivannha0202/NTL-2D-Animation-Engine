# Nghiên cứu công nghệ V4

Kiểm tra ngày 29/12/2026. Phiên bản lấy từ GitHub API, npm, PyPI; giấy phép đọc từ repo hoặc trang chính thức. **RAM/VRAM của các thư viện chưa đo trên máy này** (không cài thì không đo).

Máy: i9-8950HK 6C/12T (không VNNI), 62 GB RAM, Quadro P2000 Mobile (GP107, Pascal, compute capability 6.1) lúc nghiên cứu dùng `nouveau`; sau đó đã cài driver 580.196.11 (xem `PERFORMANCE_REPORT.md`); Intel UHD 630. FFmpeg đang cài 6.1.1 (bản mới nhất trên ffmpeg.org: 9.1).

## Đang dùng, giữ nguyên

| Thành phần | Trạng thái | Giấy phép | Ghi chú |
|---|---|---|---|
| Engine Canvas của repo | giữ | của dự án | xác định, chạy offline, đã có rig, camera, khung dọc |
| FFmpeg | giữ 6.1.1 | bản Ubuntu biên dịch `--enable-gpl` | dùng ngoài tiến trình; đã có libass, rubberband, x264 |
| VieNeu-TTS v3 Turbo, ONNX CPU | giữ (`vieneu` 3.9.2) | Apache-2.0 | README: CPU mặc định ONNX, không cần torch; int8 cần VNNI nên máy này dùng fp32 (README ghi RTF 0,55–0,62 trên máy của tác giả, không phải máy này) |
| faster-whisper (căn thời gian) | giữ 1.2.1 (CTranslate2 4.9.5) | MIT | chạy CPU |
| Natural Earth | giữ | phạm vi công cộng (trang Terms of Use) | bản đồ, không cần dịch vụ ô bản đồ |
| Be Vietnam Pro | giữ | SIL OFL | font đóng gói cùng dự án |

## Ứng viên

| Dự án | Phiên bản | Giấy phép | Offline | Quyết định và lý do |
|---|---|---|---|---|
| oh-my-pi (OMP) | 19.8.16 (đúng bản đang cài) | MIT | không (gọi model) | **Dùng** cho phần ngữ nghĩa và `web_search`, qua `pipeline/omp/adapter.mjs` |
| pypdf | 7.4.2 | BSD-3-Clause | có | **Dùng, dự phòng**: venv riêng `pdf-venv` (4,2 MB đo được) khi máy không có `pdftotext` |
| poppler `pdftotext` | theo hệ điều hành | GPL | có | **Dùng nếu có sẵn**, gọi như tiến trình ngoài, không phân phối kèm |
| lottie-web | 5.13.0 (repo cập nhật lần cuối 09/2025) | MIT | có | Không: chuyển động đã vẽ bằng code; thêm định dạng và runtime thứ hai |
| PixiJS | 8.24.0 | MIT | có | Không: WebGL làm kết quả phụ thuộc GPU/driver, Canvas hiện tại đủ cho 2.5D |
| three.js | r188 (0.188.0) | MIT | có | Không: 3D thật ngoài nhu cầu 2.5D, cùng rủi ro GPU |
| D3 | 7.9.2 | ISC | có | Không: các biểu đồ cần thiết tự vẽ trên Canvas, giữ quy tắc không thêm npm |
| Apache ECharts | 6.1.0 | Apache-2.0 | có | Không: hoạt ảnh theo đồng hồ riêng, khó xác định theo frame |
| MapLibre GL JS | 6.23.1 | BSD-3-Clause | cần ô bản đồ | Không: cần WebGL và dữ liệu ô; Natural Earth đủ cho bản đồ giải thích |
| deck.gl | 10.0.0 | MIT | cần WebGL | Không: cho dữ liệu địa lý khối lượng lớn, chưa có nhu cầu |
| GSAP | 3.15.1 | "Standard no charge" (không phải mã nguồn mở; cấm dùng trong công cụ dựng hoạt ảnh không cần code cạnh tranh với Webflow; điều khoản hạn chế khi người dùng cuối bị thu phí) | có | Không: engine đã có easing và timeline; tránh ràng buộc giấy phép |
| Motion Canvas | 3.17.2 (phát hành 12/2024) | MIT | có | Không: sẽ thành engine thứ hai |
| Remotion | 4.0.552 | giấy phép riêng: miễn phí cho cá nhân, tổ chức vì lợi nhuận tối đa 3 nhân viên, phi lợi nhuận; lớn hơn phải mua | có | Không: đổi sang React và ràng buộc thương mại |
| ONNX Runtime | 1.32.0 | MIT | có | Bản CPU đã nằm trong môi trường TTS. Không thêm bản GPU (xem Pascal) |
| openai/whisper | v20250625 | MIT | có | Không: faster-whisper đã làm việc này, không cần PyTorch |
| libass | 0.17.5 | ISC | có | Có sẵn trong FFmpeg nếu cần ghi phụ đề lên hình; phụ đề V4 vẽ trong engine |
| Rubber Band | v4.0.0 | GPL-2.0 (hoặc giấy phép thương mại) | có | Không nhúng mã; chỉ qua bộ lọc `rubberband` của FFmpeg có sẵn nếu cần |
| Netflix VMAF | 3.2.1 | BSD-2-Clause-Patent | có | Không: cần video tham chiếu; QA của ta kiểm lỗi nội dung, không phải độ méo mã hóa |

Nguồn: [remotion LICENSE](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md), [GSAP license](https://gsap.com/community/standard-license/), [MapLibre LICENSE](https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt), [VMAF LICENSE](https://github.com/Netflix/vmaf/blob/master/LICENSE), [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS), [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/).

## GPU Pascal (compute capability 6.1)

| Nền tảng | Tình trạng theo nguồn chính thức |
|---|---|
| PyTorch 2.8+ bản CUDA 12.8/12.9 | đã bỏ sm50–sm60 ([ghi chú phát hành 2.8.0](https://github.com/pytorch/pytorch/releases/tag/v2.8.0)); dùng bản CUDA 12.6 |
| PyTorch 2.14 | bản cuối còn wheel CUDA 12.x; từ 2.15 Pascal chỉ còn cách tự biên dịch ([thông báo](https://dev-discuss.pytorch.org/t/notice-cuda-12-6-wheels-will-no-longer-be-published-from-pytorch-2-15-drops-maxwell-pascal-volta/3432)). PyPI hiện là 2.16.0 |
| CUDA 13 | không hỗ trợ dưới Turing (cùng thông báo trên) |
| ONNX Runtime ≥ 1.27 | gói `onnxruntime-gpu` mặc định dùng CUDA 13.0; bản CUDA 12.8 phát hành riêng ([tài liệu CUDA EP](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html)) |

Hệ quả: GPU trên Windows chỉ khả thi với `torch ≤ 2.14 +cu126` (hoặc ONNX Runtime CUDA 12.x). **Chưa kiểm chứng** wheel CUDA 12.8 của ONNX Runtime có kernel cho sm61 hay không, và chưa chạy thử gì trên P2000. Mặc định vẫn là CPU.

## Hai video tham khảo

| | [uTL7aZtgaBg](https://www.youtube.com/watch?v=uTL7aZtgaBg) | [q7fKeP6S6Ds](https://www.youtube.com/watch?v=q7fKeP6S6Ds) |
|---|---|---|
| Tiêu đề | Bất động sản sụp đổ, Trung Quốc phải trả giá thế nào? | Sức Mạnh Của Claude? |
| Kênh | KIẾN THỨC THÚ VỊ Official | Đất |
| Ảnh bìa (đã xem) | nền đen, câu hỏi hai dòng rất lớn vàng và trắng, dải nhãn kênh dọc | nền tối chấm bi, khối chữ dạng thẻ có bóng cứng, một màu nhấn, nhân vật dẫn chuyện, hàng biểu tượng công cụ |
| Mô tả, phụ đề, thời lượng | không lấy được | không lấy được |

Giới hạn: trang xem yêu cầu đăng nhập ("xác nhận bạn không phải là robot"), không vượt. Chỉ có tiêu đề, tên kênh (oEmbed) và ảnh bìa. **Chưa xem, chưa nghe video nào**, nên không có nhận xét về nhịp, chuyển cảnh, biểu đồ hay giọng đọc.

Rút ra về phương pháp (từ tiêu đề và ảnh bìa): mở bằng một câu hỏi cụ thể; chữ lớn, tương phản mạnh, ít màu; thông tin gom theo thẻ. Không sao chép bố cục, nhân vật, logo hay nhận diện của hai kênh.
