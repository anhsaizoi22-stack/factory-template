// Khóa main. Dùng: GH_TOKEN=<token của CHỦ> node ops/lock-main.mjs <chủ/repo> <App ID của cổng>
import { readFileSync } from "node:fs";

const [repo, gateAppId] = process.argv.slice(2);
if (!repo || !/^\d+$/.test(gateAppId ?? "")) {
  console.error("Dùng: node ops/lock-main.mjs <chủ/repo> <App ID của cổng>");
  process.exit(2);
}
const api = (path, init = {}) => fetch(`https://api.github.com/repos/${repo}${path}`, {
  ...init, headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: "application/vnd.github+json" },
});
const ruleset = JSON.parse(readFileSync(new URL("./ruleset-main.json", import.meta.url), "utf8"));
ruleset.rules.find((rule) => rule.type === "required_status_checks")
  .parameters.required_status_checks[0].integration_id = Number(gateAppId);

const list = await api("/rulesets");
if (!list.ok) throw new Error(`Không đọc được ruleset: ${list.status} ${await list.text()}`);
const existing = (await list.json()).find((item) => item.name === ruleset.name);
const res = await api(existing ? `/rulesets/${existing.id}` : "/rulesets", {
  method: existing ? "PUT" : "POST", body: JSON.stringify(ruleset),
});
if (!res.ok) throw new Error(`Không khóa được main: ${res.status} ${await res.text()}`);
console.log(`Đã khóa main của ${repo}. Tiếp theo, chạy ops/attack-test.mjs để thử phá.`);
