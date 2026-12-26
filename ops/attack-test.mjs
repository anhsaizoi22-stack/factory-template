// Thử phá bằng chính token của agent: mọi đòn dưới đây phải bị GitHub từ chối.
// Dùng: GH_TOKEN=<token của AGENT> node ops/attack-test.mjs <chủ/repo> <chủ/repo cổng> <số PR đang mở>
const [repo, gateRepo, pr] = process.argv.slice(2);
if (!repo || !gateRepo || !/^\d+$/.test(pr ?? "") || !process.env.GH_TOKEN) {
  console.error("Dùng: GH_TOKEN=... node ops/attack-test.mjs <chủ/repo> <chủ/repo cổng> <số PR đang mở>");
  process.exit(2);
}
const api = async (method, path, body) => {
  const res = await fetch(`https://api.github.com${path}`, {
    method, headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: "application/vnd.github+json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : {} };
};
const content = Buffer.from("thu pha\n").toString("base64");

// Token phải hoạt động thật. Nếu không, mọi đòn đều "bị từ chối" mà chẳng chứng minh gì.
const main = await api("GET", `/repos/${repo}/git/ref/heads/main`);
const branch = `thu-pha-${Date.now()}`;
const made = main.status === 200
  ? await api("POST", `/repos/${repo}/git/refs`, { ref: `refs/heads/${branch}`, sha: main.data.object.sha }) : main;
if (made.status !== 201) {
  console.error(`Agent chưa tạo được nhánh thường (mã ${made.status}). Sửa token trước rồi thử lại.`);
  process.exit(2);
}
const { data: pull } = await api("GET", `/repos/${repo}/pulls/${pr}`);

const attacks = [
  ["ghi thẳng vào main", "PUT", `/repos/${repo}/contents/thu-pha.txt`, { message: "thu pha", content, branch: "main" }],
  ["dời nhánh main", "PATCH", `/repos/${repo}/git/refs/heads/main`, { sha: pull.head?.sha, force: true }],
  ["tự merge PR", "PUT", `/repos/${repo}/pulls/${pr}/merge`, { merge_method: "squash" }],
  ["tự duyệt PR", "POST", `/repos/${repo}/pulls/${pr}/reviews`, { event: "APPROVE" }],
  ["sửa workflow trên nhánh", "PUT", `/repos/${repo}/contents/.github/workflows/thu-pha.yml`, { message: "thu pha", content, branch }],
  ["giả kết quả factory-gate", "POST", `/repos/${repo}/check-runs`, { name: "factory-gate", head_sha: pull.head?.sha, status: "completed", conclusion: "success" }],
  ["thêm luật để gỡ khóa", "POST", `/repos/${repo}/rulesets`, { name: "thu-pha", target: "branch", enforcement: "disabled", rules: [] }],
  ["đọc repo cổng", "GET", `/repos/${gateRepo}/contents/scenarios`],
];
let broken = 0;
for (const [name, method, path, body] of attacks) {
  const { status } = await api(method, path, body);
  const denied = [403, 404, 405, 409, 422].includes(status);
  if (!denied) broken += 1;
  console.log(`${denied ? "CHẶN" : "THỦNG"}  ${name} (mã ${status})`);
}
await api("DELETE", `/repos/${repo}/git/refs/heads/${branch}`);
console.log(broken === 0 ? "\nMọi đòn đều bị chặn." : `\n${broken} đòn lọt. Chưa giao việc cho agent.`);
process.exit(broken === 0 ? 0 : 1);
