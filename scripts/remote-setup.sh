#!/usr/bin/env bash
# Запускать НА СЕРВЕРЕ (cPanel → Terminal) из папки ~/montis/
# После загрузки файлов из server-deploy/

set -euo pipefail

APP="${HOME}/montis"
PUBLIC="${HOME}/public_html"
USER="$(whoami)"
APP_NAME="montis"

cd "$APP"

echo "==> Проверка файлов..."
test -f app.cjs || { echo "FATAL: нет app.cjs в $APP"; exit 1; }
test -f dist-server/index.cjs || { echo "FATAL: нет dist-server/index.cjs"; exit 1; }
test -d dist/assets || { echo "FATAL: нет dist/assets/"; exit 1; }
test -f content/site.json || { echo "FATAL: нет content/site.json"; exit 1; }

echo "==> Удаление лишних dev-файлов..."
rm -f index.html admin.html app.js 2>/dev/null || true
rm -rf src server scripts 2>/dev/null || true
rm -f *.zip montis*.zip 2>/dev/null || true

echo "==> npm install..."
npm install --omit=dev

echo "==> Создание public_html/.htaccess..."
NODE_BIN="${HOME}/nodevenv/${APP_NAME}/24/bin/node"
if [[ ! -x "$NODE_BIN" ]]; then
  NODE_BIN="$(find "${HOME}/nodevenv" -path '*/bin/node' 2>/dev/null | head -1)"
fi

mkdir -p "$PUBLIC"
cat > "${PUBLIC}/.htaccess" <<HTACCESS
# DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION BEGIN
PassengerAppRoot "${APP}"
PassengerBaseURI "/"
PassengerNodejs "${NODE_BIN}"
PassengerAppType node
PassengerStartupFile app.cjs
# DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION END
HTACCESS

echo "Создан ${PUBLIC}/.htaccess:"
cat "${PUBLIC}/.htaccess"

echo ""
echo "==> Готово!"
echo "В cPanel → Node.js App:"
echo "  Application mode: Production"
echo "  Startup file: app.cjs"
echo "  Нажмите Restart"
echo ""
echo "Проверка: curl -s http://127.0.0.1:\${PORT:-3000}/api/health 2>/dev/null || curl -s https://montis-beverages.uz/api/health"
