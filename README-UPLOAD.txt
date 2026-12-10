MONTIS — пакет для cPanel Node.js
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
