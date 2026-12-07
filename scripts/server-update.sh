#!/usr/bin/env bash
# Автодеплой MONTIS, шаг 2 из 2: обновление на хостинге (aHOST / cPanel).
#
# Шаг 1 — GitHub Actions (.github/workflows/deploy.yml) после каждого push в master
# кладёт готовый пакет в ветку `deploy`. Этот скрипт запускается cron'ом раз в 5 минут:
#   - забирает ветку `deploy` в ~/montis-release (без истории, --depth 1);
#   - если вышла новая сборка — копирует её файлы в ~/montis, НЕ трогая данные сервера:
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

[[ -d "$APP" ]] || { log "Нет папки приложения $APP — проверьте MONTIS_APP"; exit 1; }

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

# Страховка: копия контента из админки перед обновлением (храним 5 последних)
if [[ -f "$APP/content/site.json" ]]; then
  mkdir -p "$DIR/content-backups"
  cp "$APP/content/site.json" "$DIR/content-backups/site-$(date +%Y%m%d-%H%M%S)-before-${NEW_REV:0:7}.json"
  ls -1t "$DIR/content-backups"/site-*.json 2>/dev/null | tail -n +6 | xargs -r rm -f
fi

# Копируем только файлы сборки (rsync на хостинге нет). В сборке нет данных сервера —
# content/site.json, backups, admin-auth.json, uploads, node_modules, .htaccess — поэтому
# они не перезаписываются. Удаляем только файлы, которые положила прошлая сборка и
# которых нет в новой (список — в $APP/.deploy-files); прочие файлы в папке не трогаем.
NEW_LIST="$DIR/files.new"
git -C "$REL" ls-files | grep -v '^REVISION$' | sort > "$NEW_LIST"
(cd "$REL" && tr '\n' '\0' < "$NEW_LIST" | tar --null -T - -cf -) | tar -C "$APP" -xf -

if [[ -f "$APP/.deploy-files" ]]; then
  sort "$APP/.deploy-files" | comm -23 - "$NEW_LIST" | while IFS= read -r old; do
    case "$old" in
      ""|content/site.json|content/admin-auth.json|content/backups/*|public/media/uploads/*|node_modules*|.htaccess|.env*) continue ;;
    esac
    rm -f -- "$APP/$old"
  done
fi
cp "$NEW_LIST" "$APP/.deploy-files"

mkdir -p "$APP/content" "$APP/public/media/uploads" "$APP/tmp"
if [[ ! -f "$APP/content/site.json" && -f "$APP/content/site.default.json" ]]; then
  cp "$APP/content/site.default.json" "$APP/content/site.json"
  log "Создан content/site.json из site.default.json"
fi

# Зависимости ставим, если package-lock.json отличается от того, с которым они
# в последний раз успешно установились (хэш — в $DIR/installed-lock.md5).
NEW_LOCK="$(md5sum "$APP/package-lock.json" | cut -d' ' -f1)"
INSTALLED_LOCK="$(cat "$DIR/installed-lock.md5" 2>/dev/null || true)"
if [[ "$INSTALLED_LOCK" != "$NEW_LOCK" || ! -e "$APP/node_modules" ]]; then
  log "Зависимости изменились — npm install"
  if [[ -f "$NODE_ENV_DIR/bin/activate" ]]; then
    # shellcheck disable=SC1091
    # activate от CloudLinux не совместим с `set -u`
    set +u
    source "$NODE_ENV_DIR/bin/activate"
    set -u
  fi
  (cd "$APP" && npm install --omit=dev --no-audit --no-fund >>"$LOG" 2>&1)
  echo "$NEW_LOCK" > "$DIR/installed-lock.md5"
fi

cp "$REL/REVISION" "$APP/REVISION"
touch "$APP/tmp/restart.txt"
git -C "$REL" gc -q --prune=now 2>/dev/null || true

HEALTH_URL="${MONTIS_HEALTH_URL-https://montis-beverages.uz/api/health}"
if [[ -n "$HEALTH_URL" ]]; then
  sleep 3
  if curl -fsS --max-time 30 "$HEALTH_URL" >/dev/null 2>&1; then
    log "Готово: ${NEW_REV:0:7} выкачен, сайт отвечает"
  else
    log "ВНИМАНИЕ: ${NEW_REV:0:7} выкачен, но $HEALTH_URL не отвечает — смотрите ~/montis/startup.log"
  fi
else
  log "Готово: ${NEW_REV:0:7} выкачен, приложение перезапущено"
fi
