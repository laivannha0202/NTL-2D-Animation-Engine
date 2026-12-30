# Kiến trúc V4

```mermaid
flowchart LR
  T[Chủ đề] --> K{Khóa sản xuất}
  K -->|mở| B[brief]
  B --> R[research]
  R --> C[claims] --> F[facts]
  F --> O[outline] --> S[script]
  S --> I[images] --> SB[storyboard]
  S --> V[voice] --> A[align]
  SB --> TL[timeline]
  A --> TL
  TL --> SU[subtitles]
  TL --> SH[shots]
  SH --> FI[film mỗi khổ]
  V --> FI
  FI --> Q[check mỗi khổ]
  Q --> P[publish]
```

| Phần | Nơi |
|---|---|
| Các bước, tác vụ, chạy tiếp | `pipeline/orchestrator/{steps,dag,jobs,film,repair,publish}.mjs` |
| Khóa sản xuất, hợp đồng khổ, file và khóa tiến trình | `pipeline/{lock,contracts,files}.mjs` |
| Đồng hồ của phim | `pipeline/timeline.mjs` (mẫu 48 kHz nguyên, 1.600 mẫu mỗi frame) |
| Nghiên cứu, OMP, ảnh | `pipeline/{research,omp,assets}/` |
| Kiểm chứng, biên tập, schema | `pipeline/{factcheck,editorial,schemas}/` |
| Giọng, căn từ, phụ đề | `pipeline/{tts,alignment,subtitles}/` |
| Đồ họa | `src/graphics/`, vẽ bằng engine `src/engine/stage.js` sẵn có |
| Profile | `config/profiles/` |

## Quyết định

- **Dùng lại engine cũ.** Video kiến thức là một "episode" làm từ dữ liệu; cùng bộ dựng, trộn, mastering và QA với hoạt hình. Không có đường demo riêng cho bài thử.
- **Khóa nằm ở năm lớp:** lệnh, `produce`/`improve`, `render`, từng cảnh, và bộ mã hóa đếm frame. Không đọc được cấu hình thì coi là khóa.
- **Mỗi bước có khóa băm** từ đúng phần dữ liệu nó đọc và mã nó chạy. Đổi âm lượng không vẽ lại hình; đổi một câu chỉ đọc lại câu đó.
- **AI chỉ trả dữ liệu theo schema.** Đồ họa là component cố định; không có mã nào sinh từ AI hay Internet được chạy.
- **Không thêm npm dependency.** Python nằm ở môi trường riêng ngoài dự án.

Giao diện từng module: `CONTRACT.md`.
