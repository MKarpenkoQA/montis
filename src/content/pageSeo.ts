import type { CatalogLine, SeoMeta, SiteContent } from "./types";
import { getSeo } from "./seo";
import { UI } from "./ui";
import type { Route } from "../lib/routes";

const clip = (text: string, max = 165) => {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
};

export const findLine = (content: SiteContent, slug?: string): CatalogLine | undefined =>
  content.catalog.find((line) => line.slug === slug);

/** Заголовок и описание страницы — одинаково для сервера (SEO) и браузера. */
export const getPageSeo = (content: SiteContent, route: Route): SeoMeta => {
  if (route.page === "home") return getSeo(content, route.lang);
  if (route.page === "product") {
    const line = findLine(content, route.slug);
    if (line) {
      const text = line.text[route.lang];
      const brand = /montis/i.test(text.name) ? "" : " | MONTIS";
      return { title: `${text.name} — ${text.tagline}${brand}`, description: clip(text.description) };
    }
    return UI[route.lang].seo.catalog;
  }
  return UI[route.lang].seo[route.page];
};
