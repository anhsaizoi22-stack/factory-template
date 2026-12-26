import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../../src/server/app.ts";

let server: Server;
let url: string;

beforeAll(async () => {
  server = createApp("src/web");
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise((resolve) => server.close(resolve)));

const post = (body: string) => fetch(`${url}/api/split`, { method: "POST", body });

it("chia tiền qua API", async () => {
  const res = await post(JSON.stringify({ total: 100, people: 3 }));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ tip: 0, grandTotal: 100, shares: [34, 33, 33] });
});

it.each([
  ["JSON hỏng", "{", 400], ["sai kiểu", '{"total":"100","people":3}', 400],
  ["không có ai", '{"total":100,"people":0}', 400], ["quá lớn", `"${"x".repeat(20_000)}"`, 413],
])("báo lỗi rõ khi %s", async (_name, body, status) => {
  const res = await post(body);
  expect(res.status).toBe(status);
  expect(await res.json()).toHaveProperty("error");
});

it("chỉ nhận POST ở API", async () => {
  expect((await fetch(`${url}/api/split`)).status).toBe(405);
});

it("không phục vụ tệp ngoài danh sách", async () => {
  expect((await fetch(`${url}/..%2f..%2fpackage.json`)).status).toBe(404);
  expect((await fetch(`${url}/constructor`)).status).toBe(404);
  expect((await fetch(url)).status).toBe(200);
});
