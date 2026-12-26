# Animation library

Mọi chuyển động là hàm của `t` (không state). Bảng dưới sinh từ code bằng `npm run catalog`; không sửa tay trong khối đó.

## Gọi trong scene (`scene()` của `src/story/director.js`)

```js
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
// cast: [{ who: "koko", x: [[0, 400]], watch: [[0, "car"]], face: "normal",
//          acts: [[2.0, 3.3, C.take()], [3.4, 4.1, C.squash(0.2)]] }],
// fx: [[2.4, "takeoff", "koko"]], smears: [["koko", 2.5, 2.8]], holds: [[3.4, 0.13]]
```

- Mỗi act là `[t0, t1, act]`: vào và ra êm, bắt đầu và kết thúc ở pose nghỉ, nên nối nhau được. `lift` cộng dồn, `sx/sy` nhân, tay đi theo cung.
- Tiếng của act, bước chân, tiếp đất, vỗ cánh tự sinh. Không khai báo lại trong `sfx`.
- Hiệu ứng cấp cảnh: `fx` = `takeoff skid land bump` (kèm tiếng, sống ≤ 0,7 s); `smears` ≤ 0,3 s; `holds` ≤ 0,2 s (hành động đứng, camera và bụi vẫn chạy, sau đó đuổi kịp).
- Scene không dùng hài thì hình không đổi.

## `motion: 3` (bật theo cảnh: `scene({ motion: 3, ... })`)

- **Chân** (`src/story/locomotion.js`): lịch bước lập một lần từ `x`/`y`; chân trụ giữ toạ độ world, chân vung đi theo cung tới chỗ đặt tiếp theo; chạy có pha bay; gối IK chiều dài cố định; hông hạ xuống thay vì kéo dài chân; dừng và quay tại chỗ thì bước chỉnh. Nhảy (`lift` từ act) thì chân rời đất theo thân.
- **Trạng thái chân** `scene.actor(id, t).locomotion`: `idle walk run sprint brake pivot`, suy từ đường đi; lấy đà, phanh, đổ người là trọng số liên tục, không có bước nhảy giữa trạng thái.
- **Ánh mắt**: mắt → đầu (trễ theo nhân vật) → thân; đổi `watch` kèm chớp mắt.
- **Chưa bật cho**: ZIPP (bánh xe), PIPO đang bay.
- **Thứ tự ưu tiên act**: act khai sau đè act khai trước trên đúng những khoá nó trả về.

## Danh mục

<!-- catalog:start -->
56 diễn xuất `A.*` (`src/story/acts.js`) và 6 hài `C.*` (`src/story/comedy.js`). Cột "Dùng" = số lần gọi trong các scene.

| ID | Nhóm | Ý nghĩa | Tham số | s | Mạnh | Nhân vật | Điều khiển | Tiếng tự sinh | Giới hạn | Dùng |
|---|---|---|---|---|---|---|---|---|---|---|
| `A.rumble` | Comedy | bụng réo, xoa bụng |  | 1.2 | 1 | bruno mimi toro | hands roll tilt look |  |  | 6 |
| `A.spin` | Comedy | xoay tại chỗ, chậm dần | `turns = 2` | 1.3 | 3 | tất cả | headYaw roll lift | n_whoosh |  | 3 |
| `A.peck` | Comedy | mổ liên hồi |  | 1.5 | 2 | pipo | beak tilt lean |  |  | 3 |
| `A.chirp` | Comedy | hót, dựng mào |  | 1 | 1 | pipo | beak crest |  |  | 3 |
| `A.mimic` | Comedy | nhại điệu bộ |  | 1.6 | 2 | pipo | beak hands tilt lift |  |  | 0 |
| `C.squash` | Comedy | va chạm mềm: bẹp rồi nảy về | `depth = 0.24, sound = "n_thud"` | 0.7 | 3 | tất cả | sx sy | n_thud | ≥ 0,5 s để hồi phục | 9 |
| `C.stretch` | Comedy | kéo giãn khi bật hoặc tăng tốc | `amount = 0.16` | 0.5 | 2 | tất cả | sx sy |  |  | 0 |
| `A.laugh` | Emotion | cười rung người |  | 1.5 | 2 | tất cả | sx sy lift tilt |  |  | 7 |
| `A.angry` | Emotion | giậm chân giận |  | 1.5 | 2 | tất cả | sx sy tilt lean feet puff |  |  | 4 |
| `A.fear` | Emotion | co lại, run |  | 1.2 | 2 | tất cả | sx sy tilt hands |  | dịu, không kéo dài | 1 |
| `A.cheer` | Emotion | giơ tay, nhảy reo |  | 1.6 | 3 | tất cả | hands lift sy sx |  |  | 5 |
| `A.scheme` | Emotion | xoa tay, nảy ý |  | 2 | 1 | bibi | hands tilt tail |  |  | 2 |
| `A.puff` | Emotion | phồng má thủ thế |  | 2 | 2 | bruno | puff hands |  |  | 1 |
| `A.yawn` | Emotion | ngáp, vươn vai |  | 2 | 1 | tất cả | hands tilt sy blink |  |  | 4 |
| `A.sleep` | Emotion | ngủ gật, thở chậm |  | 3 | 1 | tất cả | blink tilt sy sx |  |  | 0 |
| `A.think` | Emotion | gãi đầu nghĩ |  | 1.6 | 1 | tất cả | hands tilt |  |  | 3 |
| `A.clap` | Emotion | vỗ tay nhịp không đều |  | 2 | 2 | tất cả | hands sy | n_clap |  | 10 |
| `A.tail` | Emotion | đuôi dựng, cụp, cuộn | `swing, curl = 0` | 1.2 | 1 | bibi | tail tailCurl |  |  | 0 |
| `A.relief` | Emotion | thở phào, vai hạ, mỉm cười |  | 1.4 | 1 |  |  |  |  | 1 |
| `A.shy` | Emotion | xấu hổ: nhìn đi chỗ khác, mũi chân vẽ đất |  | 1.8 | 1 |  |  |  |  | 0 |
| `A.droop` | Emotion | thất vọng, mọi thứ rũ xuống | `depth = 1` | 1.6 | 1 |  |  |  |  | 1 |
| `A.fall` | Fall | ngã lộn rồi bật dậy ngay |  | 1.6 | 3 | tất cả | roll lift sx sy |  |  | 1 |
| `A.wings` | Flying | đặt trạng thái cánh | `state, lift = 0` | 1 | 1 | koko | hands spread bend lift |  |  | 1 |
| `A.flap` | Flying | vỗ cánh 3 nhịp/s |  | 1.1 | 2 | koko | hands spread bend hairs | n_flap |  | 4 |
| `A.pose` | Interaction | giữ một pose tùy chỉnh | `fragment` | 1 | 1 | tất cả | tilt |  |  | 16 |
| `A.hands` | Interaction | đưa hai tay tới vị trí cho trước | `goal` | 1 | 1 | tất cả | hands |  |  | 8 |
| `A.sniff` | Interaction | ngửa mũi hít |  | 1.4 | 1 | tất cả | tilt lift sy blink |  |  | 2 |
| `A.grab` | Interaction | vươn hai tay tới một điểm | `dx, y, spread = 30` | 1.6 | 1 | tất cả | hands |  |  | 1 |
| `A.press` | Interaction | bấm remote theo từng lần | `times` | 4 | 1 | bibi bruno mimi | hands look sy tilt | n_click | vẽ remote bằng drawPressing | 7 |
| `A.adjustGlasses` | Interaction | chỉnh kính |  | 1.6 | 1 | koko | hands spread bend tilt glasses | n_cloth n_tick |  | 7 |
| `A.sweep` | Interaction | quét nhà |  | 2.5 | 1 | koko | hands spread bend lean look | n_cloth | vẽ chổi trong `over` | 4 |
| `A.wrench` | Interaction | cầm cờ lê |  | 2 | 1 | toro | hold hands |  |  | 1 |
| `A.point` | Interaction | chỉ về một phía | `dx = 1` | 1.4 | 1 | tất cả | hands |  |  | 2 |
| `A.scan` | Interaction | quét tia |  | 1.6 | 1 | zipp | scan tilt |  |  | 2 |
| `A.extend` | Interaction | tay ống lồng vươn ra | `length = 250` | 2.5 | 2 | zipp | hands stretch antenna | n_servo |  | 3 |
| `A.nibble` | Interaction | gặm miếng nhỏ |  | 2 | 1 | tất cả | hands tilt sy |  | không nhét đầy miệng | 1 |
| `A.hug` | Interaction | ôm vào ngực |  | 2 | 1 | bruno | hands lean tilt puff |  |  | 1 |
| `A.toss` | Interaction | vung tay ném; đạo cụ `fall`/`fling` đúng lúc `at` | `side = 1, at = 0.45` | 0.9 | 2 | bruno bibi mimi toro | hands lean sy headYaw | n_whoosh |  | 0 |
| `A.catch` | Interaction | đưa hai tay đón, người lún theo sức nặng | `at = 0.5` | 1 | 2 | bruno bibi mimi toro zipp | hands sy sx look | n_cloth |  | 0 |
| `A.push` | Interaction | đẩy, hoặc `pull` để kéo, theo từng nhịp gắng | `side = 1, { pull = false, rate = 1.1 } = {}` | 2 | 2 |  |  |  |  | 0 |
| `A.sit` | Interaction | ngồi bệt, duỗi chân |  | 2 | 1 | tất cả | feet lift lean sy | n_thud |  | 0 |
| `A.jump` | Jump | nhún, bật, tiếp đất bẹp | `height = 120, air = 0.55` | 0.9 | 2 | tất cả | lift sx sy |  |  | 17 |
| `A.crouch` | Jump | hạ thấp thủ thế; `depth` 0..1 | `depth = 1` | 1.2 | 1 |  |  |  |  | 0 |
| `A.surprise` | Reaction | giật mình, nảy lên, giơ tay |  | 1.4 | 2 | tất cả | sx sy hands |  |  | 10 |
| `A.rub` | Reaction | dụi mắt không tin |  | 1.2 | 1 | tất cả | hands blink sy tilt | n_cloth |  | 1 |
| `A.blinks` | Reaction | chớp mắt ở mốc chọn (delayed reaction) | `...times` | 1.2 | 1 | tất cả | blink |  |  | 6 |
| `A.look` | Reaction | liếc và nghiêng đầu | `x, y = 0, tilt = 0` | 2 | 1 | tất cả | look tilt |  |  | 4 |
| `A.screen` | Reaction | hiện biểu tượng | `icon` | 1.6 | 1 | zipp | icon |  |  | 9 |
| `C.eyePop` | Reaction | nheo rồi mở to mắt | `amount = 1` | 0.9 | 2 | tất cả | eyePop | n_pop | ≤ 1,45× cỡ mắt khóa | 10 |
| `C.take` | Reaction | cartoon take: lấy đà, bật, mắt to, đáp | `height = 36` | 1.3 | 3 | tất cả | sx sy lift eyePop tilt hands | bruno_gasp bibi_gasp koko_gasp mimi_ooh toro_hum n_tweet n_alert | tối đa một cú mỗi beat | 3 |
| `C.doubleTake` | Reaction | nhìn, quay đi, giật lại |  | 1.6 | 2 | tất cả | headYaw look eyePop tilt | bruno_gasp bibi_gasp koko_gasp mimi_ooh toro_hum n_tweet n_alert | ≥ 1,5 s | 1 |
| `A.dizzy` | Recovery | choáng, mắt quay |  | 1.2 | 2 | tất cả | roll tilt look |  |  | 3 |
| `A.shake` | Recovery | lắc người |  | 1 | 2 | tất cả | roll sx |  |  | 4 |
| `A.pant` | Recovery | thở dốc rồi dịu dần, tay chống hông |  | 2 | 1 |  |  |  |  | 0 |
| `A.slip` | Recovery | trượt chân, quạt tay, giữ được thăng bằng |  | 1.1 | 2 | bruno bibi mimi toro | roll lean hands sy tilt | n_skid |  | 0 |
| `C.stagger` | Recovery | loạng choạng rồi đứng vững |  | 1.1 | 2 | tất cả | roll tilt look | n_step_soft |  | 0 |
| `A.windup` | Run | lấy đà sâu trước khi lao |  | 0.5 | 2 | tất cả | sy sx lean tilt |  |  | 6 |
| `A.wheel` | Run | quay bánh tại chỗ | `rate = 30` | 1.5 | 2 | zipp | spin antenna |  |  | 3 |
| `A.slide` | Slide | phanh, ngả ra sau |  | 1.2 | 2 | tất cả | lean sx sy feet hands |  |  | 2 |
| `A.lean` | Turn | ngả thân | `amount` | 1 | 1 | tất cả | lean |  |  | 0 |
| `A.headSpin` | Turn | quay đầu 360° | `turns = 1` | 0.8 | 2 | zipp | headYaw |  |  | 1 |
| `A.sneak` | Walk | nhón chân rón rén; đè lên lúc đi chậm |  | 2 | 1 | bruno bibi mimi toro | hands sy sx lean tilt |  |  | 1 |

### Tự động (không gọi)

| Nhóm | Cách điều khiển | Nhân vật |
|---|---|---|
| Idle | thở, chớp, đổi trọng tâm, đuôi/tai/mào riêng | mọi nhân vật |
| Walk / Run | `x` keyframe; đổi run theo tốc độ (`run`, `runAt`); tiếng bước tự sinh | mọi nhân vật (ZIPP lăn) |
| Turn | `yaw` bỏ trống thì quay theo hướng đi | mọi nhân vật |
| Flying | `air` keyframe, `perch`; 4 nhịp/s, tiếng cánh tự sinh | PIPO |
| Gaze | `watch: [[t, tên]]`, mắt trễ và ổn định | mọi nhân vật |
| Planted feet (`motion: 3`) | lịch bước từ `x`/`y`: chân trụ đứng yên trên đất, gối IK, bước chỉnh khi dừng và xoay tại chỗ | trừ ZIPP và PIPO đang bay |
| Gaze chain (`motion: 3`) | mắt trước, đầu sau theo `REACTION` từng nhân vật, thân sau cùng; chớp khi đổi chú ý; không có `watch` thì thỉnh thoảng liếc | trừ PIPO |
| Anticipation / Brake / Sprint (`motion: 3`) | nhún trước khi lao, hạ thân khi phanh, đổ người khi nước rút, nảy theo bước, bụi `step` khi chạy nhanh | nhân vật có chân |
| Body marks & gestures (`motion: 3`) | `A.*` chạm mốc mắt, miệng, má, đầu, ngực, bụng, hông; tay không tới thì đưa vai, cúi đầu; mỗi động tác một dáng. Xem `npm run poses` | tất cả |
| Follow-through | ngả theo gia tốc, nảy khi dừng, bụng/đuôi/tai trễ | mọi nhân vật |
<!-- catalog:end -->

## Lớp thấp (viết act mới)

`src/engine/anim.js`: `travel gait footsteps blinking ring window01 shotCamera step`. `src/assets/characters/act.js`: `idle locomote fly jump surprise laugh angry fear fall slide reach perform mix`. Tương tác đồ vật: lấy `hand(id, i)` trong `over` rồi vẽ đạo cụ tại đó.

## Lưu ý

- BIBI: tránh giữ `yaw` khoảng 0,25–0,35 rad (đuôi khuất sau thân); không xoay xuyên qua ±180°.
- Bước không trượt chỉ đúng khi tốc độ trong trần nhịp chân (đi 2, chạy 2,8 vòng/s).
- Kiểm liên tục: `npm run motion -- <ep>` liệt kê khung cần xem (nhanh có chủ ý cũng bị nêu).
