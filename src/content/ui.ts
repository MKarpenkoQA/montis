import type { Language, SeoMeta } from "./types";
import type { PageId } from "../lib/routes";

/**
 * Подписи интерфейса и тексты новых страниц (RU / UZ / EN).
 * Факты — из презентации бренда MONTIS (завод 2025 г., лаборатория, 210 м, форматы, мощности).
 */
export type UiText = {
  nav: {
    home: string;
    products: string;
    source: string;
    quality: string;
    where: string;
    /** Короткий вариант «Где купить» для кнопки в шапке на телефоне. */
    whereShort: string;
    partners: string;
    faq: string;
    contacts: string;
    menu: string;
    close: string;
    call: string;
    telegram: string;
  };
  common: { more: string; allProducts: string; skip: string; back: string; draft: string; demo: string; demoExit: string };
  badges: { new: string; soon: string; limited: string };
  catalog: { eyebrow: string; title: string; text: string; all: string; water: string; drinks: string; drinksTitle: string; drinksText: string };
  product: {
    still: string;
    sparkling: string;
    volume: string;
    pack: (count: number) => string;
    ingredients: string;
    sugar: string;
    sugarFree: string;
    composition: string;
    whereToBuy: string;
    other: string;
    packaging: { pet: string; can: string; glass: string };
    prevFlavor: string;
    nextFlavor: string;
    swipeHint: string;
  };
  where: {
    eyebrow: string;
    title: string;
    text: string;
    all: string;
    online: string;
    retail: string;
    horeca: string;
    map: string;
    open: string;
    empty: string;
    partnersCta: string;
  };
  quality: {
    eyebrow: string;
    title: string;
    text: string;
    sourceTitle: string;
    plantTitle: string;
    plantText: string;
    purificationTitle: string;
    compositionTitle: string;
    standardsTitle: string;
    standardsText: string;
    storageTitle: string;
    storageText: string;
    documentsTitle: string;
    openDocument: string;
  };
  partners: {
    eyebrow: string;
    title: string;
    text: string;
    advantagesTitle: string;
    advantages: string[];
    capacityTitle: string;
    capacity: { label: string; value: string }[];
    formatsTitle: string;
    contactTitle: string;
    contactText: string;
  };
  faq: { eyebrow: string; title: string; text: string };
  seo: Record<Exclude<PageId, "home" | "product">, SeoMeta>;
};

export const UI: Record<Language, UiText> = {
  ru: {
    nav: {
      home: "Главная",
      products: "Продукция",
      source: "Источник",
      quality: "Качество",
      where: "Где купить",
      whereShort: "Где купить",
      partners: "Партнёрам",
      faq: "Вопросы",
      contacts: "Контакты",
      menu: "Меню",
      close: "Закрыть",
      call: "Позвонить",
      telegram: "Telegram",
    },
    common: { more: "Подробнее", allProducts: "Вся продукция", skip: "Пропустить", back: "Назад", draft: "Черновик — страница видна только по ссылке", demo: "Демо: видны неопубликованные линейки", demoExit: "Выйти" },
    badges: { new: "Новинка", soon: "Скоро в продаже", limited: "Лимитированная серия" },
    catalog: {
      eyebrow: "✦ Продукция",
      title: "Вода и напитки\nMONTIS",
      text: "Артезианская вода из скважины глубиной более 210 метров и напитки на её основе — для дома, офиса и дороги.",
      all: "Все",
      water: "Вода",
      drinks: "Напитки",
      drinksTitle: "Не только вода",
      drinksText: "MONTIS — бренд питьевой воды и безалкогольных напитков. Напитки готовятся на основе натурального компаунда и сока фруктов.",
    },
    product: {
      still: "Без газа",
      sparkling: "С газом",
      volume: "Объём",
      pack: (count) => `блок ${count} шт.`,
      ingredients: "Состав",
      sugar: "Сахар на 100 мл",
      sugarFree: "Без искусственных подсластителей",
      composition: "Показатели воды",
      whereToBuy: "Где купить",
      other: "Другая продукция",
      packaging: { pet: "ПЭТ-бутылка", can: "Банка", glass: "Стекло" },
      prevFlavor: "Предыдущий вкус",
      nextFlavor: "Следующий вкус",
      swipeHint: "Листайте, чтобы сменить вкус",
    },
    where: {
      eyebrow: "✦ Где купить",
      title: "MONTIS рядом\nс вами",
      text: "Магазины, рестораны и кофейни, где можно купить MONTIS, а также онлайн-площадки с доставкой.",
      all: "Все",
      online: "Онлайн",
      retail: "Магазины",
      horeca: "HoReCa",
      map: "Карта точек продаж",
      open: "Перейти",
      empty: "Скоро здесь появится список точек продаж.",
      partnersCta: "Хотите продавать MONTIS?",
    },
    quality: {
      eyebrow: "✦ Качество",
      title: "Качество\nна каждом этапе",
      text: "От скважины на территории завода до готовой бутылки — каждый этап под контролем собственной лаборатории.",
      sourceTitle: "Источник",
      plantTitle: "Завод и лаборатория",
      plantText:
        "Завод запущен в 2025 году и оснащён высокотехнологичным европейским оборудованием. На комплексе работает лаборатория контроля качества и микробиологии (ОТК), которая проверяет продукт на всех циклах производства.",
      purificationTitle: "4 ступени очистки",
      compositionTitle: "Показатели воды",
      standardsTitle: "Стандарты",
      standardsText: "Продукция соответствует требованиям UzTR:861-032:2019 и O‘zDST 950:2011 и имеет полный пакет разрешительной документации.",
      storageTitle: "Хранение",
      storageText: "Хранить вдали от солнечных лучей и влаги при температуре от +1 до +25 °C.",
      documentsTitle: "Сертификаты и документы",
      openDocument: "Открыть",
    },
    partners: {
      eyebrow: "✦ Партнёрам",
      title: "Сотрудничество\nс MONTIS",
      text: "Предлагаем поставки качественной воды и напитков для магазинов, офисов, HoReCa, дистрибьюторов и других организаций.",
      advantagesTitle: "Преимущества работы с нами",
      advantages: [
        "Стабильное качество продукции",
        "Удобные форматы упаковки",
        "Система скидок и бонусов для дистрибьюторов",
        "Маркетинговая поддержка",
        "Стабильность поставок",
        "Работа по СТМ и специальным заказам",
      ],
      capacityTitle: "Возможности производства",
      capacity: [
        { label: "Производительность, бутылок в час", value: "3 000" },
        { label: "Производительность, банок в час", value: "2 000 – 4 000" },
        { label: "Ежемесячный объём", value: "до 1 млн единиц" },
      ],
      formatsTitle: "Форматы и упаковка",
      contactTitle: "Обсудим поставки",
      contactText: "Позвоните или напишите нам в Telegram — подберём формат и условия.",
    },
    faq: {
      eyebrow: "✦ Вопросы",
      title: "Частые\nвопросы",
      text: "Коротко о воде MONTIS: источник, очистка, состав, форматы и сотрудничество.",
    },
    seo: {
      catalog: {
        title: "Вода MONTIS 0,5, 1 и 1,5 л — без газа и с газом | Продукция",
        description: "Вода MONTIS без газа и с газом в форматах 0,5 / 1 / 1,5 л и напитки на её основе. Состав, форматы упаковки и где купить.",
      },
      where: {
        title: "Где купить воду MONTIS в Ташкенте — магазины и доставка",
        description: "Супермаркеты, рестораны, кофейни и онлайн-площадки, где можно купить воду MONTIS в Узбекистане.",
      },
      quality: {
        title: "Качество MONTIS — источник 210 м, очистка, сертификаты",
        description: "Артезианская скважина глубиной более 210 м, 4 ступени очистки, собственная лаборатория, сертификат HALAL и санитарное заключение.",
      },
      partners: {
        title: "Вода оптом для бизнеса и HoReCa — поставки MONTIS | Ташкент",
        description: "Питьевая вода MONTIS оптом: поставки для магазинов, офисов, HoReCa и дистрибьюторов в Ташкенте и Узбекистане. До 1 млн единиц в месяц, работа по СТМ.",
      },
      faq: {
        title: "Вопросы о воде MONTIS — источник, состав, хранение",
        description: "Ответы на частые вопросы о воде MONTIS: откуда вода, как очищается, минерализация, форматы, сертификаты и хранение.",
      },
    },
  },
  uz: {
    nav: {
      home: "Bosh sahifa",
      products: "Mahsulotlar",
      source: "Manba",
      quality: "Sifat",
      where: "Qayerdan sotib olish",
      whereShort: "Sotib olish",
      partners: "Hamkorlarga",
      faq: "Savollar",
      contacts: "Kontaktlar",
      menu: "Menyu",
      close: "Yopish",
      call: "Qo‘ng‘iroq",
      telegram: "Telegram",
    },
    common: { more: "Batafsil", allProducts: "Barcha mahsulotlar", skip: "O‘tkazib yuborish", back: "Orqaga", draft: "Qoralama — sahifa faqat havola orqali ko‘rinadi", demo: "Demo: e’lon qilinmagan liniyalar ko‘rinadi", demoExit: "Chiqish" },
    badges: { new: "Yangi", soon: "Tez orada sotuvda", limited: "Cheklangan seriya" },
    catalog: {
      eyebrow: "✦ Mahsulotlar",
      title: "MONTIS suvi\nva ichimliklari",
      text: "210 metrdan chuqur quduqdan olingan artezian suvi va uning asosidagi ichimliklar — uy, ofis va yo‘l uchun.",
      all: "Barchasi",
      water: "Suv",
      drinks: "Ichimliklar",
      drinksTitle: "Nafaqat suv",
      drinksText: "MONTIS — ichimlik suvi va alkogolsiz ichimliklar brendi. Ichimliklar tabiiy kompaund va meva sharbati asosida tayyorlanadi.",
    },
    product: {
      still: "Gazsiz",
      sparkling: "Gazli",
      volume: "Hajm",
      pack: (count) => `blokda ${count} dona`,
      ingredients: "Tarkibi",
      sugar: "100 ml dagi shakar",
      sugarFree: "Sun’iy shirinlashtiruvchilarsiz",
      composition: "Suv ko‘rsatkichlari",
      whereToBuy: "Qayerdan sotib olish",
      other: "Boshqa mahsulotlar",
      packaging: { pet: "PET idish", can: "Banka", glass: "Shisha" },
      prevFlavor: "Oldingi ta’m",
      nextFlavor: "Keyingi ta’m",
      swipeHint: "Ta’mni almashtirish uchun suring",
    },
    where: {
      eyebrow: "✦ Qayerdan sotib olish",
      title: "MONTIS\nyoningizda",
      text: "MONTIS sotiladigan do‘konlar, restoranlar va kafelar, shuningdek yetkazib berish platformalari.",
      all: "Barchasi",
      online: "Onlayn",
      retail: "Do‘konlar",
      horeca: "HoReCa",
      map: "Sotuv nuqtalari xaritasi",
      open: "O‘tish",
      empty: "Tez orada bu yerda sotuv nuqtalari ro‘yxati paydo bo‘ladi.",
      partnersCta: "MONTIS sotmoqchimisiz?",
    },
    quality: {
      eyebrow: "✦ Sifat",
      title: "Har bosqichda\nsifat",
      text: "Zavod hududidagi quduqdan tayyor idishgacha — har bir bosqich o‘z laboratoriyamiz nazoratida.",
      sourceTitle: "Manba",
      plantTitle: "Zavod va laboratoriya",
      plantText:
        "Zavod 2025-yilda ishga tushirilgan va yuqori texnologiyali Yevropa uskunalari bilan jihozlangan. Majmuada sifat va mikrobiologiya nazorati laboratoriyasi ishlaydi va mahsulotni ishlab chiqarishning barcha bosqichlarida tekshiradi.",
      purificationTitle: "4 bosqichli tozalash",
      compositionTitle: "Suv ko‘rsatkichlari",
      standardsTitle: "Standartlar",
      standardsText: "Mahsulot UzTR:861-032:2019 va O‘zDST 950:2011 talablariga javob beradi va ruxsat beruvchi hujjatlarning to‘liq to‘plamiga ega.",
      storageTitle: "Saqlash",
      storageText: "Quyosh nuri va namlikdan uzoqda, +1 dan +25 °C gacha haroratda saqlang.",
      documentsTitle: "Sertifikatlar va hujjatlar",
      openDocument: "Ochish",
    },
    partners: {
      eyebrow: "✦ Hamkorlarga",
      title: "MONTIS bilan\nhamkorlik",
      text: "Do‘konlar, ofislar, HoReCa, distribyutorlar va boshqa tashkilotlar uchun sifatli suv va ichimliklar yetkazib beramiz.",
      advantagesTitle: "Biz bilan ishlash afzalliklari",
      advantages: [
        "Barqaror mahsulot sifati",
        "Qulay qadoqlash formatlari",
        "Distribyutorlar uchun chegirma va bonuslar tizimi",
        "Marketing yordami",
        "Barqaror yetkazib berish",
        "STM va maxsus buyurtmalar bo‘yicha ishlash",
      ],
      capacityTitle: "Ishlab chiqarish imkoniyatlari",
      capacity: [
        { label: "Unumdorlik, soatiga idish", value: "3 000" },
        { label: "Unumdorlik, soatiga banka", value: "2 000 – 4 000" },
        { label: "Oylik hajm", value: "1 mln donagacha" },
      ],
      formatsTitle: "Formatlar va qadoqlash",
      contactTitle: "Yetkazib berishni muhokama qilaylik",
      contactText: "Qo‘ng‘iroq qiling yoki Telegram’da yozing — format va shartlarni tanlaymiz.",
    },
    faq: {
      eyebrow: "✦ Savollar",
      title: "Ko‘p beriladigan\nsavollar",
      text: "MONTIS suvi haqida qisqacha: manba, tozalash, tarkib, formatlar va hamkorlik.",
    },
    seo: {
      catalog: {
        title: "MONTIS suvi 0,5, 1 va 1,5 l — gazsiz va gazli | Mahsulotlar",
        description: "Gazsiz va gazli MONTIS suvi 0,5 / 1 / 1,5 l formatlarda va uning asosidagi ichimliklar. Tarkibi, qadoqlash va qayerdan sotib olish.",
      },
      where: {
        title: "MONTIS suvini Toshkentda qayerdan sotib olish — do‘konlar",
        description: "O‘zbekistonda MONTIS suvini sotib olish mumkin bo‘lgan supermarketlar, restoranlar, kafelar va onlayn platformalar.",
      },
      quality: {
        title: "MONTIS sifati — 210 m manba, tozalash, sertifikatlar",
        description: "210 metrdan chuqur artezian quduq, 4 bosqichli tozalash, o‘z laboratoriyamiz, HALAL sertifikati va sanitariya xulosasi.",
      },
      partners: {
        title: "Ulgurji ichimlik suvi biznes va HoReCa uchun — MONTIS",
        description: "Do‘konlar, ofislar, HoReCa va distribyutorlar uchun MONTIS suvi va ichimliklari. Oyiga 1 mln donagacha ishlab chiqarish, STM.",
      },
      faq: {
        title: "MONTIS suvi haqida savollar — manba, tarkib, saqlash",
        description: "MONTIS suvi haqida ko‘p beriladigan savollarga javoblar: suv qayerdan, qanday tozalanadi, minerallashuv, formatlar va saqlash.",
      },
    },
  },
  en: {
    nav: {
      home: "Home",
      products: "Products",
      source: "Source",
      quality: "Quality",
      where: "Where to buy",
      whereShort: "Where to buy",
      partners: "For partners",
      faq: "FAQ",
      contacts: "Contacts",
      menu: "Menu",
      close: "Close",
      call: "Call",
      telegram: "Telegram",
    },
    common: { more: "Learn more", allProducts: "All products", skip: "Skip", back: "Back", draft: "Draft — this page is only visible via the link", demo: "Demo: unpublished lines are visible", demoExit: "Exit" },
    badges: { new: "New", soon: "Coming soon", limited: "Limited edition" },
    catalog: {
      eyebrow: "✦ Products",
      title: "MONTIS water\nand drinks",
      text: "Artesian water from a well over 210 metres deep and drinks made with it — for home, office and on the go.",
      all: "All",
      water: "Water",
      drinks: "Drinks",
      drinksTitle: "More than water",
      drinksText: "MONTIS is a brand of drinking water and soft drinks. The drinks are made with a natural compound and fruit juice.",
    },
    product: {
      still: "Still",
      sparkling: "Sparkling",
      volume: "Size",
      pack: (count) => `pack of ${count}`,
      ingredients: "Ingredients",
      sugar: "Sugar per 100 ml",
      sugarFree: "No artificial sweeteners",
      composition: "Water profile",
      whereToBuy: "Where to buy",
      other: "Other products",
      packaging: { pet: "PET bottle", can: "Can", glass: "Glass" },
      prevFlavor: "Previous flavour",
      nextFlavor: "Next flavour",
      swipeHint: "Swipe to change flavour",
    },
    where: {
      eyebrow: "✦ Where to buy",
      title: "MONTIS close\nto you",
      text: "Shops, restaurants and cafés that sell MONTIS, plus online platforms with delivery.",
      all: "All",
      online: "Online",
      retail: "Shops",
      horeca: "HoReCa",
      map: "Store map",
      open: "Open",
      empty: "The list of stores will appear here soon.",
      partnersCta: "Want to sell MONTIS?",
    },
    quality: {
      eyebrow: "✦ Quality",
      title: "Quality\nat every stage",
      text: "From the well on the plant’s grounds to the finished bottle — every stage is checked by our in-house laboratory.",
      sourceTitle: "Source",
      plantTitle: "Plant and laboratory",
      plantText:
        "The plant was launched in 2025 and is equipped with high-tech European machinery. An on-site quality and microbiology laboratory checks the product at every production cycle.",
      purificationTitle: "4-stage purification",
      compositionTitle: "Water profile",
      standardsTitle: "Standards",
      standardsText: "Products comply with UzTR:861-032:2019 and O‘zDST 950:2011 and have a full set of permits.",
      storageTitle: "Storage",
      storageText: "Store away from direct sunlight and moisture at +1 to +25 °C.",
      documentsTitle: "Certificates and documents",
      openDocument: "Open",
    },
    partners: {
      eyebrow: "✦ For partners",
      title: "Partner\nwith MONTIS",
      text: "We supply quality water and drinks to shops, offices, HoReCa, distributors and other organisations.",
      advantagesTitle: "Why work with us",
      advantages: [
        "Consistent product quality",
        "Convenient pack formats",
        "Discounts and bonuses for distributors",
        "Marketing support",
        "Reliable supply",
        "Private label (STM) and special orders",
      ],
      capacityTitle: "Production capacity",
      capacity: [
        { label: "Bottles per hour", value: "3,000" },
        { label: "Cans per hour", value: "2,000 – 4,000" },
        { label: "Monthly volume", value: "up to 1 million units" },
      ],
      formatsTitle: "Formats and packs",
      contactTitle: "Let’s talk supply",
      contactText: "Call us or message us on Telegram — we’ll find the right format and terms.",
    },
    faq: {
      eyebrow: "✦ FAQ",
      title: "Frequently asked\nquestions",
      text: "MONTIS water in brief: source, purification, profile, formats and partnership.",
    },
    seo: {
      catalog: {
        title: "MONTIS Water 0.5, 1 & 1.5 L — Still and Sparkling | Products",
        description: "MONTIS still and sparkling water in 0.5 / 1 / 1.5 L and drinks made with it. Ingredients, packs and where to buy.",
      },
      where: {
        title: "Where to Buy MONTIS Water in Tashkent — Shops and Delivery",
        description: "Supermarkets, restaurants, cafés and online platforms selling MONTIS water in Uzbekistan.",
      },
      quality: {
        title: "MONTIS quality — 210 m source, purification, certificates",
        description: "An artesian well over 210 m deep, 4-stage purification, an in-house laboratory, HALAL certificate and sanitary conclusion.",
      },
      partners: {
        title: "Wholesale Bottled Water for Business & HoReCa — MONTIS",
        description: "MONTIS water and drinks for shops, offices, HoReCa and distributors. Up to 1 million units a month, private label available.",
      },
      faq: {
        title: "MONTIS water FAQ — source, profile, storage",
        description: "Answers to common questions about MONTIS water: where it comes from, purification, mineralization, formats, certificates and storage.",
      },
    },
  },
};
