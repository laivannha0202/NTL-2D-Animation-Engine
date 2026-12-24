// S01E01 storyboard: the single source for the animatic, shot list, timeline and boards.
// A shot: { dur, size, cam:[x,y,zoom], to?, actors:[[id, x, options]], props:[[name, x, y, options]],
// action (what happens), anim (animation notes), sfx, move (camera), out (transition) }.
// Actor options: to (moves there), run, yaw, face, act, pose, y, scale.
// World is 1920x1080, floor at y = 880.

const at = (id, x, o = {}) => [id, x, o];
const p = (name, x, y = 880, o = {}) => [name, x, y, o];
const table = p("table", 1120, 722);
const cakeOnTable = p("cakeCar", 885, 726);

export const EPISODE = { code: "S01E01", title: "The Runaway Cake", titleVi: "Chiếc bánh biết chạy", series: "Chestnut Valley Pals" };

export const SCENES = [
  {
    id: "s01", name: "Một buổi sáng yên bình", env: "kitchen", light: "Nắng sớm ấm, mềm", music: "morning", ambience: "garden",
    shots: [
      { env: "house", dur: 5, size: "Toàn cảnh", cam: [960, 540, 1], to: [940, 560, 1.18], actors: [], props: [], action: "Mặt trời mọc sau nhà BRUNO, chim hót.", anim: "Mặt trời lên, mây trôi, lá cây đung đưa.", move: "Dolly chậm vào nhà", sfx: ["pipo_tweet"], state: { dawn: [0.2, 1] }, in: "iris" },
      { dur: 4, size: "Trung cảnh", cam: [330, 640, 1.6], actors: [at("bruno", 330, { yaw: -0.6, face: "happy", pose: "mitts" })], props: [p("mitt", 250, 700), p("mitt", 400, 700)], state: { ovenOpen: 1, ovenGlow: 0.6 }, action: "BRUNO đeo găng bếp, mở cửa lò (đã tắt).", anim: "Lấy đà cúi người, mở cửa lò mềm.", sfx: ["oven_ding", "mechanical"] },
      { dur: 3, size: "Cận cảnh đặc tả", cam: [880, 640, 2.4], to: [880, 620, 2.7], actors: [], props: [table, p("cake", 880, 722)], action: "Chiếc bánh kem dâu hiện ra, lấp lánh.", anim: "Bánh rung nhẹ rồi đứng yên.", sfx: ["success"] },
      { dur: 3, size: "Cận cảnh phản ứng", cam: [720, 620, 2.2], actors: [at("bruno", 660, { yaw: 0.5, face: "happy", act: "sniff" })], props: [table, p("cake", 900, 722)], action: "BRUNO hít mùi bánh, mắt sáng; bụng réo.", anim: "Ngửa mũi, nhón chân; bụng rung.", sfx: ["bruno_yum", "stomach"] },
      { dur: 3, size: "Trung cảnh", cam: [860, 660, 1.5], actors: [at("bruno", 520, { to: 700, yaw: 0.9, face: "happy" })], props: [table, p("cake", 900, 722), p("plate", 900, 724)], action: "BRUNO bày đĩa, chuẩn bị bàn.", anim: "Đi nặng, bụng nảy.", sfx: ["clink"] },
    ],
  },
  {
    id: "s02", name: "Phát minh của BIBI", env: "kitchen", light: "Ban ngày, ấm", music: "sneaky", ambience: "kitchen",
    shots: [
      { dur: 6, size: "Toàn cảnh", cam: [960, 600, 1.15], actors: [at("bibi", 250, { to: 620, yaw: 1.2, face: "happy" }), at("bruno", -100, { to: -100 })], props: [table, p("car", 380, 880, { to: 1500 })], action: "BIBI vào bếp, lái thử xe mini chạy quanh.", anim: "BIBI bật nhảy theo xe, đuôi lắc.", move: "Lia theo xe", sfx: ["motor", "bibi_chirp"] },
      { dur: 4, size: "Trung cảnh", cam: [1600, 640, 1.6], actors: [at("bruno", 1620, { yaw: -0.2, face: "happy", pose: "cup" })], props: [p("cup", 1660, 760)], action: "BRUNO mải rót nước, không để ý; xe chạy ngang sau lưng.", anim: "BRUNO lắc lư theo nhạc.", sfx: ["motor", "bruno_hmm"] },
      { dur: 4, size: "Cận cảnh", cam: [600, 700, 2.4], actors: [at("bibi", 600, { yaw: 0.7, face: "smug", act: "idea" })], props: [], action: "BIBI nhìn bánh, nhướng một bên mày, xoa tay: có ý tưởng.", anim: "Một mày nhướng, tay xoa vòng, đuôi dựng.", sfx: ["zipp_done"] },
      { dur: 6, size: "Trung cảnh", cam: [860, 660, 1.6], actors: [at("bibi", 720, { yaw: 0.9, face: "smug", act: "reach" })], props: [table, p("cake", 885, 664, { to: 885, toY: 666 }), p("car", 885, 726)], action: "BIBI nâng đĩa bánh đặt lên xe mini.", anim: "Rón rén; bánh chao rồi yên.", sfx: ["clink", "squeak"] },
      { dur: 4, size: "Toàn cảnh", cam: [860, 640, 1.35], actors: [at("bibi", 720, { to: 345, run: true, yaw: -1.3, face: "happy" }), at("bruno", 1500, { to: 690, yaw: -0.9, face: "happy", pose: "fork" })], props: [table, cakeOnTable, p("counter", 170, 776, { front: true })], action: "BIBI nấp sau đảo bếp; BRUNO quay lại, cầm nĩa.", anim: "BIBI lao đi rồi thụt xuống; BRUNO ung dung.", sfx: ["whoosh", "step"] },
    ],
  },
  {
    id: "s03", name: "Chiếc bánh biết chạy", env: "kitchen", light: "Ban ngày, ấm", music: "sneaky → chase", ambience: "kitchen", built: "episodes/s01e01/scenes/s03-runaway.js",
    shots: [
      { dur: 4.2, size: "Trung cảnh đôi", cam: [730, 670, 1.72], to: [760, 670, 1.84], actors: [at("bibi", 345, { yaw: 0.55 }), at("bruno", 690, { yaw: 0.85, face: "happy", pose: "fork" })], props: [table, cakeOnTable, p("counter", 170, 776, { front: true })], action: "Bụng réo, BRUNO xoa bụng, nhún vui, vung nĩa lấy đà.", anim: "Anticipation lớn; BIBI ló lên từ sau đảo.", sfx: ["stomach", "bruno_yum", "stretch"] },
      { dur: 1, size: "Đặc tả", cam: [300, 725, 2.8], actors: [at("bibi", 345, { yaw: 0.55, face: "smug" })], props: [p("counter", 170, 776, { front: true }), p("remote", 400, 745)], action: "BIBI bấm nút.", anim: "Ngón ấn, nghiêng đầu.", sfx: ["click"] },
      { dur: 4.4, size: "Trung cảnh", cam: [790, 665, 1.74], actors: [at("bruno", 690, { yaw: 0.85, face: "surprised", pose: "fork" })], props: [table, p("cakeCar", 975, 726)], action: "Bánh lăn đi; nĩa hụt. BRUNO khựng, nhìn trái phải, rón rén lại.", anim: "Giữ hình phản ứng, hai lần chớp mắt.", sfx: ["motor", "surprise", "blink", "bruno_hmm"] },
      { dur: 1.8, size: "Trung cảnh rộng", cam: [880, 650, 1.65], actors: [at("bruno", 770, { yaw: 0.85, face: "panic", act: "surprise" })], props: [table, p("cakeCar", 975, 726, { to: 1150 })], action: "Bánh vọt xa hơn; BRUNO giật nảy.", anim: "Pop up, squash and stretch.", sfx: ["click", "motor", "boing", "bruno_gasp"] },
      { dur: 2.2, size: "Cận cảnh", cam: [800, 630, 2.4], actors: [at("bruno", 770, { yaw: 0.25, face: "tired", pose: "rub" })], props: [table, p("fork", 852, 720), p("cakeCar", 1150, 726)], action: "Đặt nĩa xuống, dụi mắt, nhìn lại không tin.", anim: "Dụi vòng tròn, chớp, trố mắt.", sfx: ["rub", "blink"] },
      { dur: 2.4, size: "Cận cảnh", cam: [310, 715, 2.5], actors: [at("bibi", 345, { yaw: 0.5, face: "happy", act: "laugh" })], props: [p("counter", 170, 776, { front: true })], action: "BIBI cố nhịn cười.", anim: "Che miệng, rung vai.", sfx: ["bibi_giggle"] },
      { dur: 3, size: "Trung cảnh", cam: [930, 665, 1.85], to: [960, 665, 1.95], actors: [at("bruno", 770, { yaw: 0.85, face: "angry", pose: "puff" })], props: [table, p("fork", 852, 720), p("cakeCar", 1150, 726)], action: "BRUNO phồng má, thủ thế; bánh lắc trêu.", anim: "Crouch sâu trước khi lao.", sfx: ["squeak", "bruno_grr", "click"] },
      { dur: 2, size: "Toàn cảnh", cam: [1100, 650, 1.45], to: [1420, 650, 1.45], actors: [at("bruno", 770, { to: 900, yaw: 0.85, face: "surprised" })], props: [table, p("cakeCar", 1150, 726, { to: 1650, toY: 905 })], action: "Xe rồ máy, phi khỏi bàn, đáp xuống sàn.", anim: "Bay cung, squash khi đáp.", move: "Lia theo bánh", sfx: ["motor", "whoosh", "land"] },
      { dur: 5, size: "Theo đuổi", cam: [1450, 660, 1.38], to: [1880, 660, 1.38], actors: [at("bruno", 960, { to: 1900, run: true, yaw: 1.3, face: "angry" }), at("bibi", 560, { to: 1300, run: true, yaw: 1.3, face: "happy" })], props: [table, p("cakeCar", 1650, 905, { to: 2250 })], action: "Rượt đuổi qua lại; BRUNO trượt thắng; BIBI chạy theo.", anim: "Bụng nảy, đuôi trễ nhịp.", move: "Tracking", sfx: ["step", "skid", "motor", "bibi_chirp", "whoosh"] },
    ],
  },
  {
    id: "s04", name: "Cuộc rượt đuổi trong nhà", env: "living", light: "Ban ngày, trong nhà", music: "chase", ambience: "indoor",
    shots: [
      { env: "kitchen", dur: 6, size: "Toàn cảnh", cam: [1000, 620, 1.15], actors: [at("bruno", 500, { to: 1500, run: true, yaw: 1.3, face: "panic" })], props: [table, p("chair", 1600, 880), p("cakeCar", 800, 905, { to: 1900 })], action: "Bánh chạy vòng quanh bàn; BRUNO quệt ghế, xoay một vòng.", anim: "Va nhẹ, xoay tít, không đau.", sfx: ["motor", "boing", "whoosh"] },
      { dur: 6, size: "Trung cảnh", cam: [700, 680, 1.5], actors: [at("bruno", 260, { to: 640, run: true, yaw: 1.3, face: "surprised" })], props: [p("cakeCar", 500, 905, { to: 900, small: 0.7 })], action: "Bánh chui qua gầm sofa.", anim: "BRUNO phanh, cúi sâu.", sfx: ["motor", "skid"] },
      { dur: 6, size: "Cận cảnh hài", cam: [700, 690, 1.8], actors: [at("bruno", 790, { yaw: 2.6, face: "tired", pose: "stuck", y: 900 })], props: [p("sofaFront", 480, 850, { front: true })], action: "BRUNO chui theo, chỉ kẹt phần mông; ngọ nguậy rồi bật ra 'pop'.", anim: "Đầu cổ không kẹt; bật ra mềm, cười được.", sfx: ["squeak", "pop", "bruno_hmm"] },
      { dur: 6, size: "Trung cảnh", cam: [1200, 660, 1.45], actors: [at("koko", 1250, { yaw: -0.5, face: "normal", act: "sweep" }), at("bibi", 720, { yaw: 0.6, face: "smug", act: "reach" })], props: [p("broom", 1180, 880), p("remote", 790, 760)], action: "KOKO đang quét dọn gọn gàng; BIBI vẫn điều khiển.", anim: "KOKO quét đều tăm tắp, chỉnh kính.", sfx: ["rub", "koko_quack"] },
      { dur: 6, size: "Cận cảnh phản ứng", cam: [1250, 560, 2], actors: [at("koko", 1250, { yaw: 0, face: "angry", act: "angry" })], props: [p("book", 1100, 880), p("book", 1400, 900), p("pot", 1500, 880)], action: "Phòng bừa bộn: KOKO đứng hình, rồi nổi giận, nhập cuộc.", anim: "Đứng hình 1 nhịp, xoè cánh, giậm chân.", sfx: ["koko_grumble"], out: "wipe" },
    ],
  },
  {
    id: "s05", name: "Mất điều khiển", env: "living", light: "Ban ngày", music: "sneaky → chase", ambience: "indoor",
    shots: [
      { dur: 4, size: "Cận cảnh", cam: [600, 700, 2], actors: [at("bibi", 600, { yaw: 0.4, face: "happy", act: "laugh" })], props: [p("remote", 660, 760)], action: "BIBI cười quá đà, tay cầm lỏng.", anim: "Cười rung cả đuôi.", sfx: ["bibi_giggle", "bibi_giggle"] },
      { dur: 4, size: "Trung cảnh", cam: [700, 560, 1.5], actors: [at("pipo", 1000, { to: 700, y: 640, act: "fly", face: "surprised", yaw: -1 }), at("bibi", 600, { yaw: 0.6 })], props: [p("remote", 660, 760)], action: "PIPO thấy nút sáng, bay tới.", anim: "Đầu nghiêng giật, cánh vỗ nhanh.", sfx: ["pipo_tweet"] },
      { dur: 4, size: "Trung cảnh", cam: [650, 560, 1.6], actors: [at("bibi", 600, { yaw: 0.6, face: "panic", act: "surprise" }), at("pipo", 680, { to: 1100, y: 560, act: "fly", face: "happy", yaw: 1 })], props: [p("remote", 690, 600, { to: 1110, toY: 520 })], action: "PIPO gắp mất bộ điều khiển; BIBI hoảng.", anim: "BIBI giật nảy, đuôi xù.", sfx: ["whoosh", "bibi_chirp"] },
      { dur: 4, size: "Đặc tả", cam: [1000, 480, 2.4], actors: [at("pipo", 1000, { y: 540, act: "fly", face: "happy" })], props: [p("remote", 1000, 570)], action: "PIPO mổ loạn các nút.", anim: "Mỏ mổ theo nhịp beep.", sfx: ["click", "zipp_beep", "click", "pipo_tweet"] },
      { env: "yard", dur: 6, size: "Toàn cảnh", cam: [960, 620, 1.1], actors: [at("bibi", -100, { to: 900, run: true, yaw: 1.3, face: "panic" }), at("bruno", -450, { to: 600, run: true, yaw: 1.3, face: "panic" }), at("koko", -800, { to: 250, run: true, yaw: 1.3, face: "angry" })], props: [p("cakeCar", 200, 905, { to: 2100 })], action: "Xe tăng tốc ra sân; BIBI, BRUNO, KOKO đuổi theo — BIBI giờ cũng là nạn nhân.", anim: "Ba kiểu chạy khác nhau.", sfx: ["motor", "whoosh", "step"] },
    ],
  },
  {
    id: "s06", name: "Hỗn loạn trong sân", env: "yard", light: "Trưa sáng, ngoài trời", music: "chase", ambience: "garden",
    shots: [
      { dur: 6, size: "Trung cảnh", cam: [900, 640, 1.4], actors: [at("mimi", 900, { yaw: -0.6, face: "surprised", act: "hop" })], props: [p("can", 800, 760, { pour: 1 }), p("cakeCar", 2000, 905, { to: 100 })], action: "MIMI đang tưới hoa thì bánh lao qua; MIMI nhảy tránh.", anim: "Nhảy thỏ nhẹ, tai bay theo.", sfx: ["motor", "mimi_ooh"] },
      { dur: 6, size: "Toàn cảnh", cam: [1000, 620, 1.2], actors: [at("bruno", 300, { to: 1700, run: true, yaw: 1.3, face: "happy" })], props: [p("sprinkler", 1000, 880)], action: "BRUNO chạy xuyên vòi phun, ướt nhẹp mà khoái.", anim: "Lắc người văng nước.", sfx: ["splash", "bruno_yum"] },
      { dur: 6, size: "Trung cảnh", cam: [1000, 660, 1.5], actors: [at("koko", 700, { to: 1200, face: "panic", act: "spin" })], props: [p("sprinkler", 650, 880)], action: "KOKO trượt trên cỏ ướt, xoay vòng rồi ngồi phịch mềm, bật dậy.", anim: "Cánh xoè giữ thăng bằng.", sfx: ["skid", "koko_quack", "land"] },
      { dur: 7, size: "Trung cảnh", cam: [1200, 660, 1.5], actors: [at("toro", 1200, { yaw: -0.3, face: "normal", pose: "wrench" })], props: [p("toolbox", 1330, 880), p("cakeCar", 1650, 905, { to: 700 })], action: "Bánh chạy vòng quanh TORO; TORO điềm tĩnh nhìn theo.", anim: "Chỉ đầu quay chậm, mắt lim dim.", sfx: ["motor", "toro_hum"] },
      { dur: 5, size: "Trung cảnh", cam: [800, 620, 1.5], actors: [at("pipo", 760, { to: 900, y: 600, act: "fly" }), at("bibi", 760, { yaw: 0.6, face: "confused", act: "reach" })], props: [p("remote", 780, 620, { to: 800, toY: 780 })], action: "PIPO thả bộ điều khiển; BIBI nhặt, bấm mãi xe không nghe.", anim: "Bấm liên hồi, lắc, nghe.", sfx: ["whistle_down", "click", "click"] },
    ],
  },
  {
    id: "s07", name: "Robot cứu hộ", env: "yard", light: "Ngoài trời", music: "chase", ambience: "garden",
    shots: [
      { env: "workshop", dur: 5, size: "Trung cảnh", cam: [1100, 660, 1.5], actors: [at("zipp", 1500, { to: 1100, yaw: -0.8, face: "happy" })], props: [], action: "ZIPP lăn ra khỏi xưởng.", anim: "Phanh gấp, ăng-ten rung.", sfx: ["zipp_beep", "motor"] },
      { dur: 5, size: "Đặc tả màn hình", cam: [760, 760, 2.6], actors: [at("zipp", 760, { yaw: 0.5, pose: "target" })], props: [p("cakeCar", 1050, 905)], action: "ZIPP quét bánh; màn hình hiện biểu tượng mục tiêu: 'thu hồi vật đang chạy'.", anim: "Tia quét, biểu tượng khoá.", sfx: ["zipp_scan", "zipp_done"] },
      { dur: 6, size: "Toàn cảnh", cam: [1000, 640, 1.25], actors: [at("zipp", 300, { to: 1400, run: true, yaw: 1.3, face: "angry" })], props: [p("cakeCar", 700, 905, { to: 1800 })], action: "ZIPP tăng tốc đuổi.", anim: "Đổ người, bánh xe quay tít.", move: "Tracking", sfx: ["motor", "whoosh"] },
      { dur: 6, size: "Trung cảnh", cam: [1100, 660, 1.3], actors: [at("zipp", 800, { yaw: 1.2, face: "happy", pose: "extend" }), at("bruno", 250, { yaw: 0.7, face: "happy" }), at("bibi", 450, { yaw: 0.6, face: "happy" }), at("koko", 620, { yaw: 0.5, face: "happy" })], props: [p("cakeCar", 1150, 905, { to: 1300 })], action: "Tay ZIPP duỗi dài sắp chộp; cả ba tưởng đã cứu được.", anim: "Tay kéo dài từ từ, mọi người nhón chân.", sfx: ["mechanical", "success"] },
      { dur: 3, size: "Trung cảnh", cam: [1300, 660, 1.6], actors: [at("zipp", 900, { yaw: 1.2, face: "surprised", pose: "extend" })], props: [p("cakeCar", 1250, 905, { to: 1900 })], action: "ZIPP chạm phải đuôi xe, đẩy nó chạy nhanh hơn.", anim: "Cú đẩy, xe bật lên.", sfx: ["pop", "motor", "zipp_boop"] },
      { dur: 3, size: "Toàn cảnh đứng hình", cam: [960, 640, 1.2], actors: [at("zipp", 900, { face: "confused" }), at("bruno", 300, { face: "surprised" }), at("bibi", 520, { face: "surprised", yaw: 0.6 }), at("koko", 1350, { face: "surprised" })], props: [], action: "Tất cả đứng hình một nhịp... rồi lại đuổi.", anim: "Giữ hình, chỉ chớp mắt.", sfx: ["blink", "blink"], out: "wipe" },
    ],
  },
  {
    id: "s08", name: "Kế hoạch cuối cùng", env: "yard", light: "Chiều vàng nhẹ", music: "sneaky → chase", ambience: "garden",
    shots: [
      { dur: 5, size: "Cận cảnh", cam: [700, 700, 2.2], actors: [at("toro", 700, { yaw: 0.3, face: "confused", act: "reach" })], props: [p("remote", 790, 780), p("toolbox", 920, 880)], action: "TORO soi bộ điều khiển, thấy nút bị kẹt.", anim: "Gãi đầu, gõ nhẹ bằng tua vít.", sfx: ["toro_hum", "click", "clink"] },
      { dur: 4, size: "Trung cảnh", cam: [900, 660, 1.5], actors: [at("mimi", 800, { yaw: 0.8, face: "happy", act: "point" })], props: [p("partyTable", 1300, 760, { cloth: "#f59ab0" })], action: "MIMI chỉ vào khăn trải bàn.", anim: "Tai dựng, tay chỉ.", sfx: ["mimi_ooh"] },
      { dur: 5, size: "Toàn cảnh", cam: [960, 640, 1.2], actors: [at("bruno", 620, { yaw: 1.3, face: "angry", act: "reach" }), at("koko", 1150, { yaw: -1.3, face: "angry", act: "reach" }), at("mimi", 330, { face: "happy", act: "hop" })], props: [p("cloth", 885, 700, { w: 330 })], action: "Cả nhóm hiểu ý: BRUNO và KOKO căng hai đầu khăn.", anim: "Khăn võng, căng dần.", sfx: ["stretch", "bruno_hmm", "koko_quack"] },
      { dur: 6, size: "Toàn cảnh", cam: [960, 620, 1.1], actors: [at("bibi", 1500, { yaw: -0.8, face: "smug", act: "reach" }), at("zipp", 200, { yaw: 0.9, pose: "extend" }), at("pipo", 960, { y: 320, act: "fly" })], props: [p("cakeCar", -100, 905, { to: 700 })], action: "BIBI dẫn xe, ZIPP tạo đường dẫn, PIPO canh trên cao.", anim: "Phối hợp theo nhịp beep–chíp.", sfx: ["zipp_beep", "pipo_tweet", "motor"] },
      { dur: 6, size: "Trung cảnh chậm", cam: [885, 560, 1.5], to: [885, 480, 1.7], actors: [at("bruno", 620, { yaw: 1.3, face: "surprised", act: "reach" }), at("koko", 1150, { yaw: -1.3, face: "surprised", act: "reach" })], props: [p("cloth", 885, 700, { w: 330 }), p("cake", 885, 700, { toY: 360 })], action: "Xe chui vào khăn, bánh bật bay lên, chậm lại giữa trời.", anim: "Slow motion: bánh xoay nhẹ, mắt mọi người dõi theo.", sfx: ["boing", "whoosh", "stars"] },
    ],
  },
  {
    id: "s09", name: "Cú hạ cánh bất ngờ", env: "yard", light: "Chiều vàng", music: "morning", ambience: "garden",
    shots: [
      { dur: 4, size: "Trung cảnh", cam: [900, 620, 1.3], actors: [at("bruno", 500, { face: "surprised", pose: "lookUp" }), at("bibi", 750, { face: "surprised", yaw: 0.6 }), at("koko", 980, { face: "surprised" }), at("mimi", 1200, { face: "surprised" }), at("toro", 1420, { face: "surprised" })], props: [], action: "Mọi người cùng ngước nhìn.", anim: "Đầu ngửa lệch nhịp nhau.", sfx: ["whistle_down"] },
      { dur: 4, size: "Cận cảnh", cam: [700, 620, 1.9], actors: [at("bruno", 700, { face: "happy", pose: "arms" })], props: [p("cake", 900, 250, { toY: 560 })], action: "BRUNO dang tay... bánh rơi lệch qua.", anim: "Loạng choạng theo bánh.", sfx: ["whistle"] },
      { dur: 4, size: "Trung cảnh", cam: [1100, 640, 1.6], actors: [at("bruno", 750, { face: "surprised", yaw: 0.7 })], props: [p("partyTable", 1100, 740, { cloth: null }), p("cake", 1100, 400, { toY: 740 }), p("bush", 1800, 900), p("car", 1400, 905, { to: 1780 })], action: "Bánh đáp nguyên vẹn xuống bàn tiệc; xe chạy thẳng vào bụi cây.", anim: "Bánh nảy một nhịp; bụi rung.", sfx: ["land", "success", "leaves"] },
      { dur: 4, size: "Trung cảnh", cam: [900, 640, 1.4], actors: [at("bruno", 600, { face: "happy" }), at("bibi", 850, { face: "tired", yaw: 0.6 }), at("koko", 1100, { face: "tired" }), at("mimi", 1300, { face: "happy" })], props: [], action: "Cả nhóm thở phào; BRUNO mỉm cười.", anim: "Vai rũ xuống cùng lúc.", sfx: ["bruno_hmm", "mimi_ooh"] },
    ],
  },
  {
    id: "s10", name: "Chia bánh", env: "yard", light: "Hoàng hôn ấm", music: "party", ambience: "garden",
    shots: [
      { dur: 4, size: "Toàn cảnh", cam: [960, 640, 1.2], actors: [at("bruno", 360, { face: "happy", act: "reach" }), at("bibi", 600, { face: "happy", yaw: 0.6 }), at("koko", 800, { face: "happy" }), at("mimi", 1020, { face: "happy" }), at("toro", 1220, { face: "happy" }), at("pipo", 1400, { y: 700, face: "happy" }), at("zipp", 1560, { face: "happy" })], props: [p("partyTable", 960, 760, { width: 1350, cloth: "#f59ab0", front: true }), p("slices", 960, 760, { front: true, count: 7, span: 1200 })], action: "BRUNO chia bánh cho tất cả; bảy người quây quần.", anim: "Đĩa được chuyền tay.", sfx: ["clink", "clink", "success"] },
      { dur: 3, size: "Cận cảnh", cam: [560, 640, 2], actors: [at("bruno", 560, { face: "happy" })], props: [p("slice", 700, 700)], action: "BRUNO sắp ăn phần của mình.", anim: "Liếm môi, mắt híp.", sfx: ["bruno_yum"] },
      { dur: 3, size: "Trung cảnh", cam: [900, 660, 1.6], actors: [at("zipp", 1150, { yaw: -0.9, face: "happy", pose: "extend" }), at("bruno", 620, { face: "surprised", yaw: 0.8 })], props: [p("car", 900, 880, { to: 800 })], action: "ZIPP hào hứng đưa ra một chiếc đĩa tự động khác.", anim: "Đĩa bánh xe lăn tới.", sfx: ["zipp_done", "motor"] },
      { dur: 3, size: "Cận cảnh", cam: [620, 640, 2], actors: [at("bruno", 620, { face: "panic", pose: "hug" })], props: [], action: "BRUNO ôm chặt phần bánh.", anim: "Giật mình, co người quanh đĩa.", sfx: ["boing", "bruno_gasp"] },
      { dur: 2, size: "Toàn cảnh đứng hình", cam: [960, 640, 1.2], actors: [at("bruno", 360, { face: "happy" }), at("bibi", 600, { face: "happy", yaw: 0.6, act: "laugh" }), at("koko", 800, { face: "happy" }), at("mimi", 1020, { face: "happy" }), at("toro", 1220, { face: "happy" }), at("pipo", 1400, { y: 700, face: "happy" }), at("zipp", 1560, { face: "happy" })], props: [p("partyTable", 960, 760, { width: 1350, cloth: "#f59ab0", front: true }), p("slices", 960, 760, { front: true, count: 7, span: 1200 })], action: "BIBI bật cười, cả nhóm cười; đứng hình.", anim: "Freeze frame ở nhịp cười cao nhất (nhạc vẫn chạy).", sfx: ["bibi_giggle", "laugh"] },
    ],
  },
  {
    id: "s11", name: "End card", env: "yard", light: "Hoàng hôn", music: "party", ambience: "garden",
    shots: [
      { dur: 5, size: "Bảng tên", cam: [960, 540, 1], actors: [], props: [p("logo", 960, 460)], action: "Logo Chestnut Valley Pals, nhạc kết, mờ dần.", anim: "Logo nảy vào.", sfx: ["success"], out: "fade" },
    ],
  },
];

// Flat list with ids and absolute times.
export function timeline() {
  let clock = 0;
  return SCENES.flatMap((scene) => {
    let local = 0;
    return scene.shots.map((shot, i) => {
      const entry = { ...shot, id: `${scene.id}-${String(i + 1).padStart(2, "0")}`, scene: scene.id, env: shot.env ?? scene.env, light: scene.light, local: round(local), start: round(clock), end: round(clock + shot.dur) };
      local += shot.dur;
      clock += shot.dur;
      return entry;
    });
  });
}

function round(v) {
  return Math.round(v * 1000) / 1000;
}
