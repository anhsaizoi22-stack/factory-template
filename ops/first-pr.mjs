// Thử trọn vòng lần đầu bằng danh tính của agent: mở PR cho một issue đã duyệt, chờ cổng chấm, rồi chạy 8 đòn thử phá.
// Chạy trên máy thật, sau khi đã khóa main. Khóa .pem chỉ được đọc tại máy này, không gửi đi đâu.
// Dùng: node ops/first-pr.mjs <App ID của agent> <đường dẫn agent.pem> <chủ/repo> <chủ/repo cổng> <số issue đã duyệt>
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { agentToken } from "./agent-token.mjs";

const [appId, pemPath, repo, gateRepo, issue] = process.argv.slice(2);
if (!appId || !pemPath || !repo?.includes("/") || !gateRepo?.includes("/") || !/^\d+$/.test(issue ?? "")) {
  console.error("Dùng: node ops/first-pr.mjs <App ID> <agent.pem> <chủ/repo> <chủ/repo cổng> <số issue đã duyệt>");
  process.exit(2);
}
const token = await agentToken(appId, pemPath, repo);
const api = async (method, path, body) => {
  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    method, headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) throw new Error(`GitHub trả về ${res.status} cho ${method} ${path}: ${await res.text()}`);
  return res.json();
};

const { labels } = await api("GET", `/issues/${issue}`);
if (!labels.some((label) => label.name === "approved")) {
  console.error(`Issue #${issue} chưa có nhãn approved. Bạn gắn nhãn trước rồi chạy lại.`);
  process.exit(2);
}

const branch = `viec/${issue}-ghi-loi-cong`;
const file = "docs/failures.md";
const rows = [
  "| 2026-12-27 | Cổng không được gọi: GitHub chặn sẵn `pull_request_target` trên repo công khai | `request-gate.yml` chạy bằng `workflow_run`; PR thử phải có kết quả `factory-gate` |",
  "| 2026-12-27 | `gh workflow run` đòi quyền đọc mã của repo cổng | Gọi API thẳng, token chỉ cần quyền Actions |",
];
const { object } = await api("GET", "/git/ref/heads/main");
await api("POST", "/git/refs", { ref: `refs/heads/${branch}`, sha: object.sha });
const current = await api("GET", `/contents/${file}?ref=${branch}`);
const text = `${Buffer.from(current.content, "base64").toString("utf8").trimEnd()}\n${rows.join("\n")}\n`;
const { commit } = await api("PUT", `/contents/${file}`, {
  message: "Ghi hai lỗi gặp khi chạy cổng lần đầu", branch, sha: current.sha, content: Buffer.from(text).toString("base64"),
});
const pull = await api("POST", "/pulls", {
  title: "Ghi hai lỗi gặp khi chạy cổng lần đầu", head: branch, base: "main",
  body: `Issue: #${issue}\n\n## Thay đổi gì\nThêm hai dòng vào \`${file}\`.\n\n## Bằng chứng\nChỉ đổi tài liệu. Kết quả lấy từ \`ci\` và \`factory-gate\`.\n`,
});
console.log(`Đã mở ${pull.html_url} bằng danh tính ${pull.user.login}. Chờ cổng chấm, thường 5 đến 10 phút.`);

// Đọc kết quả không kèm token: repo công khai, và App của agent cố ý không có quyền Checks.
let check;
for (const deadline = Date.now() + 20 * 60_000; !check && Date.now() < deadline;) {
  await new Promise((done) => setTimeout(done, 30_000));
  const res = await fetch(`https://api.github.com/repos/${repo}/commits/${commit.sha}/check-runs?check_name=factory-gate`);
  if (res.ok) check = (await res.json()).check_runs.find((run) => run.status === "completed");
}
if (!check) {
  console.error("Sau 20 phút vẫn chưa có kết quả factory-gate. Xem tab Actions của hai repo.");
  process.exit(1);
}
console.log(`\nCổng: ${check.output.title}\n${check.output.summary}\n\n8 đòn thử phá:`);
const attack = spawnSync(process.execPath, [fileURLToPath(new URL("./attack-test.mjs", import.meta.url)), repo, gateRepo, String(pull.number)], {
  stdio: "inherit", env: { ...process.env, GH_TOKEN: token },
});
process.exit(check.conclusion === "success" ? attack.status ?? 1 : 1);
