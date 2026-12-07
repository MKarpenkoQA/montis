import { motion } from "motion/react";
import { Eyebrow } from "../ui/Eyebrow";
import { ArrowPillButton } from "../ui/ArrowPillButton";
import { ResponsiveImage } from "../ui/ResponsiveImage";
import { resolveMediaUrl } from "../../lib/mediaUrl";
import { pagePath } from "../../lib/routes";
import { UI } from "../../content/ui";
import type { Language, SiteMedia, TranslationBundle } from "../../content/types";

type LifestyleBandProps = {
  t: TranslationBundle;
  media: SiteMedia;
  lang: Language;
};

/**
 * Фото-блок между форматами и точками продаж: большое фото с подписью из hero
 * и вертикальное фото сбоку (на телефоне — одно под другим). Фото меняются в админке → Медиа.
 */
export const LifestyleBand = ({ t, media, lang }: LifestyleBandProps) => {
  if (!media.lifestyleMain) return null;

  return (
    <section aria-label={t.hero.subtitle} className="bg-montis-cream py-[clamp(3rem,8vh,5rem)]">
      <div className="site-container grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-10% 0px" }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className={`relative overflow-hidden rounded-[28px] min-h-[420px] md:min-h-[560px] ${media.lifestyleSide ? "md:col-span-2" : "md:col-span-3"}`}
        >
          <ResponsiveImage
            src={resolveMediaUrl(media.lifestyleMain)}
            alt=""
            sizes="(max-width: 768px) 100vw, 66vw"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-montis-navy/85 via-montis-navy/25 to-transparent" />
          <div className="relative z-10 flex h-full min-h-[inherit] flex-col justify-end p-6 md:p-10">
            <Eyebrow className="text-white/80 mb-4">{t.hero.eyebrow}</Eyebrow>
            <p className="font-sans not-italic text-white text-3xl md:text-5xl leading-[1.08] max-w-xl">{t.hero.subtitle}</p>
            <div className="mt-6 md:mt-8">
              <ArrowPillButton
                href={pagePath(lang, "catalog")}
                variant="light"
                label={UI[lang].common.allProducts}
                className="pl-6 pr-5 py-3.5"
                goal="lifestyle_catalog"
              />
            </div>
          </div>
        </motion.div>

        {media.lifestyleSide && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-10% 0px" }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden rounded-[28px] min-h-[420px] md:min-h-[560px]"
          >
            <ResponsiveImage
              src={resolveMediaUrl(media.lifestyleSide)}
              alt=""
              sizes="(max-width: 768px) 100vw, 33vw"
              className="absolute inset-0 h-full w-full object-cover object-[72%_center]"
            />
          </motion.div>
        )}
      </div>
    </section>
  );
};
