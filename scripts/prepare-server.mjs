import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const OUT = path.join(ROOT, "server-deploy");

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
try {
  execSync("npm run build", { cwd: ROOT, stdio: "inherit" });
} catch {
  const hasDist = fs.existsSync(path.join(DIST, "assets"));
  if (!hasDist) {
    throw new Error("npm run build failed and dist/assets/ is missing");
  }
  console.warn("npm run build failed — using existing dist/ (run npm run build locally if you changed frontend code)");
  execSync("node scripts/build-server.mjs", { cwd: ROOT, stdio: "inherit" });
}

if (!fs.existsSync(path.join(DIST, "assets"))) {
  throw new Error("dist/assets/ not found — build failed");
}
if (!fs.existsSync(path.join(ROOT, "dist-server/index.cjs"))) {
  throw new Error("dist-server/index.cjs not found — build failed");
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

for (const item of ["app.cjs", "package.json", "package-lock.json"]) {
  fs.copyFileSync(path.join(ROOT, item), path.join(OUT, item));
}

copyRecursive(path.join(ROOT, "dist-server"), path.join(OUT, "dist-server"));
// оставляем только CJS-бандл
const legacyBundle = path.join(OUT, "dist-server/index.js");
if (fs.existsSync(legacyBundle)) fs.rmSync(legacyBundle);
fs.mkdirSync(path.join(OUT, "content"), { recursive: true });
// На сервер уходит только стартовая копия: рабочий content/site.json там редактируется
// из админки и деплоем не перезаписывается (см. scripts/deploy-cpanel.sh).
fs.copyFileSync(path.join(ROOT, "content/site.json"), path.join(OUT, "content/site.default.json"));
copyRecursive(path.join(ROOT, "public/media"), path.join(OUT, "public/media"));
// локальные тестовые загрузки на сервер не отправляем
fs.rmSync(path.join(OUT, "public/media/uploads"), { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "public/media/uploads"), { recursive: true });

// dist without duplicate media — /media is served from public/media/
copyRecursive(DIST, path.join(OUT, "dist"));
const distMedia = path.join(OUT, "dist/media");
if (fs.existsSync(distMedia)) {
  fs.rmSync(distMedia, { recursive: true, force: true });
  console.log("Removed dist/media/ duplicate (saves ~39 MB on server)");
}

const readme = `MONTIS — пакет для cPanel Node.js
================================

1. Загрузите СОДЕРЖИМОЕ этой папки в каталог приложения Node.js
   (не в public_html).

2. В cPanel → Node.js App:
   - Application mode: Production
   - Startup file: app.cjs
   - NODE_ENV=production
   - ADMIN_PASSWORD=ваш-пароль
   - SITE_URL=https://montis-beverages.uz
   - SESSION_SECRET=длинная-случайная-строка (необязательно)

3. Скопируйте public_html.htaccess.example → public_html/.htaccess
   (если cPanel не создал его сам). Проверьте пути внутри файла.

4. Удалите из папки montis/ лишнее:
   - index.html, admin.html (в корне, НЕ в dist/)
   - папку src/
   - *.zip архивы

5. На сервере в каталоге приложения:
   npm install --omit=dev
   Если content/site.json ещё нет (первый запуск):
   cp content/site.default.json content/site.json
   При обновлении НЕ перезаписывайте content/site.json и public/media/uploads/ —
   там правки и файлы из админки.

4. Restart приложения.

Проверка:
  https://ваш-домен/api/health  → {"ok":true}
  View Source главной страницы → <script src="/assets/main-….js">
  (НЕ /src/main.tsx)

ВАЖНО — если в коде страницы /src/main.tsx:
  Удалите index.html из public_html! Apache отдаёт его вместо Node.js.
  Домен должен идти только через Node.js App, без статики в public_html.

Если /api/health → 500:
  - откройте startup.log в каталоге приложения (текст ошибки)
  - cPanel → Node.js App → логи (stderr)
  Частые причины:
  - нет dist-server/index.cjs (соберите локально: npm run build)
  - нет dist/assets/
  - не задан ADMIN_PASSWORD
  - не выполнен npm install --omit=dev
`;

fs.writeFileSync(path.join(OUT, "README-UPLOAD.txt"), readme, "utf8");
fs.copyFileSync(path.join(ROOT, "public_html.htaccess.example"), path.join(OUT, "public_html.htaccess.example"));
fs.copyFileSync(path.join(ROOT, "scripts/remote-setup.sh"), path.join(OUT, "remote-setup.sh"));
fs.chmodSync(path.join(OUT, "remote-setup.sh"), 0o755);

console.log(`\nReady for upload: ${OUT}`);
console.log("Upload server-deploy/ contents to the Node.js app directory on the host.");
