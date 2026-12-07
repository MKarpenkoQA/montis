/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { Preloader } from "./components/Preloader";
import { Hero } from "./components/sections/Hero";
import { SecondScreenVideo } from "./components/sections/SecondScreenVideo";
import { Composition } from "./components/sections/Composition";
import { Purification } from "./components/sections/Purification";
import { Formats } from "./components/sections/Formats";
import { Distributors } from "./components/sections/Distributors";
import { CtaSection } from "./components/sections/CtaSection";
import { prefetchSecondaryContent } from "./preloadContent";
import { initSectionPrefetch } from "./mediaManifest";
import { registerServiceWorker } from "./serviceWorkerRegistration";
import type { Language } from "./content/types";
import { getSeo, LANGUAGE_PATHS, languageFromPath } from "./content/seo";
import { useSiteContent } from "./hooks/useSiteContent";
import { getInitialLanguage } from "./lib/bootstrap";
import { scrollToSection } from "./lib/scrollToSection";
import { initAnalytics, trackGoal, trackPageView } from "./lib/analytics";

const SKIP_LINK: Record<Language, string> = {
  ru: "Перейти к содержимому",
  uz: "Asosiy kontentga o'tish",
  en: "Skip to content",
};

const setMeta = (selector: string, value: string) => {
  document.querySelector(selector)?.setAttribute("content", value);
};

export default function App() {
  const [lang, setLangState] = useState<Language>(getInitialLanguage);
  const [loading, setLoading] = useState(true);
  const { content } = useSiteContent();

  const t = content.translations[lang];

  // Язык живёт в адресе (/, /uz/, /en/) — у каждого языка своя страница в поиске.
  const setLang = useCallback((next: Language) => {
    setLangState(next);
    trackGoal(`language_${next}`);
    const target = LANGUAGE_PATHS[next];
    if (window.location.pathname !== target) {
      window.history.pushState({ lang: next }, "", `${target}${window.location.search}`);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => setLangState(languageFromPath(window.location.pathname) ?? "ru");
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const { title, description } = getSeo(content, lang);
    document.documentElement.lang = lang;
    document.title = title;
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = `${window.location.origin}${LANGUAGE_PATHS[lang]}`;
  }, [content, lang]);

  // Новый адрес после смены языка — отдельный просмотр страницы в аналитике.
  const firstLangRender = useRef(true);
  useEffect(() => {
    if (firstLangRender.current) {
      firstLangRender.current = false;
      return;
    }
    trackPageView();
  }, [lang]);

  const settingsRef = useRef(content.settings);
  settingsRef.current = content.settings;

  const handlePreloaderDone = useCallback(() => {
    setLoading(false);
    prefetchSecondaryContent();
    registerServiceWorker();
    initSectionPrefetch();
    const startAnalytics = () => initAnalytics(settingsRef.current);
    if ("requestIdleCallback" in window) window.requestIdleCallback(startAnalytics, { timeout: 3000 });
    else setTimeout(startAnalytics, 1500);
  }, []);

  useEffect(() => {
    if (loading) return;
    const id = window.location.hash.slice(1);
    if (id) window.requestAnimationFrame(() => scrollToSection(id));
  }, [loading]);

  useEffect(() => {
    document.body.style.overflow = loading ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [loading]);

  return (
    <div className="relative min-h-screen">
      <a href="#main-content" className="skip-link">
        {SKIP_LINK[lang]}
      </a>

      <AnimatePresence>
        {loading && <Preloader key="preloader" onDone={handlePreloaderDone} media={content.media} />}
      </AnimatePresence>

      {!loading && (
        <>
          <Header t={t} lang={lang} setLang={setLang} media={content.media} />

          <main id="main-content">
            <Hero t={t} media={content.media} />
            <SecondScreenVideo t={t} media={content.media} />
            <Composition t={t} />
            <Purification t={t} media={content.media} />
            <Formats t={t} />
            <Distributors t={t} settings={content.settings} />
            <CtaSection t={t} media={content.media} settings={content.settings} />
          </main>

          <Footer t={t} settings={content.settings} media={content.media} lang={lang} setLang={setLang} />
        </>
      )}
    </div>
  );
}
