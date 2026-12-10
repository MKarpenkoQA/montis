import type { Language, SeoMeta, SiteContent } from "./types";

export const LANGUAGES: Language[] = ["ru", "uz", "en"];

/** Адрес страницы для каждого языка. Русский — основной, на корне сайта. */
export const LANGUAGE_PATHS: Record<Language, string> = {
  ru: "/",
  uz: "/uz/",
  en: "/en/",
};

/** Страница политики конфиденциальности для каждого языка (рендерится сервером). */
export const PRIVACY_PATHS: Record<Language, string> = {
  ru: "/privacy/",
  uz: "/uz/privacy/",
  en: "/en/privacy/",
};

/** Тексты по умолчанию; в админке (раздел SEO) их можно переопределить. */
export const DEFAULT_SEO: Record<Language, SeoMeta> = {
  ru: {
    title: "Питьевая вода MONTIS — артезианская вода 210 м | Ташкент",
    description:
      "Питьевая вода MONTIS из артезианской скважины 210 м в пойме Чирчика (Ташкентская обл.). Без газа и с газом, 0,5 / 1 / 1,5 л, минерализация менее 90 мг/л.",
  },
  uz: {
    title: "MONTIS ichimlik suvi — 210 m artezian suv | Toshkent",
    description:
      "MONTIS ichimlik suvi — Chirchiq qayiridagi 210 m artezian quduqdan (Toshkent vil.). Gazsiz va gazli, 0,5 / 1 / 1,5 l, minerallashuv 90 mg/l dan kam.",
  },
  en: {
    title: "MONTIS Drinking Water — Artesian Water from 210 m | Tashkent",
    description:
      "MONTIS drinking water from a 210 m artesian well in the Chirchik River floodplain near Tashkent. Still and sparkling, 0.5 / 1 / 1.5 L, minerals under 90 mg/L.",
  },
};

export const getSeo = (content: SiteContent, lang: Language): SeoMeta => {
  const custom = content.translations[lang]?.seo;
  return {
    title: custom?.title?.trim() || DEFAULT_SEO[lang].title,
    description: custom?.description?.trim() || DEFAULT_SEO[lang].description,
  };
};

export const languageFromPath = (pathname: string): Language | null => {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/" || clean === "/ru") return "ru";
  if (clean === "/uz") return "uz";
  if (clean === "/en") return "en";
  return null;
};
