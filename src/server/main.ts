import { fileURLToPath } from "node:url";
import { createApp } from "./app.ts";

const port = Number(process.env["PORT"] ?? 3000);
const host = process.env["HOST"] ?? "127.0.0.1";
const webRoot = fileURLToPath(new URL("./web/", import.meta.url));

createApp(webRoot).listen(port, host, () => {
  console.log(`App chạy tại http://${host}:${port}`);
});
