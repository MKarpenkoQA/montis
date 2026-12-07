import type { Language, SiteContent } from "../src/content/types.js";
import { LANGUAGE_PATHS, LANGUAGES, PRIVACY_PATHS } from "../src/content/seo.js";

/**
 * Политика конфиденциальности (RU / UZ / EN) — отдельная лёгкая страница,
 * рендерится сервером, без JS. Контакты берутся из настроек сайта.
 *
 * ВАЖНО: текст — типовой шаблон под фактическую работу сайта (форм нет,
 * есть журналы сервера, cookie аналитики и сессии админки). Перед публикацией
 * его стоит показать юристу.
 */

const OPERATOR = {
  ru: {
    name: "Иностранное предприятие ООО «Steinbrau»",
    address: "Республика Узбекистан, Ташкентская область, Юкоричирчикский район, пос. Бордонкуль, МСГ Мирабад, 27",
  },
  uz: {
    name: "«Steinbrau» MChJ xorijiy korxonasi",
    address: "O‘zbekiston Respublikasi, Toshkent viloyati, Yuqorichirchiq tumani, Bordonko‘l QFY, Mirobod MFY, 27",
  },
  en: {
    name: "Foreign Enterprise Steinbrau LLC",
    address: "27 Mirobod, Bordonkul, Yukorichirchik District, Tashkent Region, Republic of Uzbekistan",
  },
} as const;

const INN = "311001070";
const UPDATED = "07.12.2026";

type Section = { h: string; p: string[] };

const TEXT: Record<Language, { title: string; back: string; intro: string; sections: Section[]; contacts: string; inn: string; updated: string }> = {
  ru: {
    title: "Политика конфиденциальности",
    back: "← На главную",
    intro:
      "Настоящая политика описывает, какие данные обрабатываются при посещении сайта montis-beverages.uz и как они защищаются. Политика составлена в соответствии с Законом Республики Узбекистан от 2 июля 2019 года № ЗРУ-547 «О персональных данных».",
    sections: [
      { h: "1. Оператор", p: ["Оператором данных является {name}, ИНН {inn}, адрес: {address}."] },
      {
        h: "2. Какие данные мы получаем",
        p: [
          "На сайте нет форм регистрации и заказов — мы не просим вводить имя, телефон или e-mail.",
          "При посещении автоматически обрабатываются технические данные: IP-адрес, тип браузера и устройства, адреса просмотренных страниц, дата и время визита. Они записываются в журналы сервера хостинга.",
          "Если на сайте включены сервисы веб-аналитики (Яндекс.Метрика, Google Analytics), они используют файлы cookie и собирают обезличенную статистику посещений: источники переходов, просмотренные страницы, клики по телефону и ссылкам.",
          "Когда вы звоните по номеру с сайта или пишете нам в мессенджер, данные обрабатываются по правилам оператора связи и соответствующего сервиса.",
        ],
      },
      {
        h: "3. Зачем",
        p: [
          "Чтобы сайт работал корректно и безопасно (защита от атак, диагностика ошибок).",
          "Чтобы понимать, какие разделы полезны посетителям, и улучшать сайт.",
        ],
      },
      {
        h: "4. Cookie",
        p: [
          "Сайт использует технические cookie и локальное хранилище браузера (например, чтобы не показывать заставку повторно) и, если подключены, cookie сервисов аналитики. Отключить cookie можно в настройках браузера — основные функции сайта продолжат работать.",
        ],
      },
      {
        h: "5. Передача третьим лицам",
        p: [
          "Мы не продаём и не передаём данные третьим лицам, кроме случаев, предусмотренных законодательством, а также поставщиков, которые обеспечивают работу сайта: хостинг-провайдера, сервисов веб-аналитики и карт. Эти сервисы обрабатывают данные по собственным политикам конфиденциальности.",
        ],
      },
      {
        h: "6. Хранение и защита",
        p: [
          "Сайт размещён у хостинг-провайдера в Республике Узбекистан. Соединение защищено протоколом HTTPS, доступ к управлению сайтом ограничен паролем. Журналы сервера хранятся не дольше, чем это необходимо для целей, указанных выше.",
        ],
      },
      {
        h: "7. Ваши права",
        p: [
          "Вы вправе получить сведения об обработке ваших данных, потребовать их уточнения или удаления и отозвать согласие на обработку, обратившись к нам по контактам ниже.",
        ],
      },
      { h: "8. Изменения", p: ["Мы можем обновлять эту политику. Актуальная версия всегда опубликована на этой странице."] },
    ],
    contacts: "Контакты",
    inn: "ИНН",
    updated: "Редакция от",
  },
  uz: {
    title: "Maxfiylik siyosati",
    back: "← Bosh sahifa",
    intro:
      "Ushbu siyosat montis-beverages.uz saytiga tashrif buyurilganda qanday ma’lumotlar qayta ishlanishi va ular qanday himoyalanishini tavsiflaydi. Siyosat O‘zbekiston Respublikasining 2019-yil 2-iyuldagi O‘RQ-547-son «Shaxsga doir ma’lumotlar to‘g‘risida»gi Qonuniga muvofiq tuzilgan.",
    sections: [
      { h: "1. Operator", p: ["Ma’lumotlar operatori — {name}, STIR {inn}, manzil: {address}."] },
      {
        h: "2. Qanday ma’lumotlar olinadi",
        p: [
          "Saytda ro‘yxatdan o‘tish va buyurtma shakllari yo‘q — biz ism, telefon yoki e-mail kiritishni so‘ramaymiz.",
          "Tashrif vaqtida texnik ma’lumotlar avtomatik qayta ishlanadi: IP-manzil, brauzer va qurilma turi, ko‘rilgan sahifalar, tashrif sanasi va vaqti. Ular xosting serveri jurnallariga yoziladi.",
          "Agar saytda veb-analitika xizmatlari (Yandex.Metrika, Google Analytics) yoqilgan bo‘lsa, ular cookie fayllaridan foydalanadi va tashriflar bo‘yicha shaxsiylashtirilmagan statistika yig‘adi.",
          "Saytdagi raqamga qo‘ng‘iroq qilganingizda yoki messenjerda yozganingizda ma’lumotlar aloqa operatori va tegishli xizmat qoidalariga ko‘ra qayta ishlanadi.",
        ],
      },
      {
        h: "3. Nima uchun",
        p: [
          "Sayt to‘g‘ri va xavfsiz ishlashi uchun (hujumlardan himoya, xatolarni aniqlash).",
          "Qaysi bo‘limlar foydali ekanini tushunish va saytni yaxshilash uchun.",
        ],
      },
      {
        h: "4. Cookie",
        p: [
          "Sayt texnik cookie va brauzerning lokal xotirasidan, shuningdek ulangan bo‘lsa, analitika xizmatlarining cookie fayllaridan foydalanadi. Cookie’ni brauzer sozlamalarida o‘chirish mumkin — saytning asosiy funksiyalari ishlashda davom etadi.",
        ],
      },
      {
        h: "5. Uchinchi shaxslarga berish",
        p: [
          "Biz ma’lumotlarni sotmaymiz va uchinchi shaxslarga bermaymiz, qonunchilikda nazarda tutilgan hollar hamda sayt ishini ta’minlovchi yetkazib beruvchilar (xosting, veb-analitika va xarita xizmatlari) bundan mustasno.",
        ],
      },
      {
        h: "6. Saqlash va himoya",
        p: [
          "Sayt O‘zbekiston Respublikasidagi xosting provayderida joylashgan. Ulanish HTTPS orqali himoyalangan, saytni boshqarishga kirish parol bilan cheklangan.",
        ],
      },
      {
        h: "7. Sizning huquqlaringiz",
        p: [
          "Siz ma’lumotlaringiz qayta ishlanishi haqida ma’lumot olish, ularni aniqlashtirish yoki o‘chirishni talab qilish va roziligingizni qaytarib olish huquqiga egasiz — quyidagi kontaktlar orqali murojaat qiling.",
        ],
      },
      { h: "8. O‘zgarishlar", p: ["Biz ushbu siyosatni yangilashimiz mumkin. Amaldagi tahriri doimo shu sahifada e’lon qilinadi."] },
    ],
    contacts: "Kontaktlar",
    inn: "STIR",
    updated: "Tahrir sanasi",
  },
  en: {
    title: "Privacy Policy",
    back: "← Home",
    intro:
      "This policy explains what data is processed when you visit montis-beverages.uz and how it is protected. It has been prepared in accordance with Law of the Republic of Uzbekistan No. ZRU-547 “On Personal Data” of 2 July 2019.",
    sections: [
      { h: "1. Data controller", p: ["The data controller is {name}, TIN {inn}, address: {address}."] },
      {
        h: "2. What data we receive",
        p: [
          "The website has no registration or order forms — we do not ask you to enter your name, phone number or e-mail.",
          "Technical data is processed automatically when you visit: IP address, browser and device type, pages viewed, date and time of the visit. It is recorded in the hosting server logs.",
          "If web analytics services (Yandex Metrica, Google Analytics) are enabled, they use cookies to collect anonymised visit statistics.",
          "When you call a number listed on the site or message us, the data is processed under the rules of your carrier and the respective service.",
        ],
      },
      {
        h: "3. Why",
        p: ["To keep the website working correctly and securely.", "To understand which sections are useful and improve the website."],
      },
      {
        h: "4. Cookies",
        p: [
          "The website uses technical cookies and browser local storage and, if enabled, analytics cookies. You can disable cookies in your browser settings; the core features of the site will keep working.",
        ],
      },
      {
        h: "5. Sharing",
        p: [
          "We do not sell or share data with third parties, except where required by law and with providers that keep the website running (hosting, web analytics and map services), which process data under their own privacy policies.",
        ],
      },
      {
        h: "6. Storage and security",
        p: [
          "The website is hosted by a provider in the Republic of Uzbekistan. Connections are protected with HTTPS and access to site management is password-protected.",
        ],
      },
      {
        h: "7. Your rights",
        p: [
          "You may request information about the processing of your data, ask for it to be corrected or deleted, and withdraw your consent by contacting us using the details below.",
        ],
      },
      { h: "8. Changes", p: ["We may update this policy. The current version is always published on this page."] },
    ],
    contacts: "Contacts",
    inn: "TIN",
    updated: "Version of",
  },
};

const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const privacyLanguageFromPath = (pathname: string): Language | null => {
  const clean = pathname.replace(/\/+$/, "");
  if (clean === "/privacy") return "ru";
  if (clean === "/uz/privacy") return "uz";
  if (clean === "/en/privacy") return "en";
  return null;
};

export const renderPrivacyPage = (content: SiteContent, lang: Language, siteUrl: string): string => {
  const t = TEXT[lang];
  const op = OPERATOR[lang];
  const fill = (text: string) =>
    escapeHtml(text).replace("{name}", escapeHtml(op.name)).replace("{inn}", INN).replace("{address}", escapeHtml(op.address));
  const phones = content.settings.phones.filter(Boolean);
  const alternates = LANGUAGES.map(
    (code) => `<link rel="alternate" hreflang="${code}" href="${siteUrl}${PRIVACY_PATHS[code]}" />`,
  ).join("\n    ");

  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(t.title)} — MONTIS</title>
    <meta name="description" content="${escapeHtml(t.title)} MONTIS — ${escapeHtml(op.name)}" />
    <link rel="canonical" href="${siteUrl}${PRIVACY_PATHS[lang]}" />
    ${alternates}
    <link rel="icon" type="image/png" href="/media/logo-montis-icon.png" />
    <style>
      :root { color-scheme: light; }
      body { margin: 0; background: #f4f1ec; color: #213033; font: 16px/1.65 "Golos Text Variable", "Golos Text", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
      header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px clamp(16px, 4vw, 48px); border-bottom: 1px solid rgba(33,48,51,.1); }
      header img { height: 32px; width: auto; display: block; }
      nav a { color: #1A2B56; text-decoration: none; font-size: 12px; font-weight: 600; letter-spacing: .18em; text-transform: uppercase; margin-left: 14px; }
      nav a[aria-current="true"] { color: #2a9fc4; }
      main { max-width: 760px; margin: 0 auto; padding: clamp(32px, 6vw, 72px) clamp(16px, 4vw, 32px) 80px; }
      h1 { color: #1A2B56; font-size: clamp(32px, 5vw, 48px); line-height: 1.1; letter-spacing: -.02em; margin: 0 0 24px; font-weight: 500; }
      h2 { color: #1A2B56; font-size: 20px; margin: 36px 0 8px; font-weight: 600; }
      p { margin: 0 0 12px; }
      a { color: #1A2B56; }
      .back { display: inline-block; margin-bottom: 28px; font-size: 14px; text-decoration: none; }
      .card { margin-top: 40px; padding: 20px 24px; border-radius: 20px; background: #fff; border: 1px solid rgba(33,48,51,.08); }
      .muted { color: rgba(33,48,51,.6); font-size: 14px; }
    </style>
  </head>
  <body>
    <header>
      <a href="${LANGUAGE_PATHS[lang]}" aria-label="MONTIS"><img src="${escapeHtml(content.media.logo)}" alt="MONTIS" /></a>
      <nav>${LANGUAGES.map(
        (code) => `<a href="${PRIVACY_PATHS[code]}" hreflang="${code}"${code === lang ? ' aria-current="true"' : ""}>${code}</a>`,
      ).join("")}</nav>
    </header>
    <main>
      <a class="back" href="${LANGUAGE_PATHS[lang]}">${escapeHtml(t.back)}</a>
      <h1>${escapeHtml(t.title)}</h1>
      <p>${fill(t.intro)}</p>
      ${t.sections.map((section) => `<h2>${escapeHtml(section.h)}</h2>\n      ${section.p.map((p) => `<p>${fill(p)}</p>`).join("\n      ")}`).join("\n      ")}
      <div class="card">
        <h2 style="margin-top:0">${escapeHtml(t.contacts)}</h2>
        <p>${escapeHtml(op.name)}<br />${escapeHtml(t.inn)} ${INN}<br />${escapeHtml(op.address)}</p>
        ${phones.length ? `<p>${phones.map((phone) => `<a href="tel:${phone.replace(/[^\d+]/g, "")}">${escapeHtml(phone)}</a>`).join("<br />")}</p>` : ""}
        <p class="muted">${escapeHtml(t.updated)} ${UPDATED}</p>
      </div>
    </main>
  </body>
</html>
`;
};
