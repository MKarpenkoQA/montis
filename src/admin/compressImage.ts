/**
 * Сжатие картинок прямо в браузере перед загрузкой в админке.
 *
 * Сервер на хостинге отдаёт загруженные файлы как есть, поэтому фото с телефона
 * или PNG из дизайна на 3–10 МБ заметно утяжеляли сайт. Здесь картинка
 * уменьшается до MAX_SIDE по длинной стороне и перекодируется в WebP (с
 * сохранением прозрачности). Видео, GIF и уже небольшие файлы не трогаем.
 */
const MAX_SIDE = 2560;
const QUALITY = 0.82;
const SKIP_BELOW_BYTES = 250 * 1024;

const loadBitmap = async (file: File): Promise<ImageBitmap | HTMLImageElement> => {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file);
    } catch {
      // старый Safari — пробуем через <img>
    }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Не удалось прочитать изображение"));
    };
    image.src = url;
  });
};

export type CompressResult = { file: File; compressed: boolean; before: number; after: number };

export const compressImage = async (file: File): Promise<CompressResult> => {
  const unchanged = { file, compressed: false, before: file.size, after: file.size };
  if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) return unchanged;

  const bitmap = await loadBitmap(file);
  const width = "naturalWidth" in bitmap ? bitmap.naturalWidth : bitmap.width;
  const height = "naturalHeight" in bitmap ? bitmap.naturalHeight : bitmap.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  if (scale === 1 && file.size < SKIP_BELOW_BYTES) return unchanged;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) return unchanged;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if ("close" in bitmap) bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", QUALITY));
  // Браузер без WebP-кодировщика вернёт PNG/null — тогда загружаем оригинал.
  if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return unchanged;

  const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
  return { file: new File([blob], name, { type: "image/webp" }), compressed: true, before: file.size, after: blob.size };
};

export const formatBytes = (bytes: number): string =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} МБ` : `${Math.max(1, Math.round(bytes / 1024))} КБ`;
