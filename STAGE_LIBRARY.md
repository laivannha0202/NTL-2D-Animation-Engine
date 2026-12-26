# Stage library

Bối cảnh, ánh sáng, thời tiết, máy quay, chuyển cảnh và tính năng 2.5D dùng được trong `scene()`. Bảng sinh từ code bằng `npm run catalog`; không sửa tay trong khối đó. Cách dùng: `docs/PRODUCTION_2_5D.md`.

<!-- catalog:start -->
| Bối cảnh | Tên | Mặt để đặt đồ (y) | Ngoài trời |
|---|---|---|---|
| `house` | Nhà BRUNO | floor 880, step 862 | có |
| `kitchen` | Nhà bếp | floor 880, counter 690 |  |
| `living` | Phòng khách | floor 880, sofa 742, tv 710 |  |
| `yard` | Sân vườn | floor 880, bench 738 | có |
| `workshop` | Xưởng phát minh | floor 880, bench 640 |  |

| `look` | Bóng đổ (hướng, dài) | Tia nắng | Bóng lá |
|---|---|---|---|
| `summerMorning` | phải, 0.5 | 0.5 | 0.16 |
| `summerNoon` | phải, 0.2 | 0.25 | 0.2 |
| `summerAfternoon` | trái, 0.6 | 0.5 | 0.16 |
| `goldenHour` | trái, 1 | 0.7 | 0.16 |
| `cloudyDay` | không | 0 | 0.05 |
| `indoorDaylight` | phải, 0.28 | 0.6 | 0.16 |
| `indoorWarm` | phải, 0.25 | 0.15 | 0.16 |
| `evening` | trái, 0.9 | 0.2 | 0.16 |
| `night` | phải, 0.4 | 0 | 0 |

| `weather` | Bảng màu | Gió |
|---|---|---|
| `sunny` | theo `look` | theo `wind` |
| `cloudy` | `cloudyDay` | theo `wind` |
| `wind` | theo `look` | 1.9 |
| `lightRain` | `cloudyDay` | 0.7 |
| `afterRain` | `summerMorning` | 0.6 |
| `sunset` | `goldenHour` | theo `wind` |
| `night` | `night` | theo `wind` |

Cỡ cảnh: `establishing` `wide` `medium` `overShoulder` `closeUp` `reaction` `insert` `extremeCloseUp`. Chuyển động máy: `hold` `pan` `tilt` `dolly` `pushIn` `pullOut` `reveal` `track`, và `rig: { dead, lead, damp, speed }` cho máy bám có trọng lượng.

Chuyển cảnh: `iris` `wipe` `fade` `leaves` `whip` `dissolve` `pass`. Mood nhạc: `morning` `sneaky` `chase` `party` `suspense` `warm` `oops`. Trạng thái thân (`support`): `planted` `walking` `airborne` `seated` `sleeping` `dangling` `carried` `falling` `resting`.

| Tính năng 2.5D (`render`) | preview | balanced | high |
|---|---|---|---|
| `parallax` | 0.4 | 0.4 | 0.4 |
| `ground` | 1 | 1 | 1 |
| `shadows` | true | true | true |
| `contact` | true | true | true |
| `occlusion` | true | true | true |
| `light` | true | true | true |
| `rim` | 0 | 0.55 | 0.65 |
| `focus` | 0 | 1 | 1 |
| `haze` | true | true | true |
| `air` | 1 | 1 | 1 |
| `particles` | 0.4 | 1 | 1.4 |
| `reflections` | false | true | true |
| `mask` | 0.2 | 0.25 | 0.4 |
| `buffer` | 0.5 | 0.5 | 0.7 |
<!-- catalog:end -->
