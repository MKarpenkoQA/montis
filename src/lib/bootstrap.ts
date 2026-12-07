import type { Language, SiteContent } from "../content/types";
import { defaultSiteContent, defaultSiteMedia } from "../content/defaults";
import { languageFromPath } from "../content/seo";

declare global {
  interface Window {
    __MONTIS_CONTENT__?: SiteContent;
    __MONTIS_LANG__?: Language;
  }
}

/**
 * Контент, который сервер встроил прямо в HTML. С ним сайт не ждёт запрос к
 * /api/content и не «мигает» старыми текстами из сборки.
 */
export const getEmbeddedContent = (): SiteContent | null => {
  if (typeof window === "undefined") return null;
  const embedded = window.__MONTIS_CONTENT__;
  if (!embedded || typeof embedded !== "object" || !embedded.translations) return null;
  return {
    ...defaultSiteContent,
    ...embedded,
    catalog: embedded.catalog ?? defaultSiteContent.catalog,
    faq: embedded.faq ?? defaultSiteContent.faq,
    stores: embedded.stores ?? defaultSiteContent.stores,
    documents: embedded.documents ?? defaultSiteContent.documents,
    media: { ...defaultSiteMedia, ...embedded.media },
  };
};

export const getInitialContent = (): SiteContent => getEmbeddedContent() ?? defaultSiteContent;

export const getInitialLanguage = (): Language => {
  if (typeof window === "undefined") return "ru";
  return languageFromPath(window.location.pathname) ?? window.__MONTIS_LANG__ ?? "ru";
};
