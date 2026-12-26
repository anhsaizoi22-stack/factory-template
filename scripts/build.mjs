import { build } from "esbuild";
import { cp, mkdir, rm, writeFile } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist/web", { recursive: true });
await Promise.all([
  build({ entryPoints: ["src/server/main.ts"], outfile: "dist/main.js", bundle: true, platform: "node", target: "node22", format: "esm", logLevel: "warning" }),
  build({ entryPoints: ["src/web/main.ts"], outfile: "dist/web/main.js", bundle: true, platform: "browser", target: "es2022", format: "esm", logLevel: "warning" }),
  cp("src/web/index.html", "dist/web/index.html"),
  cp("src/web/style.css", "dist/web/style.css"),
]);
// dist chạy được một mình, kể cả khi không có package.json của repo.
await writeFile("dist/package.json", `{"type":"module"}\n`);
