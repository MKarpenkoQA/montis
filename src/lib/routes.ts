import type { Language } from "../content/types";
import { LANGUAGE_PATHS } from "../content/seo";

/**
 * Маршруты сайта — общие для браузера и сервера (SEO-рендер, sitemap).
 * У каждого языка свой префикс: «/» (ru), «/uz/», «/en/».
 */
export type PageId = "home" | "catalog" | "product" | "where" | "quality" | "partners" | "faq";
export type Route = { lang: Language; page: PageId; slug?: string };

export const PAGE_SEGMENTS: Record<Exclude<PageId, "home" | "product">, string> = {
  catalog: "products",
  where: "where-to-buy",
  quality: "quality",
  partners: "partners",
  faq: "faq",
};

const SEGMENT_TO_PAGE = Object.fromEntries(Object.entries(PAGE_SEGMENTS).map(([page, segment]) => [segment, page])) as Record<
  string,
  PageId
>;

/** Разбирает путь. null — такой страницы нет (404). */
export const parseRoute = (pathname: string): Route | null => {
  const parts = pathname.split("/").filter(Boolean);
  let lang: Language = "ru";
  if (parts[0] === "uz" || parts[0] === "en" || parts[0] === "ru") {
    lang = parts.shift() as Language;
  }
  if (parts.length === 0) return { lang, page: "home" };
  const page = SEGMENT_TO_PAGE[parts[0]];
  if (!page) return null;
  if (page === "catalog" && parts.length === 2 && /^[a-z0-9-]+$/.test(parts[1])) {
    return { lang, page: "product", slug: parts[1] };
  }
  if (parts.length === 1) return { lang, page };
  return null;
};

/** Канонический путь страницы (всегда со слешем на конце). */
export const routePath = (route: Route): string => {
  const base = LANGUAGE_PATHS[route.lang];
  if (route.page === "home") return base;
  if (route.page === "product") return `${base}${PAGE_SEGMENTS.catalog}/${route.slug}/`;
  return `${base}${PAGE_SEGMENTS[route.page]}/`;
};

export const pagePath = (lang: Language, page: PageId, slug?: string): string => routePath({ lang, page, slug });

/** Ссылка на секцию главной страницы (например, #composition) с любой страницы. */
export const homeAnchor = (lang: Language, id: string): string => `${LANGUAGE_PATHS[lang]}#${id}`;
