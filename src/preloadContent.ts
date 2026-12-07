import { injectNearFoldHints } from "./mediaManifest";
import { resolveMediaUrl } from "./lib/mediaUrl";
import { getHeroPosterSrc } from "./lib/heroMedia";
import type { SiteMedia } from "./content/types";

/*
 * Раньше прелоадер на компьютере скачивал hero-видео (9,6 МБ) ЦЕЛИКОМ в память
 * (blob) и только потом показывал сайт — на среднем интернете это 5–15 секунд
 * белого экрана с процентами, на медленном — ещё дольше. Теперь ждём только
 * лёгкие критичные ресурсы (логотип, постер, шрифт), а видео стримится
 * обычным образом поверх постера (moov-атом в начале файла — старт мгновенный).
 */

const loadImage = (src: string): Promise<void> =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => resolve();
    image.decoding = "async";
    image.src = src;
  });

const waitForFonts = (): Promise<void> => {
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (!fonts?.ready) return Promise.resolve();
  return fonts.ready.then(() => undefined).catch(() => undefined);
};

/** Phase 1: critical above-the-fold assets for the preloader. */
export const preloadCriticalContent = async (media: SiteMedia): Promise<void> => {
  await Promise.all([loadImage(resolveMediaUrl(media.logo)), loadImage(getHeroPosterSrc(media)), waitForFonts()]);
};

/** Phase 2: near-fold media via idle callback — does not block main thread. */
export const prefetchSecondaryContent = (): void => {
  const run = () => {
    injectNearFoldHints();
  };

  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(run, { timeout: 2500 });
  } else {
    setTimeout(run, 200);
  }
};
