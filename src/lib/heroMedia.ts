import { defaultSiteMedia } from "../content/defaults";
import type { SiteMedia } from "../content/types";
import { isDesktopViewport, shouldPrefetch } from "./networkAware";
import { resolveMediaUrl } from "./mediaUrl";
import { getOptimalMediaUrl, normalizeMediaPath } from "./responsiveMedia";

const DEFAULT_MOBILE_POSTER = "/media/montis-hero-mobile-poster.webp";

/**
 * Видео для телефона: вертикальная версия (720×1080, ~3,6 МБ) вместо 1080p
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

export const getHeroVideoSrc = (media: SiteMedia): string =>
  resolveMediaUrl(isDesktopViewport() ? media.heroVideo : getMobileVideo(media));

export const getHeroPosterSrc = (media: SiteMedia): string => {
  if (!isDesktopViewport() && usesDefaultMobileVideo(media) && media.heroPoster === defaultSiteMedia.heroPoster) {
    return resolveMediaUrl(DEFAULT_MOBILE_POSTER);
  }
  const posterPath = normalizeMediaPath(media.heroPoster);
  return posterPath ? getOptimalMediaUrl(posterPath) : resolveMediaUrl(media.heroPoster);
};

/** Не грузим фоновое видео при «Экономии трафика», медленной сети и prefers-reduced-motion. */
export const shouldPlayHeroVideo = (): boolean => {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return shouldPrefetch();
};
