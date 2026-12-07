/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UI } from "./content/ui";
import { AppLink } from "./lib/navigation";
import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { MobileBar } from "./components/MobileBar";
import { Preloader } from "./components/Preloader";
import { Hero } from "./components/sections/Hero";
import { SecondScreenVideo } from "./components/sections/SecondScreenVideo";
import { Composition } from "./components/sections/Composition";
import { Purification } from "./components/sections/Purification";
import { Formats } from "./components/sections/Formats";
import { LifestyleBand } from "./components/sections/LifestyleBand";
import { ProductLinesTeaser } from "./components/sections/ProductLinesTeaser";
import { Distributors } from "./components/sections/Distributors";
import { CtaSection } from "./components/sections/CtaSection";
import { CatalogPage } from "./pages/CatalogPage";
import { ProductPage } from "./pages/ProductPage";
import { WhereToBuyPage } from "./pages/WhereToBuyPage";
import { QualityPage } from "./pages/QualityPage";
import { PartnersPage } from "./pages/PartnersPage";
import { FaqPage } from "./pages/FaqPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { prefetchSecondaryContent } from "./preloadContent";
import { initSectionPrefetch } from "./mediaManifest";
import { registerServiceWorker } from "./serviceWorkerRegistration";
import type { Language } from "./content/types";
import { getPageSeo } from "./content/pageSeo";
import { useSiteContent } from "./hooks/useSiteContent";
import { getInitialLanguage } from "./lib/bootstrap";
import { NavigationContext } from "./lib/navigation";
import { parseRoute, routePath, type Route } from "./lib/routes";
import { initAnalytics, trackGoal, trackPageView } from "./lib/analytics";

const SKIP_LINK: Record<Language, string> = {
  ru: "Перейти к содержимому",
  uz: "Asosiy kontentga o'tish",
  en: "Skip to content",
};

const setMeta = (selector: string, value: string) => {
  document.querySelector(selector)?.setAttribute("content", value);
};

const readLocation = (): { route: Route | null; preview: boolean } => ({
  route: parseRoute(window.location.pathname),
  preview: new URLSearchParams(window.location.search).has("preview"),
});

const scrollToHash = (hash: string) => {
  const id = decodeURIComponent(hash.replace(/^#/, ""));
  if (!id) return false;
  const element = document.getElementById(id);
  if (!element) return false;
  element.scrollIntoView({ behavior: "smooth" });
  return true;
};

export default function App() {
  const initial = useMemo(readLocation, []);
  const [location, setLocation] = useState(initial);
  const route: Route = location.route ?? { lang: getInitialLanguage(), page: "home" };
  const notFound = location.route === null;
  const lang = route.lang;
  // Заставка — только при открытии главной; внутренние страницы открываются сразу.
  const [loading, setLoading] = useState(initial.route?.page === "home");
  const { content } = useSiteContent();
  const t = content.translations[lang];

  const navigate = useCallback((href: string) => {
    const url = new URL(href, window.location.href);
    // Демо-режим (?preview) сохраняется при переходах по сайту, пока его не выключат ссылкой «Выйти» (?preview=off).
    const wasPreview = new URLSearchParams(window.location.search).has("preview");
    if (url.searchParams.get("preview") === "off") url.searchParams.delete("preview");
    else if (wasPreview && !url.searchParams.has("preview")) url.search = url.search ? `${url.search}&preview` : "?preview";
    const samePage = url.pathname === window.location.pathname && url.search === window.location.search;
    if (samePage && url.hash) {
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
      scrollToHash(url.hash);
      return;
    }
    window.history.pushState({}, "", url.pathname + url.search + url.hash);
    setLocation({ route: parseRoute(url.pathname), preview: url.searchParams.has("preview") });
    window.requestAnimationFrame(() => {
      if (!url.hash || !scrollToHash(url.hash)) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      else window.history.replaceState(window.history.state, "", url.pathname + url.search);
    });
  }, []);

  // Язык живёт в адресе (/, /uz/, /en/): смена языка открывает ту же страницу на другом языке.
  const setLang = useCallback(
    (next: Language) => {
      trackGoal(`language_${next}`);
      navigate(routePath({ ...route, lang: next }) + window.location.search);
    },
    [navigate, route],
  );

  useEffect(() => {
    const onPopState = () => setLocation(readLocation());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const { title, description } = getPageSeo(content, route);
    document.documentElement.lang = lang;
    document.title = title;
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = `${window.location.origin}${routePath(route)}`;
  }, [content, route, lang]);

  // Каждый переход — отдельный просмотр страницы в аналитике.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    trackPageView();
  }, [route.page, route.slug, route.lang]);

  const settingsRef = useRef(content.settings);
  settingsRef.current = content.settings;

  const startBackgroundWork = useCallback(() => {
    prefetchSecondaryContent();
    registerServiceWorker();
    initSectionPrefetch();
    const startAnalytics = () => initAnalytics(settingsRef.current);
    if ("requestIdleCallback" in window) window.requestIdleCallback(startAnalytics, { timeout: 3000 });
    else setTimeout(startAnalytics, 1500);
  }, []);

  const handlePreloaderDone = useCallback(() => {
    setLoading(false);
    startBackgroundWork();
  }, [startBackgroundWork]);

  useEffect(() => {
    if (!initial.route || initial.route.page !== "home") startBackgroundWork();
  }, [initial.route, startBackgroundWork]);

  useEffect(() => {
    if (loading) return;
    if (window.location.hash) window.requestAnimationFrame(() => scrollToHash(window.location.hash));
  }, [loading]);

  useEffect(() => {
    document.body.style.overflow = loading ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [loading]);

  const navigation = useMemo(() => ({ route, navigate }), [route, navigate]);

  const page = (() => {
    if (notFound) return <NotFoundPage lang={lang} />;
    switch (route.page) {
      case "catalog":
        return <CatalogPage content={content} lang={lang} preview={location.preview} />;
      case "product":
        return <ProductPage content={content} lang={lang} slug={route.slug} preview={location.preview} />;
      case "where":
        return <WhereToBuyPage content={content} lang={lang} />;
      case "quality":
        return <QualityPage content={content} lang={lang} />;
      case "partners":
        return <PartnersPage content={content} lang={lang} />;
      case "faq":
        return <FaqPage content={content} lang={lang} />;
      default:
        return (
          <>
            <Hero t={t} media={content.media} />
            <SecondScreenVideo t={t} media={content.media} lang={lang} />
            <Composition t={t} />
            <Purification t={t} media={content.media} />
            <Formats t={t} lang={lang} />
            <LifestyleBand t={t} media={content.media} lang={lang} />
            <ProductLinesTeaser content={content} lang={lang} preview={location.preview} />
            <Distributors t={t} settings={content.settings} lang={lang} />
            <CtaSection t={t} media={content.media} settings={content.settings} />
          </>
        );
    }
  })();

  return (
    <NavigationContext.Provider value={navigation}>
      <div className="relative min-h-screen">
        <a href="#main-content" className="skip-link">
          {SKIP_LINK[lang]}
        </a>

        <AnimatePresence>
          {loading && <Preloader key="preloader" onDone={handlePreloaderDone} media={content.media} />}
        </AnimatePresence>

        {!loading && (
          <>
            <Header t={t} lang={lang} setLang={setLang} media={content.media} settings={content.settings} />
            <main id="main-content" key={`${route.page}-${route.slug ?? ""}`}>
              {page}
            </main>
            <Footer t={t} settings={content.settings} media={content.media} lang={lang} setLang={setLang} route={route} />
            <MobileBar lang={lang} settings={content.settings} isWherePage={route.page === "where"} />
            {location.preview && (
              <div className="fixed z-[60] left-1/2 -translate-x-1/2 top-[calc(4.5rem+var(--safe-top,0px))] md:translate-x-0 md:left-4 md:top-auto md:bottom-4 flex items-center gap-3 whitespace-nowrap rounded-full bg-amber-100 text-amber-900 border border-amber-300 shadow-lg pl-4 pr-1.5 py-1.5 text-xs">
                <span>{UI[lang].common.demo}</span>
                <AppLink href={`${window.location.pathname}?preview=off`} className="rounded-full bg-amber-900 text-amber-50 px-3 py-1.5 font-semibold">
                  {UI[lang].common.demoExit}
                </AppLink>
              </div>
            )}
          </>
        )}
      </div>
    </NavigationContext.Provider>
  );
}
