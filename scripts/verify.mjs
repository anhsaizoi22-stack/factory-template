// Lệnh duy nhất quyết định một thay đổi có đạt hay không.
// Thiếu công cụ là KHÔNG ĐẠT, không bao giờ bỏ qua trong im lặng.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const bin = (name) => `node_modules/.bin/${name}`;
const osvOffline = process.env.VERIFY_OSV_OFFLINE === "1" ? ["--offline-vulnerabilities"] : [];

const CHECKS = [
  { name: "type", stage: 1, cmd: [bin("tsc"), "--noEmit"], fix: "Sửa lỗi kiểu ở dòng được nêu, không dùng any hay ts-ignore." },
  { name: "lint", stage: 1, cmd: [bin("eslint"), ".", "--max-warnings", "0", "--no-inline-config"], fix: "Làm theo thông báo của luật. Luật ranh giới lớp nằm ở docs/architecture.md." },
  { name: "test", stage: 1, cmd: [bin("vitest"), "run"], fix: "Sửa code. Chỉ sửa test khi spec đã duyệt đổi hành vi." },
  { name: "secret", stage: 1, cmd: ["betterleaks", "dir", ".", "--no-banner", "--redact", "--config", ".betterleaks.toml", "--ignore-gitleaks-allow", "--verbose"], fix: "Xóa khóa khỏi tệp, đưa vào biến môi trường, và thu hồi khóa nếu là khóa thật." },
  { name: "code", stage: 1, cmd: ["semgrep", "scan", "--config", ".semgrep/rules.yml", "--error", "--strict", "--quiet", "--metrics", "off", "--disable-version-check", "--disable-nosem", "src", "scripts"], fix: "Dùng cách an toàn mà luật gợi ý." },
  { name: "deps", stage: 1, cmd: ["osv-scanner", "scan", "source", "--lockfile", "package-lock.json", ...osvOffline], fix: "Nâng thư viện lên bản đã vá, hoặc bỏ thư viện đó." },
  { name: "build", stage: 2, cmd: [process.execPath, "scripts/build.mjs"], fix: "Sửa lỗi import hoặc cú pháp." },
  { name: "ui", stage: 3, cmd: [bin("playwright"), "test"], fix: "Mở evidence/ và test-results/ để xem ảnh và trace." },
];

function run({ cmd: [file, ...args] }) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(file, args, { stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (data) => { output += data; });
    child.stderr.on("data", (data) => { output += data; });
    const finish = (ok, extra = "") => resolve({ ok, output: output + extra, ms: Date.now() - started });
    child.on("error", (error) => finish(false, `Không chạy được ${file}: ${error.message}. Hãy chạy scripts/install-tools.`));
    child.on("close", (code) => finish(code === 0));
  });
}

const git = (...args) => {
  try { return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; }
};

const only = process.argv.slice(2);
const unknown = only.filter((name) => !CHECKS.some((check) => check.name === name));
if (unknown.length > 0) {
  console.error(`Không có mục: ${unknown.join(", ")}. Các mục: ${CHECKS.map((check) => check.name).join(", ")}`);
  process.exit(2);
}
const selected = CHECKS.filter((check) => only.length === 0 || only.includes(check.name));
const results = [];

for (const stage of [1, 2, 3]) {
  const group = selected.filter((check) => check.stage === stage);
  results.push(...await Promise.all(group.map(async (check) => {
    // Giao diện cần bản build mới; build hỏng thì chạy tiếp chỉ gây nhiễu.
    if (check.name === "ui" && results.some((r) => r.name === "build" && !r.ok)) {
      return { name: check.name, ok: false, ms: 0, output: "Không chạy vì build hỏng.", fix: check.fix };
    }
    const result = await run(check);
    console.log(`${result.ok ? "ĐẠT      " : "KHÔNG ĐẠT"}  ${check.name.padEnd(7)} ${(result.ms / 1000).toFixed(1)}s`);
    return { name: check.name, fix: check.fix, ...result };
  })));
}

const failed = results.filter((result) => !result.ok);
for (const { name, output, fix } of failed) {
  console.log(`\n--- ${name} ---\n${output.trim().slice(-6000)}\nCách sửa: ${fix}`);
}

mkdirSync("evidence", { recursive: true });
writeFileSync("evidence/verify.json", `${JSON.stringify({
  passed: failed.length === 0 && only.length === 0,
  partial: only.length > 0,
  commit: git("rev-parse", "HEAD"),
  dirty: git("status", "--porcelain") !== "",
  finishedAt: new Date().toISOString(),
  checks: results.map(({ name, ok, ms }) => ({ name, ok, ms })),
}, null, 2)}\n`);

if (failed.length > 0) {
  console.log(`\nKHÔNG ĐẠT: ${failed.map((result) => result.name).join(", ")}`);
  process.exit(1);
}
console.log(only.length > 0 ? "\nMới chạy một phần. Đây chưa phải kết quả đạt." : `\nĐẠT cả ${results.length} mục.`);
