import { AnimatePresence, motion } from "motion/react";
import { Menu, Phone, Send, X } from "lucide-react";
import { useEffect, useState } from "react";
import { MontisLogoLink } from "./MontisLogo";
import { ArrowPillButton } from "./ui/ArrowPillButton";
import { LanguageSwitcher } from "./ui/LanguageSwitcher";
import { useScrollDirection } from "../hooks/useScrollDirection";
import { AppLink, useNavigation } from "../lib/navigation";
import { homeAnchor, pagePath, routePath } from "../lib/routes";
import { LANGUAGE_PATHS } from "../content/seo";
import { UI } from "../content/ui";
import type { Language, SiteMedia, SiteSettings, TranslationBundle } from "../content/types";

type HeaderProps = {
  t: TranslationBundle;
  lang: Language;
  setLang: (language: Language) => void;
  media: SiteMedia;
  settings: SiteSettings;
};

const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export const Header = ({ t, lang, setLang, media, settings }: HeaderProps) => {
  const hidden = useScrollDirection();
  const { route } = useNavigation();
  const [menuOpen, setMenuOpen] = useState(false);
  const ui = UI[lang];

  // Меню закрывается при переходе и по Esc; прокрутка страницы под меню блокируется.
  useEffect(() => setMenuOpen(false), [route.page, route.slug, route.lang]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const desktopNav = [
    { href: pagePath(lang, "catalog"), label: ui.nav.products, active: route.page === "catalog" || route.page === "product" },
    { href: homeAnchor(lang, "video"), label: ui.nav.source, active: false, wideOnly: true },
    { href: pagePath(lang, "quality"), label: ui.nav.quality, active: route.page === "quality" },
    { href: pagePath(lang, "partners"), label: ui.nav.partners, active: route.page === "partners" },
    { href: pagePath(lang, "faq"), label: ui.nav.faq, active: route.page === "faq" },
  ];

  const menuNav = [
    { href: LANGUAGE_PATHS[lang], label: ui.nav.home },
    { href: pagePath(lang, "catalog"), label: ui.nav.products },
    { href: homeAnchor(lang, "video"), label: ui.nav.source },
    { href: homeAnchor(lang, "composition"), label: t.nav.composition },
    { href: pagePath(lang, "quality"), label: ui.nav.quality },
    { href: pagePath(lang, "where"), label: ui.nav.where },
    { href: pagePath(lang, "partners"), label: ui.nav.partners },
    { href: pagePath(lang, "faq"), label: ui.nav.faq },
  ];

  const hrefForLang = (language: Language) => routePath({ ...route, lang: language });

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 pt-safe transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          hidden && !menuOpen ? "header-hidden" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-3 site-container py-3 sm:py-4 md:py-5 backdrop-blur-md bg-montis-cream/70 border-b border-montis-ink/10">
          <MontisLogoLink
            href={LANGUAGE_PATHS[lang]}
            iconSize={36}
            className="max-w-[clamp(96px,30vw,130px)] sm:max-w-[160px] md:max-w-none"
            logoSrc={media.logo}
          />

          {/* 1024–1279 px: пункты плотнее, «Источник» прячем (он есть в меню и на главной) — иначе кнопка «Где купить» уходит за край. */}
          <nav className="hidden lg:flex items-center gap-5 xl:gap-10" aria-label={ui.nav.menu}>
            {desktopNav.map((item) => (
              <AppLink
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`eyebrow transition-colors ${"wideOnly" in item && item.wideOnly ? "hidden xl:inline" : ""} ${item.active ? "text-montis-navy" : "text-montis-ink/70 hover:text-montis-navy"}`}
              >
                {item.label}
              </AppLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <LanguageSwitcher lang={lang} setLang={setLang} hrefFor={hrefForLang} className="hidden lg:block" />
            {/* На телефоне кнопка компактнее: меньше отступы и разрядка, короткая подпись, на самых узких экранах без стрелки. */}
            <ArrowPillButton
              href={pagePath(lang, "where")}
              goal="header_where_to_buy"
              label={t.buy}
              shortLabel={t.buy.length <= 12 ? t.buy : ui.nav.whereShort}
              className="min-h-[40px] sm:min-h-[44px] pl-3.5 pr-3 py-2 sm:pl-5 sm:pr-4 sm:py-3 gap-1.5"
              labelClassName="whitespace-nowrap tracking-[0.16em] min-[400px]:tracking-[0.22em] sm:tracking-[0.28em]"
              arrowClassName="max-[359px]:hidden"
              arrowStyle={{ animation: "arrow-loop 1.6s ease-in-out infinite" }}
            />
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              aria-label={menuOpen ? ui.nav.close : ui.nav.menu}
              className="lg:hidden inline-flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full border border-montis-ink/15 text-montis-navy bg-white/60"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="site-menu"
            role="dialog"
            aria-modal="true"
            aria-label={ui.nav.menu}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[45] bg-montis-cream pt-[calc(76px+var(--safe-top))] pb-safe overflow-y-auto lg:hidden"
          >
            <nav className="site-container flex flex-col py-6">
              {menuNav.map((item, index) => (
                <motion.div
                  key={item.href}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 * index, duration: 0.3 }}
                >
                  <AppLink
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between border-b border-montis-ink/10 py-4 font-sans not-italic text-3xl text-montis-navy"
                  >
                    {item.label}
                    <span className="text-montis-blue text-xl" aria-hidden>
                      →
                    </span>
                  </AppLink>
                </motion.div>
              ))}
            </nav>
            <div className="site-container pb-10 grid gap-3">
              <div className="flex items-center justify-between">
                <span className="eyebrow-s text-montis-ink/60">{ui.nav.contacts}</span>
                <LanguageSwitcher lang={lang} setLang={setLang} hrefFor={hrefForLang} dropUp />
              </div>
              {settings.phones.filter(Boolean).map((phone) => (
                <a key={phone} href={telHref(phone)} className="inline-flex items-center gap-3 rounded-full bg-montis-navy text-white px-5 min-h-[52px]">
                  <Phone className="w-4 h-4" /> {phone}
                </a>
              ))}
              {settings.telegramUrl && (
                <a
                  href={settings.telegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-3 rounded-full border border-montis-navy text-montis-navy px-5 min-h-[52px]"
                >
                  <Send className="w-4 h-4" /> Telegram
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
