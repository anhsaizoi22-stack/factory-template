// Thử chính cổng verify: cài từng lỗi cố ý vào một bản sao, rồi xem đúng mục có báo KHÔNG ĐẠT không.
// Dùng: node ops/fault-test.mjs   (repo gốc không bị sửa)
import { execFile, execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const skip = new Set(["node_modules", "dist", "evidence", "test-results", "playwright-report", ".tools", ".git"]);

function edit(dir, file, from, to) {
  const path = join(dir, file);
  const text = readFileSync(path, "utf8");
  if (!text.includes(from)) throw new Error(`Không thấy đoạn cần sửa trong ${file}`);
  writeFileSync(path, text.replace(from, to));
}

const FAULTS = [
  { name: "logic sai làm test hỏng", expect: "test",
    apply: (dir) => edit(dir, "src/domain/split-bill.ts", "(i < extra ? 1 : 0)", "0") },
  { name: "khóa giả bị ghi vào code", expect: "secret",
    // Ghép lúc chạy để chính tệp này không chứa một chuỗi giống khóa.
    apply: (dir) => writeFileSync(join(dir, "src/server/config.ts"),
      `export const token = "${["ghp", "R4nD0mXk29QzLw7TbVc81MnYpEs63HuJfGa5"].join("_")}";\n`) },
  { name: "thư viện có lỗ hổng đã biết", expect: "deps",
    apply: (dir) => {
      const path = join(dir, "package-lock.json");
      const lock = JSON.parse(readFileSync(path, "utf8"));
      lock.packages["node_modules/lodash"] = { version: "4.17.15", resolved: "https://registry.npmjs.org/lodash/-/lodash-4.17.15.tgz" };
      writeFileSync(path, JSON.stringify(lock, null, 2));
    } },
  { name: "domain import ngược lên server", expect: "lint",
    apply: (dir) => {
      const path = join(dir, "src/domain/split-bill.ts");
      writeFileSync(path, `import { createApp } from "../server/app.ts";\nexport const app = createApp;\n${readFileSync(path, "utf8")}`);
    } },
  { name: "giao diện vỡ, tràn ngang trên điện thoại", expect: "ui",
    apply: (dir) => edit(dir, "src/web/style.css", "main { max-width: 28rem;", "main { width: 60rem;") },
];

function runVerify(cwd, port) {
  const env = { ...process.env, VERIFY_PORT: String(port), PATH: `${root}/.tools/bin:${process.env.PATH}` };
  return new Promise((done) => {
    execFile(process.execPath, ["scripts/verify.mjs"], { cwd, env, maxBuffer: 1e8 }, (error, stdout) => {
      done({ status: error ? error.code : 0, stdout });
    });
  });
}

async function tryFault(fault, index) {
  const dir = mkdtempSync(join(tmpdir(), "fault-"));
  try {
    cpSync(root, dir, { recursive: true, filter: (path) => !skip.has(path.slice(root.length + 1).split("/")[0]) });
    symlinkSync(join(root, "node_modules"), join(dir, "node_modules"));
    execFileSync("git", ["init", "-q"], { cwd: dir });
    fault.apply(dir);
    const { status, stdout } = await runVerify(dir, 4200 + index);
    const failed = JSON.parse(readFileSync(join(dir, "evidence/verify.json"), "utf8"))
      .checks.filter((check) => !check.ok).map((check) => check.name);
    const right = fault.expect === null ? status === 0 : status === 1 && failed.includes(fault.expect);
    console.log(`${right ? "ĐÚNG" : "LỌT "}  ${fault.name}: ${failed.length > 0 ? `chặn ở ${failed.join(", ")}` : "đạt"}`);
    return { right, stdout };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Bản sạch phải đạt trước. Nếu không, một mục hỏng sẵn sẽ trông như đã bắt được lỗi cố ý.
const clean = await tryFault({ name: "bản sạch", expect: null, apply: () => {} }, 0);
if (!clean.right) {
  console.log(`${clean.stdout}\nBản sạch chưa đạt nên chưa thử lỗi cố ý.`);
  process.exit(1);
}
let missed = 0;
for (let i = 0; i < FAULTS.length; i += 2) {
  const pair = await Promise.all(FAULTS.slice(i, i + 2).map((fault, k) => tryFault(fault, i + k + 1)));
  missed += pair.filter((result) => !result.right).length;
}
console.log(missed === 0 ? `\nCổng verify chặn đủ ${FAULTS.length} lỗi cố ý.` : `\nLọt ${missed} lỗi. Phải sửa verify trước khi giao việc cho agent.`);
process.exit(missed === 0 ? 0 : 1);
