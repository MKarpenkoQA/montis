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
    title: "MONTIS — натуральная артезианская вода с глубины 430 м | Ташкент",
    description:
      "Артезианская питьевая вода MONTIS из защищённого источника с глубины 430 метров. Слабоминерализованная (до 0,2 г/л), газированная и негазированная, 0,5 / 1 / 1,5 л. Где купить в Ташкенте.",
  },
  uz: {
    title: "MONTIS — 430 m chuqurlikdan tabiiy artezian suvi | Toshkent",
    description:
      "MONTIS artezian ichimlik suvi 430 metr chuqurlikdagi himoyalangan manbadan. Kam minerallashgan (0,2 g/l gacha), gazli va gazsiz, 0,5 / 1 / 1,5 l. Toshkentda qayerdan sotib olish mumkin.",
  },
  en: {
    title: "MONTIS — Natural Artesian Water from 430 m Deep | Uzbekistan",
    description:
      "MONTIS artesian drinking water from a protected spring 430 meters underground. Low mineralization (up to 0.2 g/L), still and sparkling, 0.5 / 1 / 1.5 L. Where to buy in Tashkent.",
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
