import type { SiteSettings } from "../content/types";

/**
 * Яндекс.Метрика и Google Analytics 4.
 *
 * Счётчики подключаются, только если их номера заданы в админке
 * (Настройки → Аналитика). Скрипты грузятся после прелоадера, чтобы не
 * замедлять первый показ страницы.
 *
 * Цели (одинаковые имена в Метрике и GA4):
 *   phone_click          — клик по номеру телефона
 *   map_open             — открыл карту точек продаж
 *   instagram / telegram — переход в соцсети
 *   uzum_click           — переход в Uzum Market
 *   delivery_click       — переход в Yandex Eats / другие доставки
 *   cta_partner          — «Сотрудничать с нами»
 *   header_where_to_buy  — кнопка «Где купить» в шапке
 *   language_<код>       — сменил язык
 * В Метрике цели нужно один раз создать: «Цели → JavaScript-событие» с этими идентификаторами.
 */

type Ym = ((id: number, method: string, ...args: unknown[]) => void) & { a?: unknown[]; l?: number };

declare global {
  interface Window {
    ym?: Ym;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let metrikaId: number | null = null;
let ga4Id: string | null = null;
let initialized = false;

const loadScript = (src: string) => {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
};

const initMetrika = (id: number) => {
  const ym: Ym =
    window.ym ??
    Object.assign(
      (...args: unknown[]) => {
        (ym.a = ym.a || []).push(args);
      },
      { l: Date.now() },
    );
  window.ym = ym;
  loadScript("https://mc.yandex.ru/metrika/tag.js");
  ym(id, "init", { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: true });
};

const initGa4 = (id: string) => {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag ожидает именно объект arguments
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", id, { anonymize_ip: true });
  loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
};

export const trackGoal = (goal: string, params?: Record<string, unknown>) => {
  if (metrikaId && window.ym) window.ym(metrikaId, "reachGoal", goal, params);
  if (ga4Id && window.gtag) window.gtag("event", goal, params ?? {});
};

/** Смена языка меняет адрес без перезагрузки — сообщаем счётчикам о новой странице. */
export const trackPageView = () => {
  const url = window.location.href;
  if (metrikaId && window.ym) window.ym(metrikaId, "hit", url, { title: document.title, referer: document.referrer });
  if (ga4Id && window.gtag) window.gtag("event", "page_view", { page_location: url, page_title: document.title });
};

const goalForLink = (link: HTMLAnchorElement, settings: SiteSettings): string | null => {
  const explicit = link.dataset.goal;
  if (explicit) return explicit;
  const href = link.getAttribute("href") ?? "";
  if (href.startsWith("tel:")) return "phone_click";
  if (settings.mapExternalUrl && href === settings.mapExternalUrl) return "map_open";
  if (/uzum\.uz/i.test(href)) return "uzum_click";
  if (/eats\.yandex|yandex\.(uz|ru)\/eats|wolt|express24/i.test(href)) return "delivery_click";
  if (/instagram\.com/i.test(href)) return "instagram";
  if (/t\.me\//i.test(href)) return "telegram";
  return null;
};

export const initAnalytics = (settings: SiteSettings) => {
  if (initialized || typeof window === "undefined") return;
  if (/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)) return; // не засоряем статистику при разработке

  const ymId = settings.yandexMetrikaId?.trim();
  const gaId = settings.ga4Id?.trim();
  if (!ymId && !gaId) return;
  initialized = true;

  if (ymId && /^\d+$/.test(ymId)) {
    metrikaId = Number(ymId);
    initMetrika(metrikaId);
  }
  if (gaId && /^G-[A-Z0-9]+$/i.test(gaId)) {
    ga4Id = gaId;
    initGa4(gaId);
  }

  document.addEventListener(
    "click",
    (event) => {
      const link = (event.target as Element | null)?.closest?.("a");
      if (!link) return;
      const goal = goalForLink(link as HTMLAnchorElement, settings);
      if (goal) trackGoal(goal);
    },
    { capture: true, passive: true },
  );
};
