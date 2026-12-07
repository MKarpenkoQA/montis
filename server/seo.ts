import type { Language, SiteContent } from "../src/content/types.js";
import { getSeo, LANGUAGE_PATHS, LANGUAGES, languageFromPath, PRIVACY_PATHS } from "../src/content/seo.js";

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

const buildHead = (content: SiteContent, lang: Language, siteUrl: string, noindex: boolean): string => {
  const { title, description } = getSeo(content, lang);
  const canonical = `${siteUrl}${LANGUAGE_PATHS[lang]}`;
  const ogImage = absolute(siteUrl, OG_IMAGE_PATH);
  const settings = content.settings;
  const sameAs = [settings.instagramUrl, settings.telegramUrl].filter(Boolean);

  const jsonLd = [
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
      address: {
        "@type": "PostalAddress",
        addressLocality: "Tashkent",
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

  const alternates = LANGUAGES.map(
    (code) => `<link rel="alternate" hreflang="${code}" href="${siteUrl}${LANGUAGE_PATHS[code]}" />`,
  ).join("\n    ");

  const ogAlternates = LANGUAGES.filter((code) => code !== lang)
    .map((code) => `<meta property="og:locale:alternate" content="${OG_LOCALES[code]}" />`)
    .join("\n    ");

  return `<title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    ${noindex ? '<meta name="robots" content="noindex, follow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />'}
    <link rel="canonical" href="${canonical}" />
    ${alternates}
    <link rel="alternate" hreflang="x-default" href="${siteUrl}/" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="MONTIS" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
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
const buildSnapshot = (content: SiteContent, lang: Language): string => {
  const t = content.translations[lang];
  const s = content.settings;
  const e = (value: string) => escapeHtml(oneLine(value));
  const partners = Array.from(new Set(s.distributorMarquee.flat()));
  const minerals = Object.values(t.composition.items);

  return `<div class="seo-snapshot">
      <header>
        <a href="${LANGUAGE_PATHS[lang]}">MONTIS</a>
        <nav>
          <a href="#video">${e(t.nav.source)}</a>
          <a href="#composition">${e(t.nav.composition)}</a>
          <a href="#purification">${e(t.nav.purification)}</a>
          <a href="#contact">${e(t.nav.contact)}</a>
        </nav>
        <nav>${LANGUAGES.map((code) => `<a href="${LANGUAGE_PATHS[code]}" hreflang="${code}">${code.toUpperCase()}</a>`).join(" ")}</nav>
      </header>
      <main>
        <section>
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
          <ul>${minerals.map((m) => `<li>${e(m.label)}: ${e(m.value)} — ${e(m.desc)}</li>`).join("")}</ul>
          <p>${e(t.composition.tableTitle)}: ${e(t.composition.mineralizationValue)} ${e(t.composition.mineralizationUnit)}. ${e(t.composition.mineralization)}. ${e(t.composition.mineralizationDesc)}</p>
        </section>
        <section id="purification">
          <h2>${e(t.purification.title)}</h2>
          <p>${e(t.purification.text)}</p>
          <ol>${t.purification.steps.map((step) => `<li><strong>${e(step.title)}</strong> — ${e(step.desc)}</li>`).join("")}</ol>
        </section>
        <section id="formats">
          <h2>${e(t.formats.title)}</h2>
          <p>${e(t.formats.text)}</p>
          <ul>${t.formats.cards.map((card) => `<li>MONTIS ${e(card.volume)} — ${e(card.desc)} (${e(t.formats.stillLabel)} / ${e(card.sparkLabel)})</li>`).join("")}</ul>
        </section>
        <section id="distributors">
          <h2>${e(t.distributors.title)}</h2>
          <p>${e(t.distributors.text)}</p>
          ${partners.length ? `<p>${partners.map(e).join(", ")}</p>` : ""}
          ${s.mapExternalUrl ? `<a href="${escapeHtml(s.mapExternalUrl)}">${e(t.distributors.mapLink)}</a>` : ""}
        </section>
        <section id="cta">
          <h2>${e(t.cta.title)}</h2>
        </section>
      </main>
      <footer id="contact">
        <p>${e(t.footer.desc)}</p>
        <h2>${e(t.footer.contacts)}</h2>
        <ul>
          ${s.phones.map((phone) => `<li><a href="${telHref(phone)}">${e(phone)}</a></li>`).join("")}
          <li>${e(s.address)}</li>
        </ul>
      </footer>
    </div>`;
};

export type RenderOptions = {
  template: string;
  content: SiteContent;
  lang: Language;
  siteUrl: string;
  noindex?: boolean;
};

export const renderPage = ({ template, content, lang, siteUrl, noindex = false }: RenderOptions): string => {
  const head = buildHead(content, lang, siteUrl, noindex);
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
  const snapshot = buildSnapshot(content, lang);
  html = html.includes("<!--app-snapshot-->")
    ? html.replace("<!--app-snapshot-->", () => snapshot)
    : html.replace(/<div id="root">/i, () => `<div id="root">${snapshot}`);

  return html;
};

export const renderRobots = (siteUrl: string): string =>
  ["User-agent: *", "Allow: /", "Disallow: /admin", "Disallow: /api/", "", `Sitemap: ${siteUrl}/sitemap.xml`, ""].join("\n");

export const renderSitemap = (content: SiteContent, siteUrl: string): string => {
  const lastmod = (content.meta?.updatedAt ?? new Date().toISOString()).slice(0, 10);
  const alternates = LANGUAGES.map(
    (code) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${siteUrl}${LANGUAGE_PATHS[code]}"/>`,
  ).join("\n");
  const urls = LANGUAGES.map(
    (code) => `  <url>
    <loc>${siteUrl}${LANGUAGE_PATHS[code]}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${code === "ru" ? "1.0" : "0.8"}</priority>
${alternates}
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/"/>
  </url>`,
  ).join("\n");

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
