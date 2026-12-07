#!/usr/bin/env bash
# Автодеплой MONTIS, шаг 2 из 2: обновление на хостинге (aHOST / cPanel).
#
# Шаг 1 — GitHub Actions (.github/workflows/deploy.yml) после каждого push в master
# кладёт готовый пакет в ветку `deploy`. Этот скрипт запускается cron'ом раз в 5 минут:
#   - забирает ветку `deploy` в ~/montis-release (без истории, --depth 1);
#   - если вышла новая сборка — копирует её в ~/montis, НЕ трогая данные сервера:
#     контент из админки, резервные копии, пароль админки, загруженные файлы, node_modules;
#   - ставит зависимости, только если изменился package-lock.json;
#   - перезапускает приложение (tmp/restart.txt) и пишет строку в ~/montis-deploy/deploy.log.
#
# Установка (один раз, в cPanel → Terminal):
#   mkdir -p ~/montis-deploy && curl -fsSL https://raw.githubusercontent.com/MKarpenkoQA/montis/master/scripts/server-update.sh -o ~/montis-deploy/update.sh
#   bash ~/montis-deploy/update.sh            # первый запуск вручную
#   (crontab -l 2>/dev/null; echo '*/5 * * * * bash $HOME/montis-deploy/update.sh >/dev/null 2>&1') | crontab -
#
# Выкатить сразу, не дожидаясь cron:  bash ~/montis-deploy/update.sh
# Откатиться на прошлую сборку: в GitHub → Actions перезапустите нужный прошлый запуск.

set -euo pipefail

REPO="${MONTIS_REPO:-https://github.com/MKarpenkoQA/montis.git}"
BRANCH="${MONTIS_BRANCH:-deploy}"
APP="${MONTIS_APP:-$HOME/montis}"
REL="${MONTIS_RELEASE:-$HOME/montis-release}"
DIR="$HOME/montis-deploy"
LOG="$DIR/deploy.log"
NODE_ENV_DIR="${MONTIS_NODEVENV:-$HOME/nodevenv/montis/24}"

mkdir -p "$DIR"
log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" | tee -a "$LOG"; }

# Не запускаемся дважды одновременно
exec 9>"$DIR/.lock"
flock -n 9 || exit 0

if [[ ! -d "$REL/.git" ]]; then
  rm -rf "$REL"
  git clone -q --depth 1 --branch "$BRANCH" "$REPO" "$REL"
else
  git -C "$REL" fetch -q --depth 1 origin "$BRANCH"
  git -C "$REL" reset -q --hard FETCH_HEAD
fi

NEW_REV="$(cat "$REL/REVISION" 2>/dev/null || echo unknown)"
OLD_REV="$(cat "$APP/REVISION" 2>/dev/null || echo none)"
[[ "$NEW_REV" == "$OLD_REV" ]] && exit 0

log "Новая сборка ${NEW_REV:0:7} (было ${OLD_REV:0:7}) — обновляю"

OLD_LOCK="$(md5sum "$APP/package-lock.json" 2>/dev/null | cut -d' ' -f1 || true)"

rsync -a --delete \
  --exclude '.git/' \
  --exclude 'REVISION' \
  --exclude 'content/site.json' \
  --exclude 'content/backups/' \
  --exclude 'content/admin-auth.json' \
  --exclude 'public/media/uploads/' \
  --exclude 'node_modules' \
  --exclude '.env' \
  --exclude '.htaccess' \
  --exclude 'startup.log' \
  --exclude 'stderr.log' \
  --exclude 'tmp/' \
  "$REL/" "$APP/"

mkdir -p "$APP/content" "$APP/public/media/uploads" "$APP/tmp"
if [[ ! -f "$APP/content/site.json" && -f "$APP/content/site.default.json" ]]; then
  cp "$APP/content/site.default.json" "$APP/content/site.json"
  log "Создан content/site.json из site.default.json"
fi

NEW_LOCK="$(md5sum "$APP/package-lock.json" | cut -d' ' -f1)"
if [[ "$OLD_LOCK" != "$NEW_LOCK" || ! -e "$APP/node_modules" ]]; then
  log "Зависимости изменились — npm install"
  if [[ -f "$NODE_ENV_DIR/bin/activate" ]]; then
    # shellcheck disable=SC1091
    source "$NODE_ENV_DIR/bin/activate"
  fi
  (cd "$APP" && npm install --omit=dev --no-audit --no-fund >>"$LOG" 2>&1)
fi

cp "$REL/REVISION" "$APP/REVISION"
touch "$APP/tmp/restart.txt"
git -C "$REL" gc -q --prune=now 2>/dev/null || true
log "Готово: ${NEW_REV:0:7} выкачен, приложение перезапущено"
