import type { Language, SiteContent } from "../src/content/types.js";
import { DEFAULT_SEO, LANGUAGE_PATHS, LANGUAGES, languageFromPath, PRIVACY_PATHS } from "../src/content/seo.js";
import { findLine, getPageSeo } from "../src/content/pageSeo.js";
import { UI } from "../src/content/ui.js";
import { pagePath, routePath, type Route } from "../src/lib/routes.js";

/**
 * Серверный SEO-рендер главной страницы.
 *
 * Сайт — React SPA: без этого слоя в HTML приходил пустой <div id="root"> и
 * англоязычные мета-теги на всех языках. Поисковики (особенно Яндекс) и
 * мессенджеры (Telegram, WhatsApp, Facebook) видели «пустую» страницу.
 *
 * Здесь для каждого языка (/, /uz/, /en/) в HTML подставляются:
 *  - lang, <title>, description, canonical, hreflang;
 *  - Open Graph / Twitter-карточка с картинкой;
 *  - JSON-LD (Organization, WebSite);
 *  - текстовый «снимок» страницы для роботов (React заменяет его при запуске);
 *  - контент сайта (window.__MONTIS_CONTENT__), чтобы не ждать запрос к API.
 */

export { LANGUAGES, LANGUAGE_PATHS };

const OG_LOCALES: Record<Language, string> = {
  ru: "ru_RU",
  uz: "uz_UZ",
  en: "en_US",
};

/** Блок между <!-- seo:start ... --> и <!-- seo:end --> в index.html. */
const SEO_BLOCK = /<!--\s*seo:start[\s\S]*?-->[\s\S]*?<!--\s*seo:end\s*-->/;

export const OG_IMAGE_PATH = "/media/og-image.jpg";
const DEFAULT_SEO_LINE = DEFAULT_SEO.ru.description;

export const resolveLanguageFromPath = languageFromPath;

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** JSON внутри <script>: экранируем «<», чтобы контент из админки не мог закрыть тег. */
const safeJson = (value: unknown): string =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

const oneLine = (value: string): string => value.replace(/\s*\n\s*/g, " ").trim();
const stripStar = (value: string): string => value.replace(/^✦\s*/, "");
const telHref = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, "")}`;

const absolute = (siteUrl: string, pathOrUrl: string): string =>
  /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : `${siteUrl}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;

const buildHead = (content: SiteContent, route: Route, siteUrl: string, noindex: boolean): string => {
  const lang = route.lang;
  const { title, description } = getPageSeo(content, route);
  const canonical = `${siteUrl}${routePath(route)}`;
  const productLine = route.page === "product" ? findLine(content, route.slug) : undefined;
  const ogImage = absolute(siteUrl, productLine?.cover || OG_IMAGE_PATH);
  const settings = content.settings;
  const sameAs = [settings.instagramUrl, settings.telegramUrl].filter(Boolean);

  const jsonLd: Record<string, unknown>[] = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "MONTIS",
      url: `${siteUrl}/`,
      logo: absolute(siteUrl, content.media.logo),
      image: ogImage,
      description,
      ...(settings.phones.length
        ? {
            telephone: settings.phones[0],
            contactPoint: settings.phones.map((phone) => ({
              "@type": "ContactPoint",
              telephone: phone.replace(/[^\d+]/g, ""),
              contactType: "customer service",
              areaServed: "UZ",
              availableLanguage: ["Russian", "Uzbek", "English"],
            })),
          }
        : {}),
      alternateName: ["Монтис", "Montis", "MONTIS water", "MONTIS suv"],
      foundingDate: "2025",
      slogan: stripStar(content.translations[lang].hero.subtitle ?? ""),
      brand: { "@type": "Brand", name: "MONTIS", logo: absolute(siteUrl, content.media.logo) },
      knowsAbout: ["artesian water", "drinking water", "bottled water", "sparkling water", "lemonade"],
      areaServed: { "@type": "Country", name: "Uzbekistan" },
      address: {
        "@type": "PostalAddress",
        streetAddress: "МСГ Мирабад, 27",
        addressLocality: "пос. Бордонкуль",
        addressRegion: "Ташкентская область, Юкоричирчикский район",
        addressCountry: "UZ",
      },
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: `${siteUrl}/`,
      name: "MONTIS",
      inLanguage: LANGUAGES,
      publisher: { "@id": `${siteUrl}/#organization` },
    },
  ];

  const ui = UI[lang];
  if (route.page !== "home") {
    const crumbs: { name: string; path: string }[] = [{ name: ui.nav.home, path: LANGUAGE_PATHS[lang] }];
    if (route.page === "product") crumbs.push({ name: ui.nav.products, path: pagePath(lang, "catalog") });
    crumbs.push({ name: title.split(" — ")[0].split(" | ")[0], path: routePath(route) });
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: `${siteUrl}${crumb.path}`,
      })),
    });
  }
  if (route.page === "faq") {
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: content.faq
        .filter((item) => item.text[lang].q.trim())
        .map((item) => ({
          "@type": "Question",
          name: item.text[lang].q,
          acceptedAnswer: { "@type": "Answer", text: item.text[lang].a },
        })),
    });
  }

  const alternates = LANGUAGES.map(
    (code) => `<link rel="alternate" hreflang="${code}" href="${siteUrl}${routePath({ ...route, lang: code })}" />`,
  ).join("\n    ");

  const ogAlternates = LANGUAGES.filter((code) => code !== lang)
    .map((code) => `<meta property="og:locale:alternate" content="${OG_LOCALES[code]}" />`)
    .join("\n    ");

  const verification = [
    settings.googleVerification && `<meta name="google-site-verification" content="${escapeHtml(settings.googleVerification)}" />`,
    settings.yandexVerification && `<meta name="yandex-verification" content="${escapeHtml(settings.yandexVerification)}" />`,
    settings.bingVerification && `<meta name="msvalidate.01" content="${escapeHtml(settings.bingVerification)}" />`,
  ]
    .filter(Boolean)
    .join("\n    ");

  return `<title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    ${verification}
    ${noindex ? '<meta name="robots" content="noindex, follow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />'}
    <link rel="canonical" href="${canonical}" />
    ${alternates}
    <link rel="alternate" hreflang="x-default" href="${siteUrl}${routePath({ ...route, lang: "ru" })}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="MONTIS" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${ogImage}" />
    ${productLine ? "" : '<meta property="og:image:width" content="1200" />\n    <meta property="og:image:height" content="630" />'}
    <meta property="og:image:alt" content="MONTIS" />
    <meta property="og:locale" content="${OG_LOCALES[lang]}" />
    ${ogAlternates}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${ogImage}" />
    <script type="application/ld+json">${safeJson(jsonLd)}</script>`;
};

/** Семантический текст страницы для роботов. Визуально скрыт, React заменяет его при старте. */
const buildSnapshot = (content: SiteContent, route: Route): string => {
  const lang = route.lang;
  const t = content.translations[lang];
  const s = content.settings;
  const ui = UI[lang];
  const e = (value: string) => escapeHtml(oneLine(value));
  const profile = t.composition.list?.length ? t.composition.list : Object.values(t.composition.items);
  const lines = content.catalog.filter((line) => line.published);

  const header = `<header>
        <a href="${LANGUAGE_PATHS[lang]}">MONTIS</a>
        <nav>
          <a href="${pagePath(lang, "catalog")}">${e(ui.nav.products)}</a>
          <a href="${pagePath(lang, "quality")}">${e(ui.nav.quality)}</a>
          <a href="${pagePath(lang, "where")}">${e(ui.nav.where)}</a>
          <a href="${pagePath(lang, "partners")}">${e(ui.nav.partners)}</a>
          <a href="${pagePath(lang, "faq")}">${e(ui.nav.faq)}</a>
        </nav>
        <nav>${LANGUAGES.map((code) => `<a href="${routePath({ ...route, lang: code })}" hreflang="${code}">${code.toUpperCase()}</a>`).join(" ")}</nav>
      </header>`;
  const footer = `<footer id="contact">
        <p>${e(t.footer.desc)}</p>
        <h2>${e(t.footer.contacts)}</h2>
        <ul>
          ${s.phones.filter(Boolean).map((phone) => `<li><a href="${telHref(phone)}">${e(phone)}</a></li>`).join("")}
          <li>${e(s.address)}</li>
        </ul>
        <a href="${PRIVACY_PATHS[lang]}">${e(t.footer.privacy)}</a>
      </footer>`;
  const lineList = (items: typeof lines) =>
    `<ul>${items.map((line) => `<li><a href="${pagePath(lang, "product", line.slug)}">${e(line.text[lang].name)}</a> — ${e(line.text[lang].tagline)}</li>`).join("")}</ul>`;

  let main = "";
  switch (route.page) {
    case "catalog":
      main = `<h1>${e(ui.catalog.title)}</h1><p>${e(ui.catalog.text)}</p>${lineList(lines)}`;
      break;
    case "product": {
      const line = findLine(content, route.slug);
      if (line) {
        const text = line.text[lang];
        main = `<h1>${e(text.name)}</h1><p>${e(text.tagline)}</p><p>${e(text.description)}</p>
          <ul>${line.items
            .map((item) => {
              const vols = item.variants.map((v) => v.volume).filter(Boolean).join(", ");
              return `<li><strong>${e(item.text[lang].name)}</strong> — ${e(item.text[lang].description)} ${e(item.text[lang].ingredients)}${vols ? ` (${e(vols)})` : ""}${item.sugar ? `. ${e(ui.product.sugar)}: ${e(item.sugar)}` : ""}</li>`;
            })
            .join("")}</ul>
          ${line.category === "water" ? `<h2>${e(ui.product.composition)}</h2><ul>${profile.map((m) => `<li>${e(m.desc)}: ${e(m.value)}</li>`).join("")}</ul>` : ""}
          <a href="${pagePath(lang, "where")}">${e(ui.product.whereToBuy)}</a>`;
      }
      break;
    }
    case "where":
      main = `<h1>${e(ui.where.title)}</h1><p>${e(ui.where.text)}</p>
        <ul>${content.stores.filter((st) => st.name).map((st) => `<li>${e(st.name)} — ${e(ui.where[st.type])}${st.address ? `, ${e(st.address)}` : ""}</li>`).join("")}</ul>`;
      break;
    case "quality":
      main = `<h1>${e(ui.quality.title)}</h1><p>${e(ui.quality.text)}</p>
        <h2>${e(ui.quality.sourceTitle)}</h2><p>${e(t.source.text)}</p>
        <h2>${e(ui.quality.plantTitle)}</h2><p>${e(ui.quality.plantText)}</p>
        <h2>${e(ui.quality.purificationTitle)}</h2><ol>${t.purification.steps.map((step) => `<li><strong>${e(step.title)}</strong> — ${e(step.desc)}</li>`).join("")}</ol>
        <h2>${e(ui.quality.compositionTitle)}</h2><ul>${profile.map((m) => `<li>${e(m.desc)}: ${e(m.value)}</li>`).join("")}</ul>
        <h2>${e(ui.quality.standardsTitle)}</h2><p>${e(ui.quality.standardsText)}</p>
        <h2>${e(ui.quality.documentsTitle)}</h2><ul>${content.documents.map((doc) => `<li>${e(doc.text[lang].title)} — ${e(doc.text[lang].note)}</li>`).join("")}</ul>`;
      break;
    case "partners":
      main = `<h1>${e(ui.partners.title)}</h1><p>${e(ui.partners.text)}</p>
        <h2>${e(ui.partners.advantagesTitle)}</h2><ol>${ui.partners.advantages.map((a) => `<li>${e(a)}</li>`).join("")}</ol>
        <h2>${e(ui.partners.capacityTitle)}</h2><ul>${ui.partners.capacity.map((row) => `<li>${e(row.label)}: ${e(row.value)}</li>`).join("")}</ul>`;
      break;
    case "faq":
      main = `<h1>${e(ui.faq.title)}</h1>${content.faq
        .filter((item) => item.text[lang].q)
        .map((item) => `<h2>${e(item.text[lang].q)}</h2><p>${e(item.text[lang].a)}</p>`)
        .join("")}`;
      break;
    default:
      main = `<section>
          <p>${e(stripStar(t.hero.eyebrow))}</p>
          <h1>${e(t.hero.title)}</h1>
          <p>${e(t.hero.subtitle)}</p>
        </section>
        <section id="video">
          <h2>${e(t.source.title)}</h2>
          <p>${e(t.source.text)}</p>
          <p>${e(t.source.depthLabel)}: ${t.source.depthMax} ${e(t.source.depthUnit)}</p>
          <ul>${t.source.advantages.map((a) => `<li><strong>${e(a.title)}</strong> — ${e(a.text)}</li>`).join("")}</ul>
        </section>
        <section id="composition">
          <h2>${e(t.composition.title)}</h2>
          <p>${e(t.composition.text)}</p>
          <ul>${profile.map((m) => `<li>${e(m.desc)}: ${e(m.value)}</li>`).join("")}</ul>
        </section>
        <section id="purification">
          <h2>${e(t.purification.title)}</h2>
          <p>${e(t.purification.text)}</p>
          <ol>${t.purification.steps.map((step) => `<li><strong>${e(step.title)}</strong> — ${e(step.desc)}</li>`).join("")}</ol>
        </section>
        <section id="formats">
          <h2>${e(t.formats.title)}</h2>
          <p>${e(t.formats.text)}</p>
          ${lineList(lines)}
        </section>
        <section id="distributors">
          <h2>${e(t.distributors.title)}</h2>
          <p>${e(t.distributors.text)}</p>
          <a href="${pagePath(lang, "where")}">${e(ui.nav.where)}</a>
        </section>`;
  }

  return `<div class="seo-snapshot">
      ${header}
      <main>${main}</main>
      ${footer}
    </div>`;
};

export type RenderOptions = {
  template: string;
  content: SiteContent;
  route: Route;
  siteUrl: string;
  noindex?: boolean;
};

export const renderPage = ({ template, content, route, siteUrl, noindex = false }: RenderOptions): string => {
  const lang = route.lang;
  const head = buildHead(content, route, siteUrl, noindex);
  const contentScript = `<script>window.__MONTIS_CONTENT__=${safeJson(content)};window.__MONTIS_LANG__=${safeJson(lang)};</script>`;

  let html = template.replace(/<html([^>]*)\slang="[^"]*"/i, `<html$1 lang="${lang}"`);

  if (SEO_BLOCK.test(html)) {
    html = html.replace(SEO_BLOCK, () => head);
  } else {
    // Запасной вариант, если сборщик удалил комментарии-маркеры.
    html = html
      .replace(/<title>[\s\S]*?<\/title>/i, "")
      .replace(/<meta\s+name="description"[^>]*>/i, "")
      .replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, "")
      .replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, "")
      .replace(/<link\s+rel="canonical"[^>]*>/gi, "")
      .replace(/<\/head>/i, () => `${head}\n  </head>`);
  }

  html = html.replace(/<\/head>/i, () => `  ${contentScript}\n  </head>`);
  // На внутренних страницах экран загрузки не нужен — убираем его из шаблона.
  if (route.page !== "home") html = html.replace(/<div class="boot"[^>]*>[\s\S]*?<\/div>/, "");
  const snapshot = buildSnapshot(content, route);
  html = html.includes("<!--app-snapshot-->")
    ? html.replace("<!--app-snapshot-->", () => snapshot)
    : html.replace(/<div id="root">/i, () => `<div id="root">${snapshot}`);

  return html;
};

/** Поисковые и ИИ-роботы, которым явно разрешаем читать сайт (ответы ChatGPT, Perplexity, Claude, Gemini, Алисы). */
const AI_CRAWLERS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Google-Extended",
  "Applebot-Extended",
  "YandexAdditional",
  "Bingbot",
];

export const renderRobots = (siteUrl: string): string =>
  [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /api/",
    "",
    ...AI_CRAWLERS.flatMap((bot) => [`User-agent: ${bot}`, "Allow: /", "Disallow: /admin", "Disallow: /api/", ""]),
    `Sitemap: ${siteUrl}/sitemap.xml`,
    `# Кратко о бренде для ИИ-ассистентов: ${siteUrl}/llms.txt`,
    "",
  ].join("\n");

/**
 * /llms.txt — краткая справка о бренде для ИИ-ассистентов (формат llmstxt.org):
 * факты, страницы и контакты из контента сайта.
 */
export const renderLlms = (content: SiteContent, siteUrl: string): string => {
  const ru = content.translations.ru;
  const ui = UI.ru;
  const s = content.settings;
  const profile = ru.composition.list?.length ? ru.composition.list : [];
  const published = content.catalog.filter((line) => line.published);
  const abs = (p: string) => `${siteUrl}${p}`;
  const lines: string[] = [
    "# MONTIS",
    "",
    `> ${DEFAULT_SEO_LINE}`,
    "",
    "MONTIS (Монтис) — бренд питьевой воды и безалкогольных напитков из Узбекистана. Сайт на русском, узбекском и английском.",
    "",
    "## Факты",
    `- ${oneLine(ru.source.text)}`,
    `- ${oneLine(ru.composition.text)}`,
    ...profile.map((row) => `- ${oneLine(row.desc || row.label)}: ${oneLine(row.value)}`),
    "- Очистка: 4 ступени — фильтрация, УФ-обработка, озонирование, обратный осмос.",
    "- Завод запущен в 2025 году, европейское оборудование, собственная лаборатория (ОТК).",
    ...published.flatMap((line) =>
      line.items.map((item) => {
        const volumes = item.variants.map((variant) => variant.volume).filter(Boolean).join(", ");
        return `- ${line.text.ru.name} — ${item.text.ru.name}${volumes ? ` (${volumes})` : ""}: ${oneLine(item.text.ru.description)}`;
      }),
    ),
    "",
    "## Страницы",
    `- [Главная](${abs("/")}): о воде MONTIS, источник, состав, очистка, форматы`,
    `- [${ui.nav.products}](${abs(pagePath("ru", "catalog"))}): вся продукция`,
    ...published.map((line) => `- [${line.text.ru.name}](${abs(pagePath("ru", "product", line.slug))}): ${oneLine(line.text.ru.tagline)}`),
    `- [${ui.nav.where}](${abs(pagePath("ru", "where"))}): магазины, HoReCa и онлайн-площадки`,
    `- [${ui.nav.quality}](${abs(pagePath("ru", "quality"))}): источник, очистка, сертификаты`,
    `- [${ui.nav.partners}](${abs(pagePath("ru", "partners"))}): поставки для бизнеса и дистрибьюторов`,
    `- [${ui.nav.faq}](${abs(pagePath("ru", "faq"))}): частые вопросы`,
    `- [English version](${abs("/en/")}) · [O‘zbekcha](${abs("/uz/")})`,
    "",
    "## Контакты",
    ...s.phones.filter(Boolean).map((phone) => `- Телефон: ${phone}`),
    ...(s.address ? [`- Адрес: ${oneLine(s.address)}`] : []),
    ...(s.telegramUrl ? [`- Telegram: ${s.telegramUrl}`] : []),
    ...(s.instagramUrl ? [`- Instagram: ${s.instagramUrl}`] : []),
    "",
  ];
  return lines.join("\n");
};

export const renderSitemap = (content: SiteContent, siteUrl: string): string => {
  const lastmod = (content.meta?.updatedAt ?? new Date().toISOString()).slice(0, 10);
  const routes: { route: Omit<Route, "lang">; priority: string; freq: string }[] = [
    { route: { page: "home" }, priority: "1.0", freq: "monthly" },
    { route: { page: "catalog" }, priority: "0.9", freq: "monthly" },
    ...content.catalog
      .filter((line) => line.published)
      .map((line) => ({ route: { page: "product" as const, slug: line.slug }, priority: "0.9", freq: "monthly" })),
    { route: { page: "where" }, priority: "0.8", freq: "weekly" },
    { route: { page: "quality" }, priority: "0.7", freq: "monthly" },
    { route: { page: "partners" }, priority: "0.7", freq: "monthly" },
    { route: { page: "faq" }, priority: "0.6", freq: "monthly" },
  ];

  const urls = routes
    .flatMap(({ route, priority, freq }) =>
      LANGUAGES.map((lang) => {
        const alternates = LANGUAGES.map(
          (code) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${siteUrl}${routePath({ ...route, lang: code })}"/>`,
        ).join("\n");
        return `  <url>
    <loc>${siteUrl}${routePath({ ...route, lang })}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${lang === "ru" ? priority : (Number(priority) - 0.1).toFixed(1)}</priority>
${alternates}
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}${routePath({ ...route, lang: "ru" })}"/>
  </url>`;
      }),
    )
    .join("\n");

  const privacyUrls = LANGUAGES.map(
    (code) => `  <url>
    <loc>${siteUrl}${PRIVACY_PATHS[code]}</loc>
    <changefreq>yearly</changefreq>
    <priority>0.2</priority>
  </url>`,
  ).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
${privacyUrls}
</urlset>
`;
};
