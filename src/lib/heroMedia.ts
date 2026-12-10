import { defaultSiteMedia } from "../content/defaults";
import type { SiteMedia } from "../content/types";
import { isDesktopViewport, shouldPrefetch } from "./networkAware";
import { resolveMediaUrl } from "./mediaUrl";
import { getOptimalMediaUrl, normalizeMediaPath } from "./responsiveMedia";

/**
 * Версия мобильного ролика: файлы /media/* кешируются у посетителей на неделю,
 * поэтому при замене ролика под тем же именем меняем ?v=, чтобы новый ролик
 * показался сразу. Менять вместе с preload в index.html.
 */
const MOBILE_HERO_VERSION = "2";
const withVersion = (url: string) => `${url}${url.includes("?") ? "&" : "?"}v=${MOBILE_HERO_VERSION}`;
const DEFAULT_MOBILE_POSTER = withVersion("/media/montis-hero-mobile-poster.webp");

/**
 * Видео для телефона: вертикальная версия (720×1280, ~3,4 МБ) вместо 1080p
 * на 9,6 МБ. Если в админке заменили основное видео, а мобильное оставили
 * прежним — показываем основное, чтобы на телефоне не было старого ролика.
 */
const getMobileVideo = (media: SiteMedia): string => {
  const mobile = media.heroVideoMobile?.trim();
  if (!mobile) return media.heroVideo;
  const mainChanged = media.heroVideo !== defaultSiteMedia.heroVideo;
  const mobileIsDefault = mobile === defaultSiteMedia.heroVideoMobile;
  return mainChanged && mobileIsDefault ? media.heroVideo : mobile;
};

const usesDefaultMobileVideo = (media: SiteMedia): boolean => getMobileVideo(media) === defaultSiteMedia.heroVideoMobile;

export const getHeroVideoSrc = (media: SiteMedia): string => {
  if (isDesktopViewport()) return resolveMediaUrl(media.heroVideo);
  const mobile = getMobileVideo(media);
  return mobile === defaultSiteMedia.heroVideoMobile ? withVersion(resolveMediaUrl(mobile)) : resolveMediaUrl(mobile);
};

export const getHeroPosterSrc = (media: SiteMedia): string => {
  if (!isDesktopViewport() && usesDefaultMobileVideo(media) && media.heroPoster === defaultSiteMedia.heroPoster) {
    return resolveMediaUrl(DEFAULT_MOBILE_POSTER);
  }
  const posterPath = normalizeMediaPath(media.heroPoster);
  return posterPath ? getOptimalMediaUrl(posterPath) : resolveMediaUrl(media.heroPoster);
};

/** С какой ширины вместо видео показываем картинку для компьютера (на планшете она обрезалась бы по бутылке). */
const DESKTOP_IMAGE_QUERY = "(min-width: 1024px)";

/** Картинка hero для компьютера или null, если её нет / экран узкий — тогда работает видео. */
export const getHeroDesktopImage = (media: SiteMedia): { src: string; light: boolean } | null => {
  if (typeof window === "undefined") return null;
  const image = media.heroDesktopImage?.trim();
  if (!image || !window.matchMedia(DESKTOP_IMAGE_QUERY).matches) return null;
  const path = normalizeMediaPath(image);
  return { src: path ? getOptimalMediaUrl(path) : resolveMediaUrl(image), light: media.heroDesktopTone !== "dark" };
};

/** Не грузим фоновое видео при «Экономии трафика», медленной сети и prefers-reduced-motion. */
export const shouldPlayHeroVideo = (): boolean => {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return shouldPrefetch();
};
