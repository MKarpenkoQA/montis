export type Language = "ru" | "uz" | "en";

export type Advantage = { title: string; text: string };
export type PurificationStep = { title: string; desc: string };
export type FormatCard = {
  volume: string;
  desc: string;
  image: string;
  sparkImage: string;
  sparkLabel: string;
};
export type MineralItem = { label: string; value: string; desc: string };

export type Localized<T> = Record<Language, T>;

export type SeoMeta = {
  /** Заголовок вкладки и сниппета в поиске (до ~60 символов). */
  title: string;
  /** Описание для поиска и превью ссылок (до ~160 символов). */
  description: string;
};

export type TranslationBundle = {
  seo?: SeoMeta;
  nav: { source: string; composition: string; purification: string; contact: string };
  buy: string;
  hero: { eyebrow: string; title: string; subtitle: string };
  source: {
    eyebrow: string;
    title: string;
    text: string;
    introLine: string;
    scrollHint: string;
    depthLabel: string;
    depthUnit: string;
    depthMax: number;
    depthScale: number[];
    advantages: Advantage[];
  };
  composition: {
    eyebrow: string;
    title: string;
    text: string;
    mineralization: string;
    mineralizationDesc: string;
    mineralizationValue: string;
    mineralizationUnit: string;
    tableTitle: string;
    bottleImage: string;
    /** Показатели воды списком (из протокола/КП). Если задан — используется вместо items. */
    list?: MineralItem[];
    items: Record<"ca" | "mg" | "na" | "hco3" | "k" | "so4", MineralItem>;
  };
  purification: {
    eyebrow: string;
    title: string;
    text: string;
    steps: PurificationStep[];
  };
  formats: {
    eyebrow: string;
    title: string;
    text: string;
    stillLabel: string;
    cards: FormatCard[];
  };
  distributors: {
    eyebrow: string;
    title: string;
    text: string;
    offline: string;
    mapTitle: string;
    mapLink: string;
  };
  cta: { eyebrow: string; title: string; button: string };
  footer: {
    desc: string;
    contacts: string;
    nav: string;
    brand: string;
    rights: string;
    privacy: string;
    terms: string;
  };
};

export type SiteSettings = {
  phones: string[];
  address: string;
  mapEmbedUrl: string;
  mapExternalUrl: string;
  instagramUrl: string;
  telegramUrl: string;
  distributorMarquee: string[][];
  /** Номер счётчика Яндекс.Метрики (только цифры). Пусто — Метрика не подключается. */
  yandexMetrikaId?: string;
  /** Идентификатор Google Analytics 4 (G-XXXXXXX). Пусто — GA4 не подключается. */
  ga4Id?: string;
  /** Коды подтверждения сайта для вебмастерских сервисов (content из мета-тега). */
  googleVerification?: string;
  yandexVerification?: string;
  bingVerification?: string;
};

export type SiteMedia = {
  heroVideo: string;
  /** Вертикальная облегчённая версия hero-видео для телефонов (720×1080). */
  heroVideoMobile: string;
  heroPoster: string;
  /**
   * Картинка вместо видео на компьютере (экраны от 1024 px). Пустая строка —
   * показываем видео. Телефоны и планшеты всегда видят видео.
   */
  heroDesktopImage: string;
  /** Тон картинки: "light" — светлый фон, текст hero тёмно-синий; "dark" — белый текст. */
  heroDesktopTone: "light" | "dark";
  logo: string;
  logoIcon: string;
  sourceVideo: string;
  sourcePoster: string;
  sourceMobileImage: string;
  purificationSteps: [string, string, string, string];
  ctaBackground: string;
  /** Фото-блок на главной: большое фото и фото сбоку. */
  lifestyleMain: string;
  lifestyleSide: string;
};

/* ---------- Каталог ---------- */

export type CatalogCategory = "water" | "drinks";
export type CatalogBadge = "" | "new" | "soon" | "limited";
export type CatalogPackaging = "pet" | "can" | "glass";

export type CatalogVariant = {
  /** Объём, например «0,5 л». Пусто — объём не показывается. */
  volume: string;
  image: string;
  /** Штук в блоке (упаковке). */
  packCount?: number;
};

export type CatalogItem = {
  id: string;
  /** Цвет вкуса/вида (hex) — акценты на странице продукта. */
  accent: string;
  carbonated: boolean;
  badge: CatalogBadge;
  /** Сахар на 100 мл, например «4 г». Пусто — не показывается (для воды). */
  sugar: string;
  variants: CatalogVariant[];
  /** Фото для галереи на странице продукта (широкие кадры). */
  gallery?: string[];
  text: Localized<{ name: string; description: string; ingredients: string }>;
};

export type CatalogLine = {
  slug: string;
  category: CatalogCategory;
  /** Неопубликованная линейка видна только по ссылке с ?preview */
  published: boolean;
  /** Основной цвет линейки (hex). */
  accent: string;
  /** Светлый фон карточки и страницы линейки (hex). */
  surface: string;
  cover: string;
  packaging: CatalogPackaging;
  text: Localized<{ name: string; tagline: string; description: string }>;
  items: CatalogItem[];
};

export type FaqItem = { id: string; text: Localized<{ q: string; a: string }> };

export type StoreType = "online" | "retail" | "horeca";
export type Store = { id: string; name: string; type: StoreType; url: string; address: string };

export type QualityDocument = {
  id: string;
  /** Превью документа (картинка). */
  image: string;
  /** Файл для скачивания (PDF или картинка). Пусто — открывается превью. */
  file: string;
  text: Localized<{ title: string; note: string }>;
};

export type SiteContent = {
  meta: { updatedAt: string; migrations?: string[] };
  settings: SiteSettings;
  media: SiteMedia;
  translations: Record<Language, TranslationBundle>;
  catalog: CatalogLine[];
  faq: FaqItem[];
  stores: Store[];
  documents: QualityDocument[];
};
