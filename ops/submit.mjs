// Nộp các thay đổi của nhánh đang mở thành PR bằng danh tính của agent, chờ cổng chấm, rồi chạy bài thử phá.
// Cần lệnh này khi người viết code không tự đẩy được bằng App của agent: PR do chính chủ mở thì chủ không duyệt được.
// Chạy trên máy thật. Khóa .pem chỉ được đọc tại máy này để xin token.
// Dùng: node ops/submit.mjs <App ID của agent> <agent.pem> <chủ/repo> <chủ/repo cổng> <số issue đã duyệt>
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { agentToken } from "./agent-token.mjs";

const [appId, pemPath, repo, gateRepo, issue] = process.argv.slice(2);
if (!appId || !pemPath || !repo?.includes("/") || !gateRepo?.includes("/") || !/^\d+$/.test(issue ?? "")) {
  console.error("Dùng: node ops/submit.mjs <App ID> <agent.pem> <chủ/repo> <chủ/repo cổng> <số issue đã duyệt>");
  process.exit(2);
}
const stop = (message) => { console.error(message); process.exit(2); };
const git = (...args) => execFileSync("git", args, { maxBuffer: 50_000_000 });
const line = (...args) => git(...args).toString("utf8").trim();

const token = await agentToken(appId, pemPath, repo);
const request = (method, path, body) => fetch(`https://api.github.com/repos/${repo}${path}`, {
  method, headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
  ...(body ? { body: JSON.stringify(body) } : {}),
});
const api = async (method, path, body) => {
  const res = await request(method, path, body);
  if (!res.ok) throw new Error(`GitHub trả về ${res.status} cho ${method} ${path}: ${await res.text()}`);
  return res.json();
};

const { labels, title } = await api("GET", `/issues/${issue}`);
if (!labels.some((label) => label.name === "approved")) stop(`Issue #${issue} chưa có nhãn approved. Bạn gắn nhãn trước rồi chạy lại.`);
const { object: main } = await api("GET", "/git/ref/heads/main");
if (line("merge-base", "origin/main", "HEAD") !== main.sha) stop("Nhánh này không dựa trên main mới nhất. Chạy: git fetch origin, rồi báo người viết code.");

const changed = line("diff", "--name-status", "--no-renames", main.sha, "HEAD").split("\n").filter(Boolean).map((row) => row.split("\t"));
if (changed.length === 0) stop("Nhánh đang mở không khác main.");
if (changed.some(([, path]) => path.startsWith(".github/"))) stop("App của agent không được sửa .github/.");

const name = `viec/${issue}-${line("rev-parse", "--abbrev-ref", "HEAD").split("/").at(-1)}`;
const existing = await request("GET", `/git/ref/heads/${name}`);
const parent = existing.ok ? (await existing.json()).object.sha : main.sha;
const tree = [];
for (const [status, path] of changed) {
  const mode = status === "D" ? "100644" : line("ls-tree", "HEAD", "--", path).split(" ")[0];
  const sha = status === "D" ? null
    : (await api("POST", "/git/blobs", { content: git("show", `HEAD:${path}`).toString("base64"), encoding: "base64" })).sha;
  tree.push({ path, mode, type: "blob", sha });
}
// Cây gốc là main, không phải lần nộp trước: tệp đã trả về như main thì bản nộp cũng phải như main.
const { tree: baseTree } = await api("GET", `/git/commits/${main.sha}`);
const { sha: treeSha } = await api("POST", "/git/trees", { base_tree: baseTree.sha, tree });
const commit = await api("POST", "/git/commits", { message: line("log", "-1", "--format=%B"), tree: treeSha, parents: [parent] });
if (existing.ok) await api("PATCH", `/git/refs/heads/${name}`, { sha: commit.sha });
else await api("POST", "/git/refs", { ref: `refs/heads/${name}`, sha: commit.sha });

const [owner] = repo.split("/");
const [open] = await api("GET", `/pulls?state=open&head=${owner}:${name}`);
const pull = open ?? await api("POST", "/pulls", {
  title, head: name, base: "main",
  body: `Issue: #${issue}\n\n## Thay đổi gì\n${changed.map(([status, path]) => `- ${status} \`${path}\``).join("\n")}\n\n## Bằng chứng\nKết quả lấy từ \`ci\` và \`factory-gate\`.\n`,
});
console.log(`PR: ${pull.html_url} (danh tính ${pull.user.login}). Chờ cổng chấm, thường 5 đến 10 phút.`);

// Đọc kết quả không kèm token: repo công khai, và App của agent cố ý không có quyền Checks.
let check;
for (const deadline = Date.now() + 20 * 60_000; !check && Date.now() < deadline;) {
  await new Promise((done) => setTimeout(done, 30_000));
  const res = await fetch(`https://api.github.com/repos/${repo}/commits/${commit.sha}/check-runs?check_name=factory-gate`);
  if (res.ok) check = (await res.json()).check_runs.find((run) => run.status === "completed");
}
if (!check) stop("Sau 20 phút vẫn chưa có kết quả factory-gate. Xem tab Actions của hai repo.");
console.log(`\nCổng: ${check.output.title}\n${check.output.summary}\n\nThử phá:`);
const attack = spawnSync(process.execPath, [fileURLToPath(new URL("./attack-test.mjs", import.meta.url)), repo, gateRepo, String(pull.number)], {
  stdio: "inherit", env: { ...process.env, GH_TOKEN: token },
});
process.exit(check.conclusion === "success" ? attack.status ?? 1 : 1);
