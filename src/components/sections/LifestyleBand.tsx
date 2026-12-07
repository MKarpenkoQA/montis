import { motion } from "motion/react";
import { Eyebrow } from "../ui/Eyebrow";
import { ResponsiveImage } from "../ui/ResponsiveImage";
import { resolveMediaUrl } from "../../lib/mediaUrl";
import type { Language, SiteMedia, TranslationBundle } from "../../content/types";

type LifestyleBandProps = {
  t: TranslationBundle;
  media: SiteMedia;
  lang?: Language;
};

/**
 * Фото-блок между форматами и точками продаж: большое фото с подписью из hero
 * и вертикальное фото сбоку (на телефоне — одно под другим). Фото меняются в админке → Медиа.
 */
export const LifestyleBand = ({ t, media }: LifestyleBandProps) => {
  if (!media.lifestyleMain) return null;

  return (
    <section aria-label={t.hero.subtitle} className="bg-montis-cream py-[clamp(3rem,8vh,5rem)]">
      <div className="site-container grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-10% 0px" }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className={`relative flex flex-col overflow-hidden rounded-[28px] bg-montis-navy md:min-h-[560px] ${media.lifestyleSide ? "md:col-span-2" : "md:col-span-3"}`}
        >
          {/* На компьютере фото на всю карточку, подпись в правом верхнем углу (небо и горы) — бутылка слева её не перекрывает.
              На телефоне кадр узкий и бутылка в центре, поэтому подпись стоит под фото, на синей плашке. */}
          <div className="relative h-[300px] sm:h-[380px] md:absolute md:inset-0 md:h-auto">
            <ResponsiveImage
              src={resolveMediaUrl(media.lifestyleMain)}
              alt=""
              sizes="(max-width: 768px) 100vw, 66vw"
              className="absolute inset-0 h-full w-full object-cover md:object-right"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-montis-navy via-transparent to-transparent md:bg-gradient-to-bl md:from-montis-navy/80 md:via-montis-navy/10" />
          </div>
          <div className="relative z-10 p-6 pt-2 md:p-10 md:ml-auto md:max-w-[50%]">
            <Eyebrow className="text-white/80 mb-4">{t.hero.eyebrow}</Eyebrow>
            <p className="font-sans not-italic text-white text-3xl lg:text-4xl leading-[1.12]">{t.hero.subtitle}</p>
          </div>
        </motion.div>

        {media.lifestyleSide && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-10% 0px" }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden rounded-[28px] h-[360px] sm:h-[420px] md:h-auto md:min-h-[560px]"
          >
            <ResponsiveImage
              src={resolveMediaUrl(media.lifestyleSide)}
              alt=""
              sizes="(max-width: 768px) 100vw, 33vw"
              className="absolute inset-0 h-full w-full object-cover object-[58%_center] md:object-[72%_center]"
            />
          </motion.div>
        )}
      </div>
    </section>
  );
};
