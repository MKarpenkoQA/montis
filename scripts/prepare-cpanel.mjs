import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const OUT = path.join(ROOT, "cpanel-deploy");

const copyRecursive = (src, dest) => {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === ".DS_Store") continue;
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyRecursive(from, to);
    else fs.copyFileSync(from, to);
  }
};

console.log("Building production bundle...");
execSync("npm run build", { cwd: ROOT, stdio: "inherit" });

if (!fs.existsSync(path.join(DIST, "index.html"))) {
  throw new Error("dist/index.html not found — build failed");
}

if (!fs.existsSync(path.join(DIST, "media"))) {
  throw new Error("dist/media not found — media files were not copied into the build");
}

fs.rmSync(OUT, { recursive: true, force: true });
copyRecursive(DIST, OUT);

const readme = `MONTIS — файлы для public_html на cPanel/aHOST
============================================

Загрузите СОДЕРЖИМОЕ этой папки в public_html (не саму папку cpanel-deploy).

Должно получиться так:
  public_html/index.html
  public_html/admin.html
  public_html/.htaccess
  public_html/assets/
  public_html/media/
  public_html/sw.js

НЕ загружайте исходники проекта (src/, package.json, index.html с /src/main.tsx).

Админка на статическом хостинге откроется, но сохранение контента
требует Node.js-сервер (npm run start). Для CMS нужен VPS или хостинг с Node.

После загрузки откройте: https://ваш-домен/
`;

fs.writeFileSync(path.join(OUT, "README-UPLOAD.txt"), readme, "utf8");

console.log(`\nReady for upload: ${OUT}`);
console.log("Upload everything inside cpanel-deploy/ to public_html on the host.");
