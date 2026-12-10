import type {
  CatalogItem,
  CatalogLine,
  FaqItem,
  Language,
  QualityDocument,
  SiteContent,
  SiteMedia,
  SiteSettings,
  Store,
} from "../src/content/types.js";
import { defaultSiteContent, defaultSiteMedia } from "../src/content/defaults.js";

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
    if (key === "purificationSteps" || key === "heroDesktopTone") continue;
    const candidate = value[key];
    if (isSafeMediaUrl(candidate)) (merged[key] as string) = candidate;
    // Фото-блок можно отключить, очистив поле в админке.
    else if (candidate === "" && (key === "lifestyleMain" || key === "lifestyleSide" || key === "heroDesktopImage")) merged[key] = "";
  }

  if (value.heroDesktopTone === "light" || value.heroDesktopTone === "dark") merged.heroDesktopTone = value.heroDesktopTone;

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

  // Коды подтверждения: принимаем и сам код, и целиком вставленный мета-тег.
  const verification = (key: string, label: string): string => {
    const raw = typeof value[key] === "string" ? (value[key] as string).trim() : "";
    const code = (raw.match(/content=["']([^"']+)["']/i)?.[1] ?? raw).trim();
    if (code && !/^[A-Za-z0-9_\-]{6,120}$/.test(code)) throw new Error(`Код подтверждения ${label}: вставьте значение content из мета-тега`);
    return code;
  };

  return {
    phones,
    yandexMetrikaId,
    ga4Id,
    googleVerification: verification("googleVerification", "Google"),
    yandexVerification: verification("yandexVerification", "Яндекса"),
    bingVerification: verification("bingVerification", "Bing"),
    address: typeof value.address === "string" ? value.address : "",
    mapEmbedUrl: typeof value.mapEmbedUrl === "string" ? value.mapEmbedUrl : "",
    mapExternalUrl: typeof value.mapExternalUrl === "string" ? value.mapExternalUrl : "",
    instagramUrl: typeof value.instagramUrl === "string" ? value.instagramUrl : "",
    telegramUrl: typeof value.telegramUrl === "string" ? value.telegramUrl : "",
    distributorMarquee: marquee,
  };
};

/* ---------- Каталог, FAQ, точки продаж, документы ---------- */

const str = (value: unknown, max = 4000): string => (typeof value === "string" ? value.slice(0, max) : "");
const color = (value: unknown, fallback: string): string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : fallback;
const media = (value: unknown): string => (isSafeMediaUrl(value) ? value : "");
const slugify = (value: unknown, fallback: string): string => {
  const slug = str(value, 80).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || fallback;
};

const localized = <T extends Record<string, string>>(value: unknown, keys: (keyof T)[]): Record<Language, T> => {
  const source = isRecord(value) ? value : {};
  return Object.fromEntries(
    LANGUAGES.map((lang) => {
      const entry = isRecord(source[lang]) ? (source[lang] as Record<string, unknown>) : {};
      return [lang, Object.fromEntries(keys.map((key) => [key, str(entry[key as string])])) as T];
    }),
  ) as Record<Language, T>;
};

const parseItem = (value: unknown, index: number): CatalogItem => {
  const item = isRecord(value) ? value : {};
  const variants = Array.isArray(item.variants) ? item.variants.filter(isRecord) : [];
  const badge = ["new", "soon", "limited"].includes(item.badge as string) ? (item.badge as CatalogItem["badge"]) : "";
  return {
    id: slugify(item.id, `item-${index + 1}`),
    accent: color(item.accent, "#2a9fc4"),
    carbonated: Boolean(item.carbonated),
    badge,
    sugar: str(item.sugar, 40),
    variants: variants.slice(0, 12).map((variant) => ({
      volume: str(variant.volume, 40),
      image: media(variant.image),
      ...(Number.isFinite(Number(variant.packCount)) && Number(variant.packCount) > 0
        ? { packCount: Math.round(Number(variant.packCount)) }
        : {}),
    })),
    ...(Array.isArray(item.gallery) ? { gallery: item.gallery.filter(isSafeMediaUrl).slice(0, 6) } : {}),
    text: localized<{ name: string; description: string; ingredients: string }>(item.text, ["name", "description", "ingredients"]),
  };
};

const parseCatalog = (value: unknown): CatalogLine[] => {
  if (!Array.isArray(value)) return defaultSiteContent.catalog;
  const seen = new Set<string>();
  return value.filter(isRecord).slice(0, 40).map((line, index) => {
    let slug = slugify(line.slug, `line-${index + 1}`);
    while (seen.has(slug)) slug = `${slug}-${index + 1}`;
    seen.add(slug);
    return {
      slug,
      category: line.category === "drinks" ? "drinks" : "water",
      published: Boolean(line.published),
      accent: color(line.accent, "#1A2B56"),
      surface: color(line.surface, "#f4f1ec"),
      cover: media(line.cover),
      packaging: line.packaging === "can" || line.packaging === "glass" ? line.packaging : "pet",
      text: localized<{ name: string; tagline: string; description: string }>(line.text, ["name", "tagline", "description"]),
      items: (Array.isArray(line.items) ? line.items : []).slice(0, 40).map(parseItem),
    };
  });
};

const parseFaq = (value: unknown): FaqItem[] =>
  Array.isArray(value)
    ? value.filter(isRecord).slice(0, 100).map((item, index) => ({
        id: slugify(item.id, `q-${index + 1}`),
        text: localized<{ q: string; a: string }>(item.text, ["q", "a"]),
      }))
    : defaultSiteContent.faq;

const parseStores = (value: unknown): Store[] =>
  Array.isArray(value)
    ? value.filter(isRecord).slice(0, 300).map((store, index) => {
        const url = str(store.url, 500).trim();
        if (url && !/^https:\/\//i.test(url)) throw new Error(`Ссылка точки продаж «${str(store.name, 60)}» должна начинаться с https://`);
        return {
          id: slugify(store.id, `store-${index + 1}`),
          name: str(store.name, 120),
          type: store.type === "online" || store.type === "horeca" ? store.type : "retail",
          url,
          address: str(store.address, 300),
        };
      })
    : defaultSiteContent.stores;

const parseDocuments = (value: unknown): QualityDocument[] =>
  Array.isArray(value)
    ? value.filter(isRecord).slice(0, 50).map((doc, index) => ({
        id: slugify(doc.id, `doc-${index + 1}`),
        image: media(doc.image),
        file: media(doc.file),
        text: localized<{ title: string; note: string }>(doc.text, ["title", "note"]),
      }))
    : defaultSiteContent.documents;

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
    catalog: parseCatalog(value.catalog),
    faq: parseFaq(value.faq),
    stores: parseStores(value.stores),
    documents: parseDocuments(value.documents),
  };
};
