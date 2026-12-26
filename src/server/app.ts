import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { join } from "node:path";
import { parseSplitInput, splitBill } from "../domain/split-bill.ts";

const MAX_BODY_BYTES = 10_000;

// Danh sách cố định: không ghép đường dẫn từ URL nên không đọc lọt tệp khác.
const STATIC_FILES: Record<string, { file: string; type: string }> = {
  "/": { file: "index.html", type: "text/html; charset=utf-8" },
  "/main.js": { file: "main.js", type: "text/javascript; charset=utf-8" },
  "/style.css": { file: "style.css", type: "text/css; charset=utf-8" },
};

class BodyTooLarge extends Error {}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new BodyTooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function handleSplit(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let value: unknown;
  try {
    value = JSON.parse(await readBody(req));
  } catch (error) {
    if (error instanceof BodyTooLarge) {
      res.setHeader("connection", "close");
      sendJson(res, 413, { error: "Dữ liệu gửi lên quá lớn." });
      return;
    }
    if (error instanceof SyntaxError) {
      sendJson(res, 400, { error: "Dữ liệu gửi lên không phải JSON hợp lệ." });
      return;
    }
    throw error;
  }
  const input = parseSplitInput(value);
  if (!input) {
    sendJson(res, 400, { error: "Cần total, people và tipPercent ở dạng số." });
    return;
  }
  const result = splitBill(input);
  if (result.ok) {
    sendJson(res, 200, { tip: result.tip, grandTotal: result.grandTotal, shares: result.shares });
  } else {
    sendJson(res, 400, { error: result.error });
  }
}

async function route(req: IncomingMessage, res: ServerResponse, webRoot: string): Promise<void> {
  const path = (req.url ?? "/").split("?")[0] ?? "/";
  if (path === "/healthz") {
    sendJson(res, 200, { status: "ok" });
    return;
  }
  if (path === "/api/split") {
    if (req.method === "POST") {
      await handleSplit(req, res);
    } else {
      res.setHeader("allow", "POST");
      sendJson(res, 405, { error: "Chỉ nhận POST." });
    }
    return;
  }
  const asset = Object.hasOwn(STATIC_FILES, path) ? STATIC_FILES[path] : undefined;
  if (!asset || req.method !== "GET") {
    sendJson(res, 404, { error: "Không tìm thấy." });
    return;
  }
  const content = await readFile(join(webRoot, asset.file));
  res.writeHead(200, {
    "content-type": asset.type,
    "content-security-policy": "default-src 'self'; img-src 'self' data:",
    "x-content-type-options": "nosniff",
  });
  res.end(content);
}

export function createApp(webRoot: string): Server {
  return createServer((req, res) => {
    route(req, res, webRoot).catch((error: unknown) => {
      console.error("Lỗi không lường trước:", error);
      if (res.headersSent) res.destroy();
      else sendJson(res, 500, { error: "Máy chủ gặp lỗi." });
    });
  });
}
