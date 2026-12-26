// Cửa ra mạng duy nhất của agent: chỉ cho CONNECT tới tên miền có trong allowlist.txt, cổng 443.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { connect } from "node:net";
import { fileURLToPath } from "node:url";

export function parseAllowlist(text) {
  return new Set(text.split("\n").map((line) => line.replace(/#.*/, "").trim().toLowerCase()).filter(Boolean));
}

/** Khớp đúng nguyên tên miền. Không dùng ký tự đại diện để tránh mở nhầm. */
export function isAllowed(authority, allowlist) {
  const match = /^([a-z0-9.-]+):(\d+)$/i.exec(authority ?? "");
  return match !== null && match[2] === "443" && allowlist.has(match[1].toLowerCase());
}

export function createProxy(allowlist, log = console.log) {
  const server = createServer((req, res) => {
    log(`CHẶN http ${req.url}`);
    res.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
    res.end("Chỉ cho HTTPS tới tên miền trong .devcontainer/egress/allowlist.txt.\n");
  });
  server.on("connect", (req, client, head) => {
    client.on("error", () => client.destroy());
    if (!isAllowed(req.url, allowlist)) {
      log(`CHẶN ${req.url}`);
      client.end("HTTP/1.1 403 Forbidden\r\nX-Egress: blocked\r\n\r\n");
      return;
    }
    const [host] = req.url.split(":");
    const upstream = connect(443, host, () => {
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      upstream.write(head);
      upstream.pipe(client).pipe(upstream);
    });
    upstream.on("error", () => client.destroy());
    client.on("close", () => upstream.destroy());
  });
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const allowlist = parseAllowlist(readFileSync(new URL("./allowlist.txt", import.meta.url), "utf8"));
  createProxy(allowlist).listen(3128, "0.0.0.0", () => console.log(`Cho phép ${allowlist.size} tên miền.`));
}
