import { AnimatePresence, motion } from "motion/react";
import { MapPin, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { AppLink } from "../lib/navigation";
import { pagePath } from "../lib/routes";
import { UI } from "../content/ui";
import type { Language, SiteSettings } from "../content/types";

/**
 * Панель внизу экрана на телефоне: «Где купить» и «Позвонить».
 * Появляется после первого экрана и прячется, когда виден футер (там те же контакты).
 */
export const MobileBar = ({ lang, settings, isWherePage }: { lang: Language; settings: SiteSettings; isWherePage: boolean }) => {
  const [visible, setVisible] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);
  const ui = UI[lang];
  const phone = settings.phones.find(Boolean);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > window.innerHeight * 0.6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const footer = document.getElementById("contact");
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => setFooterVisible(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const show = visible && !footerVisible;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: "110%" }}
          animate={{ y: 0 }}
          exit={{ y: "110%" }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 bottom-0 z-40 sm:hidden px-3 pb-[calc(0.75rem+var(--safe-bottom))] pt-3 pointer-events-none"
        >
          <div className="flex gap-2 pointer-events-auto">
            {!isWherePage && (
              <AppLink
                href={pagePath(lang, "where")}
                data-goal="mobilebar_where_to_buy"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-montis-navy text-white min-h-[52px] eyebrow-s shadow-[0_10px_30px_rgba(10,18,45,0.35)]"
              >
                <MapPin className="w-4 h-4" /> {ui.nav.where}
              </AppLink>
            )}
            {phone && (
              <a
                href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                className={`${isWherePage ? "flex-1" : ""} inline-flex items-center justify-center gap-2 rounded-full bg-white border border-montis-ink/15 text-montis-navy min-h-[52px] px-5 eyebrow-s shadow-[0_10px_30px_rgba(10,18,45,0.25)]`}
              >
                <Phone className="w-4 h-4" /> {ui.nav.call}
              </a>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
