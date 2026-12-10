#!/usr/bin/env bash
# Готовит hero-видео для сайта из исходника максимального качества.
#
#   ./scripts/encode-hero-video.sh путь/к/исходнику.mov
#
# Исходник: лучше ProRes / 4K / 1080p с битрейтом 15+ Мбит/с — именно он
# определяет качество. Пережатие уже сжатого файла качество не вернёт.
#
# Результат (в public/media/):
#   montis-hero.mp4              — компьютер, 1920×1080, ~5–8 МБ
#   montis-hero-mobile.mp4       — телефон, вертикальный кадр 720×1080, ~3–4 МБ
#   (если есть отдельный вертикальный ролик 9:16 — кодируйте его в 720×1280 без кропа
#    и поднимите MOBILE_HERO_VERSION в src/lib/heroMedia.ts)
#   montis-hero-mobile-poster.webp — первый кадр мобильной версии
#
# MOBILE_CROP_X — левый край вертикального кадра (0…1200 для 1920-исходника).
# Для текущего ролика кадр сдвигается влево на сцене с бутылками (после 13.85 c),
# чтобы бутылки целиком попадали в экран телефона.
set -euo pipefail

SRC="${1:?Укажите путь к исходному видео}"
OUT="$(cd "$(dirname "$0")/.." && pwd)/public/media"
MOBILE_CROP_X="${MOBILE_CROP_X:-if(lt(t,13.85),672,100)}"

command -v ffmpeg >/dev/null || { echo "Нужен ffmpeg: brew install ffmpeg"; exit 1; }

echo "==> Компьютер (1080p)"
ffmpeg -y -v error -stats -i "$SRC" -an \
  -vf "scale=1920:-2:flags=lanczos,fps=30" \
  -c:v libx264 -preset slow -crf 21 -maxrate 4500k -bufsize 9000k \
  -profile:v high -pix_fmt yuv420p -movflags +faststart \
  "$OUT/montis-hero.mp4"

echo "==> Телефон (вертикально 720×1080)"
ffmpeg -y -v error -stats -i "$SRC" -an \
  -vf "scale=-2:1080:flags=lanczos,crop=720:1080:'${MOBILE_CROP_X}':0,fps=30" \
  -c:v libx264 -preset slower -crf 25 -maxrate 1500k -bufsize 3000k \
  -profile:v high -pix_fmt yuv420p -movflags +faststart \
  "$OUT/montis-hero-mobile.mp4"

ffmpeg -y -v error -i "$OUT/montis-hero-mobile.mp4" -frames:v 1 -c:v libwebp -quality 75 \
  "$OUT/montis-hero-mobile-poster.webp"

ls -lh "$OUT"/montis-hero*.mp4 "$OUT/montis-hero-mobile-poster.webp"
echo "Готово. Загрузите файлы на сервер в public/media/ (или через админку → Медиа)."
