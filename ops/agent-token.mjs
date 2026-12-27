// Tạo token GitHub sống 1 giờ cho agent. Chạy trên máy thật; khóa .pem không bao giờ vào hộp.
// Dùng: export GH_TOKEN=$(node ops/agent-token.mjs <App ID> <đường dẫn .pem> <chủ/repo>)
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

export function appJwt(appId, pem, now = Math.floor(Date.now() / 1000)) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({ iat: now - 60, exp: now + 540, iss: String(appId) })}`;
  return `${body}.${createSign("RSA-SHA256").update(body).sign(pem, "base64url")}`;
}

export async function agentToken(appId, pemPath, repo) {
  const jwt = appJwt(appId, readFileSync(pemPath, "utf8"));
  const call = async (path, init = {}) => {
    const res = await fetch(`https://api.github.com${path}`, {
      ...init, headers: { authorization: `Bearer ${jwt}`, accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`GitHub trả về ${res.status}: ${await res.text()}`);
    return res.json();
  };
  const { id } = await call(`/repos/${repo}/installation`);
  const { token } = await call(`/app/installations/${id}/access_tokens`, {
    method: "POST",
    body: JSON.stringify({ repositories: [repo.split("/")[1]], permissions: { contents: "write", pull_requests: "write", issues: "write" } }),
  });
  return token;
}

if (process.argv[1] === import.meta.filename) {
  const [appId, pemPath, repo] = process.argv.slice(2);
  if (!appId || !pemPath || !repo?.includes("/")) {
    console.error("Dùng: node ops/agent-token.mjs <App ID> <đường dẫn .pem> <chủ/repo>");
    process.exit(2);
  }
  process.stdout.write(await agentToken(appId, pemPath, repo));
}
