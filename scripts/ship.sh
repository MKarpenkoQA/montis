#!/usr/bin/env bash
# Полный выпуск сайта одной командой:  npm run ship
#  1) ставит зависимости  2) проверяет код  3) собирает
#  4) запускает собранный сайт на http://localhost:3100 для проверки
#  5) после Enter — выкладывает на хостинг (scripts/deploy-cpanel.sh)
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> 1/5 Установка зависимостей"
npm install --no-audit --no-fund

echo "==> 2/5 Проверка кода (TypeScript)"
npm run lint

echo "==> 3/5 Сборка"
npm run build

echo "==> 4/5 Предпросмотр собранного сайта: http://localhost:3100"
PORT=3100 NODE_ENV=production node dist-server/index.cjs &
PREVIEW_PID=$!
trap 'kill $PREVIEW_PID 2>/dev/null || true' EXIT
sleep 2
echo ""
echo "   Сайт запущен на http://localhost:3100 — проверьте его."
read -r -p "   Нажмите Enter, чтобы выложить на montis-beverages.uz (Ctrl+C — отмена)… " _
kill $PREVIEW_PID 2>/dev/null || true

echo "==> 5/5 Деплой на хостинг"
DEPLOY_HOST="${DEPLOY_HOST:-montis-beverages.uz}" DEPLOY_USER="${DEPLOY_USER:-montisbe}" bash scripts/deploy-cpanel.sh

echo ""
echo "Готово: https://montis-beverages.uz"
