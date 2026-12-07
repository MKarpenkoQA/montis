#!/usr/bin/env bash
# Деплой MONTIS на aHOST/cPanel через SSH.
#
# Использование:
#   export DEPLOY_HOST="montis-beverages.uz"   # или uz03.ahost.uz
#   export DEPLOY_USER="montisbe"
#   export DEPLOY_PORT="22"                    # опционально
#   ./scripts/deploy-cpanel.sh
#
# Или одной строкой:
#   DEPLOY_HOST=montis-beverages.uz DEPLOY_USER=montisbe ./scripts/deploy-cpanel.sh

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

DEPLOY_HOST="${DEPLOY_HOST:-}"
DEPLOY_USER="${DEPLOY_USER:-montisbe}"
DEPLOY_PORT="${DEPLOY_PORT:-22}"
REMOTE_APP="${REMOTE_APP:-montis}"
REMOTE_PUBLIC="${REMOTE_PUBLIC:-public_html}"

SSH_OPTS=(-p "$DEPLOY_PORT" -o StrictHostKeyChecking=accept-new)
RSYNC_SSH="ssh ${SSH_OPTS[*]}"
REMOTE="${DEPLOY_USER}@${DEPLOY_HOST}"
REMOTE_APP_DIR="/home/${DEPLOY_USER}/${REMOTE_APP}"
REMOTE_PUBLIC_DIR="/home/${DEPLOY_USER}/${REMOTE_PUBLIC}"

if [[ -z "$DEPLOY_HOST" ]]; then
  echo "Укажите хост: export DEPLOY_HOST=montis-beverages.uz"
  exit 1
fi

echo "==> 1/5 Сборка пакета локально..."
node scripts/prepare-server.mjs

echo "==> 2/5 Проверка SSH..."
ssh "${SSH_OPTS[@]}" "$REMOTE" "echo OK — подключение к ${REMOTE}"

echo "==> 3/5 Очистка старых файлов на сервере..."
ssh "${SSH_OPTS[@]}" "$REMOTE" bash -s <<REMOTE_CLEAN
set -e
APP="${REMOTE_APP_DIR}"
mkdir -p "\$APP"

# Удаляем мешающие dev-файлы (если есть)
rm -f "\$APP/index.html" "\$APP/admin.html" "\$APP/app.js"
rm -rf "\$APP/src" "\$APP/server" "\$APP/scripts"
rm -f "\$APP"/*.zip "\$APP"/montis*.zip 2>/dev/null || true

echo "Очищено: \$APP"
REMOTE_CLEAN

echo "==> 4/5 Загрузка server-deploy/ на сервер..."
# ВАЖНО: контент из админки (content/site.json + резервные копии) и загруженные
# файлы (public/media/uploads) живут только на сервере. Раньше rsync --delete
# затирал их локальной версией при каждом деплое — правки из админки пропадали.
rsync -avz --delete -e "$RSYNC_SSH" \
  --exclude 'content/site.json' \
  --exclude 'content/backups/' \
  --exclude 'content/admin-auth.json' \
  --exclude 'public/media/uploads/' \
  --exclude 'node_modules/' \
  --exclude '.env' \
  --exclude 'startup.log' \
  --exclude 'tmp/' \
  "${ROOT}/server-deploy/" \
  "${REMOTE}:${REMOTE_APP_DIR}/"

echo "==> 5/5 npm install + .htaccess + restart на сервере..."
ssh "${SSH_OPTS[@]}" "$REMOTE" bash -s <<REMOTE_SETUP
set -e
APP="${REMOTE_APP_DIR}"
PUBLIC="${REMOTE_PUBLIC_DIR}"
USER="${DEPLOY_USER}"
APP_NAME="${REMOTE_APP}"

cd "\$APP"

# Первый деплой: контента ещё нет — берём стартовую версию из пакета.
mkdir -p content public/media/uploads
if [[ ! -f content/site.json && -f content/site.default.json ]]; then
  cp content/site.default.json content/site.json
  echo "Создан content/site.json из site.default.json"
fi

# .htaccess для public_html
mkdir -p "\$PUBLIC"
NODE_BIN="/home/\${USER}/nodevenv/\${APP_NAME}/24/bin/node"
if [[ ! -x "\$NODE_BIN" ]]; then
  # попробовать найти node в nodevenv
  NODE_BIN=\$(find "/home/\${USER}/nodevenv" -path "*/bin/node" 2>/dev/null | head -1)
fi
if [[ -z "\$NODE_BIN" || ! -x "\$NODE_BIN" ]]; then
  echo "WARN: Node binary не найден в nodevenv — укажите путь в .htaccess вручную"
  NODE_BIN="/home/\${USER}/nodevenv/\${APP_NAME}/24/bin/node"
fi

cat > "\$PUBLIC/.htaccess" <<HTACCESS
# DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION BEGIN
PassengerAppRoot "\$APP"
PassengerBaseURI "/"
PassengerNodejs "\$NODE_BIN"
PassengerAppType node
PassengerStartupFile app.cjs
# DO NOT REMOVE. CLOUDLINUX PASSENGER CONFIGURATION END
HTACCESS

echo "Создан \$PUBLIC/.htaccess"
cat "\$PUBLIC/.htaccess"

# npm install (production) + перезапуск Passenger
if command -v npm >/dev/null 2>&1; then
  npm install --omit=dev
  mkdir -p tmp && touch tmp/restart.txt
else
  echo "npm не в PATH — нажмите Run NPM Install в cPanel Node.js App"
fi

echo ""
echo "Готово. Теперь в cPanel → Node.js App:"
echo "  - Application mode: Production"
echo "  - Startup file: app.cjs"
echo "  - Нажмите Restart"
echo ""
echo "Проверка: curl -s https://montis-beverages.uz/api/health"
REMOTE_SETUP

echo ""
echo "==> Деплой завершён. Перезапустите приложение в cPanel (Restart)."
