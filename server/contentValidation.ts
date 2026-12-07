import type { Language, SiteContent, SiteMedia, SiteSettings } from "../src/content/types.js";
import { defaultSiteMedia } from "../src/content/defaults.js";

const LANGUAGES: Language[] = ["ru", "uz", "en"];

const REQUIRED_SECTIONS = [
  "nav",
  "hero",
  "source",
  "composition",
  "purification",
  "formats",
  "distributors",
  "cta",
  "footer",
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Разрешаем только пути внутри сайта (/media/...) и https-ссылки. */
const isSafeMediaUrl = (value: unknown): value is string =>
  typeof value === "string" && value.length < 500 && (/^\/(?!\/)/.test(value) || /^https:\/\//i.test(value));

const isSafeExternalUrl = (value: unknown): value is string =>
  typeof value === "string" && (value === "" || /^https:\/\//i.test(value));

const mergeMedia = (value: unknown): SiteMedia => {
  if (!isRecord(value)) return defaultSiteMedia;

  const merged: SiteMedia = { ...defaultSiteMedia };
  for (const key of Object.keys(defaultSiteMedia) as (keyof SiteMedia)[]) {
    if (key === "purificationSteps") continue;
    const candidate = value[key];
    if (isSafeMediaUrl(candidate)) (merged[key] as string) = candidate;
  }

  const steps = Array.isArray(value.purificationSteps) ? value.purificationSteps.filter(isSafeMediaUrl) : [];
  merged.purificationSteps =
    steps.length === 4 ? (steps as SiteMedia["purificationSteps"]) : defaultSiteMedia.purificationSteps;

  return merged;
};

const parseSettings = (value: Record<string, unknown>): SiteSettings => {
  const phones = Array.isArray(value.phones) ? value.phones.filter((p): p is string => typeof p === "string") : [];
  const marquee = Array.isArray(value.distributorMarquee)
    ? value.distributorMarquee
        .filter(Array.isArray)
        .map((column) => (column as unknown[]).filter((name): name is string => typeof name === "string"))
    : [];

  for (const key of ["mapEmbedUrl", "mapExternalUrl", "instagramUrl", "telegramUrl"] as const) {
    if (value[key] !== undefined && !isSafeExternalUrl(value[key])) {
      throw new Error(`Поле «${key}» должно быть ссылкой https:// или пустым`);
    }
  }

  const yandexMetrikaId = typeof value.yandexMetrikaId === "string" ? value.yandexMetrikaId.trim() : "";
  if (yandexMetrikaId && !/^\d{5,12}$/.test(yandexMetrikaId)) {
    throw new Error("Номер счётчика Яндекс.Метрики — только цифры, например 12345678");
  }
  const ga4Id = typeof value.ga4Id === "string" ? value.ga4Id.trim().toUpperCase() : "";
  if (ga4Id && !/^G-[A-Z0-9]{4,16}$/.test(ga4Id)) {
    throw new Error("ID Google Analytics 4 должен выглядеть как G-XXXXXXXXXX");
  }

  return {
    phones,
    yandexMetrikaId,
    ga4Id,
    address: typeof value.address === "string" ? value.address : "",
    mapEmbedUrl: typeof value.mapEmbedUrl === "string" ? value.mapEmbedUrl : "",
    mapExternalUrl: typeof value.mapExternalUrl === "string" ? value.mapExternalUrl : "",
    instagramUrl: typeof value.instagramUrl === "string" ? value.instagramUrl : "",
    telegramUrl: typeof value.telegramUrl === "string" ? value.telegramUrl : "",
    distributorMarquee: marquee,
  };
};

/** Validate and narrow an untrusted payload to SiteContent. */
export const parseSiteContent = (value: unknown): SiteContent => {
  if (!isRecord(value)) {
    throw new Error("Контент должен быть объектом");
  }

  if (!isRecord(value.settings)) {
    throw new Error("Отсутствует блок settings");
  }

  if (!isRecord(value.translations)) {
    throw new Error("Отсутствует блок translations");
  }

  for (const language of LANGUAGES) {
    const bundle = value.translations[language];
    if (!isRecord(bundle)) {
      throw new Error(`Отсутствует перевод: ${language}`);
    }
    for (const section of REQUIRED_SECTIONS) {
      if (!isRecord(bundle[section])) {
        throw new Error(`В переводе «${language}» нет раздела «${section}»`);
      }
    }
  }

  return {
    ...(value as SiteContent),
    meta: {
      updatedAt:
        isRecord(value.meta) && typeof value.meta.updatedAt === "string" ? value.meta.updatedAt : new Date(0).toISOString(),
      migrations:
        isRecord(value.meta) && Array.isArray(value.meta.migrations)
          ? value.meta.migrations.filter((id): id is string => typeof id === "string")
          : [],
    },
    media: mergeMedia(value.media),
    settings: parseSettings(value.settings),
  };
};
