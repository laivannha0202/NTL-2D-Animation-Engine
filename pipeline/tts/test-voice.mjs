// T07: at least twenty independent technical sentences, really synthesised, then heard back by the
// recogniser. Writes quality/v4/tts-20.json and the WAV files for a person to listen to.
import { copyFileSync, mkdirSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { compareHeard, openRecognizer } from "../alignment/index.mjs";
import { ROOT } from "../env.mjs";
import { writeJson } from "../learning/history.mjs";
import { loadProfile, openNarrator } from "./index.mjs";
import { f0Median } from "./validate.mjs";
import { readWav } from "./wav.mjs";

export const TEST_SENTENCES = [
  ["thanh điệu", "Ba má mả mã mạ, sáu thanh điệu phải được đọc rõ ràng."],
  ["thanh điệu", "Người thợ sửa cũ kỹ đã để lại những dấu vết khó hiểu."],
  ["khẳng định", "Đại dương hấp thụ phần lớn lượng nhiệt dư thừa của Trái Đất."],
  ["câu hỏi", "Bạn có biết vì sao bầu trời lại có màu xanh không?"],
  ["cảm thán", "Thật không ngờ, chỉ một thay đổi nhỏ lại tạo ra khác biệt lớn!"],
  ["số nguyên", "Thành phố này có 1.205.000 người sinh sống."],
  ["số thập phân", "Nhiệt độ trung bình đã tăng 1,45 °C so với thời kỳ tiền công nghiệp."],
  ["phần trăm", "Tỷ lệ này tăng từ 12,5% lên 15%, tức thêm 2,5 điểm phần trăm."],
  ["tiền tệ", "Tổng vốn đầu tư lên tới 3,7 nghìn tỷ USD."],
  ["tiền tệ", "Dự án cần khoảng 1.250 tỷ đồng để hoàn thành."],
  ["ngày tháng", "Ngày 2/9/1945 là một mốc lịch sử quan trọng."],
  ["thời gian", "Chuyến tàu khởi hành lúc 14h30 và đến nơi sau 45 phút."],
  ["năm và khoảng", "Giai đoạn 2010-2025, sản lượng điện mặt trời tăng rất nhanh."],
  ["đơn vị đo", "Âm thanh truyền trong không khí khoảng 340 m/s."],
  ["viết tắt", "GDP, FDI và CPI là ba chỉ số kinh tế thường gặp."],
  ["tổ chức", "ASEAN, NATO và Liên Hợp Quốc là các tổ chức quốc tế."],
  ["tên riêng", "Singapore và Trung Quốc là hai đối tác thương mại lớn."],
  ["tiếng Anh xen", "Công nghệ AI của NVIDIA đang thay đổi các data center."],
  ["dấu câu", "Có ba bước: thu thập, kiểm tra; sau đó mới công bố (nếu đủ nguồn)."],
  ["thế kỷ", "Đến thế kỷ XXI, internet đã kết nối hơn 5 tỷ người."],
  ["câu dài nhiều nhịp", "Khi mực nước biển dâng lên, những vùng đất thấp ven bờ sẽ bị ngập trước, đất trồng bị nhiễm mặn, và hàng triệu người có thể phải tìm nơi ở mới."],
  ["URL", "Số liệu đầy đủ có tại https://data.worldbank.org/indicator/NY.GDP.MKTP.CD của Ngân hàng Thế giới."],
];

export async function testVoice({ offline = true, device = "CPU_ONLY", sentences = TEST_SENTENCES, out = join(ROOT, "quality", "v4"), asr = true, log = console.log } = {}) {
  const folder = join(out, "tts-20");
  mkdirSync(folder, { recursive: true });
  const profile = loadProfile();
  const narrator = await openNarrator({ device, offline, cacheDir: join(ROOT, "cache", "tts-test"), log: () => {} });
  const recognizer = asr ? await openRecognizer({ offline }).catch((error) => (log(error.message), null)) : null;
  const rows = [];
  try {
    for (const [i, [kind, text]] of sentences.entries()) {
      const id = `t${String(i + 1).padStart(2, "0")}`;
      try {
        const clip = await narrator.speak({ lineId: id, displayText: text });
        const file = join(folder, `${id}.wav`);
        copyFileSync(clip.file, file);
        const heard = recognizer ? compareHeard(clip.spokenText, await recognizer.recognize(clip.file, "")) : null;
        rows.push({ id, kind, displayText: text, spokenText: clip.spokenText, file: `tts-20/${id}.wav`, seconds: clip.samples / 48000, computeSeconds: clip.computeSeconds, rtf: clip.rtf, cached: clip.cached, seed: clip.seed,
          f0Hz: Math.round(f0Median(readWav(file).samples) ?? 0) || null, ok: clip.validation.ok, problems: clip.validation.problems.filter((p) => p.severity !== "INFO").map((p) => `${p.severity} ${p.code}: ${p.message}`),
          asr: heard && { text: heard.text, coverage: heard.coverage, notHeard: heard.missing, extraWords: heard.extra } });
        log(`${id} ${(clip.samples / 48000).toFixed(2)} s ${heard ? `ASR ${Math.round(heard.coverage * 100)}%` : ""} ${text}`);
      } catch (error) {
        rows.push({ id, kind, displayText: text, ok: false, problems: [`CRITICAL ${error.code ?? "ERROR"}: ${error.message}`] });
        log(`${id} LỖI: ${error.message}`);
      }
    }
    const f0 = rows.map((r) => r.f0Hz).filter(Boolean).sort((a, b) => a - b);
    const coverage = rows.filter((r) => r.asr).map((r) => r.asr.coverage);
    const report = {
      voice: profile.id, preset: profile.voiceId, backend: narrator.backend, device, offline,
      externalNetworkInterfaces: Object.values(networkInterfaces()).flat().filter((n) => !n.internal).length,
      sentences: rows.length, synthesised: rows.filter((r) => r.file).length, passedChecks: rows.filter((r) => r.ok).length,
      f0Hz: { min: f0[0], median: f0[f0.length >> 1], max: f0.at(-1) },
      asrMeanCoverage: coverage.length ? coverage.reduce((a, b) => a + b, 0) / coverage.length : null,
      asr: recognizer ? recognizer.info.backend : "KHÔNG CHẠY", listenedByHuman: false, rows,
    };
    writeJson(join(out, "tts-20.json"), report);
    return report;
  } finally {
    await narrator.close();
    await recognizer?.close();
  }
}
