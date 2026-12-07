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
    title: "MONTIS — артезианская вода с глубины 210 м | Ташкент",
    description:
      "Столовая природная вода MONTIS из артезианской скважины глубиной более 210 м в пойме реки Чирчик. 4 ступени очистки, минерализация менее 90 мг/л, без газа и с газом, 0,5 / 1 / 1,5 л.",
  },
  uz: {
    title: "MONTIS — 210 m chuqurlikdan artezian suvi | Toshkent",
    description:
      "Chirchiq daryosi qayiridagi 210 metrdan chuqur artezian quduqdan olingan MONTIS tabiiy osh suvi. 4 bosqichli tozalash, minerallashuv 90 mg/l dan kam, gazsiz va gazli, 0,5 / 1 / 1,5 l.",
  },
  en: {
    title: "MONTIS — Artesian Water from 210 m Deep | Uzbekistan",
    description:
      "MONTIS natural table water from an artesian well over 210 m deep in the Chirchik River floodplain. 4-stage purification, mineralization under 90 mg/L, still and sparkling, 0.5 / 1 / 1.5 L.",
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
