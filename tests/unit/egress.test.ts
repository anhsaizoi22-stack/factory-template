import { request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createProxy, isAllowed, parseAllowlist } from "../../.devcontainer/egress/proxy.mjs";

const allowlist = parseAllowlist("# ghi chú\ngithub.com\n\nAPI.osv.dev # dữ liệu lỗ hổng\n");
let proxy: Server;
let port: number;

beforeAll(async () => {
  proxy = createProxy(allowlist, () => undefined);
  await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  port = (proxy.address() as AddressInfo).port;
});
afterAll(() => { proxy.close(); });

it.each([
  ["github.com:443", true], ["GitHub.com:443", true], ["api.osv.dev:443", true],
  ["github.com:22", false], ["evil.com:443", false], ["github.com.evil.com:443", false],
  ["evilgithub.com:443", false], ["sub.github.com:443", false], ["1.1.1.1:443", false], ["github.com", false],
])("%s được phép: %s", (authority, expected) => {
  expect(isAllowed(authority, allowlist)).toBe(expected);
});

it("trả 403 khi CONNECT tới tên miền lạ", async () => {
  const status = await new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, method: "CONNECT", path: "evil.com:443" });
    req.on("connect", (res, socket) => { socket.destroy(); resolve(res.statusCode); });
    req.on("error", reject);
    req.end();
  });
  expect(status).toBe(403);
});

it("chặn HTTP thường", async () => {
  expect((await fetch(`http://127.0.0.1:${port}/`)).status).toBe(403);
});
