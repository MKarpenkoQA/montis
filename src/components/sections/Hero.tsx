import { motion, useScroll, useTransform } from "motion/react";
import { useMemo, useRef } from "react";
import { RevealLines } from "../ui/RevealLines";
import { useMutedAutoplayVideo } from "../../hooks/useMutedAutoplayVideo";
import { getHeroDesktopImage, getHeroPosterSrc, getHeroVideoSrc, shouldPlayHeroVideo } from "../../lib/heroMedia";
import type { SiteMedia, TranslationBundle } from "../../content/types";

type HeroProps = {
  t: TranslationBundle;
  media: SiteMedia;
};

export const Hero = ({ t, media }: HeroProps) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const desktopImage = useMemo(() => getHeroDesktopImage(media), [media]);
  const light = desktopImage?.light ?? false;
  const playVideo = useMemo(() => !desktopImage && shouldPlayHeroVideo(), [desktopImage]);
  const videoSrc = useMemo(() => (playVideo ? getHeroVideoSrc(media) : ""), [media, playVideo]);
  const posterSrc = useMemo(() => getHeroPosterSrc(media), [media]);

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] });
  // Небольшой параллакс. Раньше масштаб доходил до 1.15 и дополнительно «размывал» видео.
  const mediaY = useTransform(scrollYProgress, [0, 1], ["0%", "12%"]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, 60]);
  const overlay = useTransform(scrollYProgress, [0, 1], [0.25, 0.6]);

  useMutedAutoplayVideo(videoRef, videoSrc);

  return (
    <section
      ref={sectionRef}
      id="top"
      className={`relative min-h-[100dvh] w-full overflow-hidden ${light ? "bg-white text-montis-navy" : "bg-montis-navy text-white"}`}
    >
      <motion.div style={{ y: mediaY }} className="absolute inset-0 will-change-transform">
        {desktopImage ? (
          <img
            src={desktopImage.src}
            alt=""
            aria-hidden
            className="w-full h-full object-cover object-[62%_center]"
            fetchPriority="high"
            decoding="async"
          />
        ) : playVideo && videoSrc ? (
          <video
            ref={videoRef}
            key={videoSrc}
            className="w-full h-full object-cover object-center md:object-[56%_center]"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            poster={posterSrc}
            disablePictureInPicture
            disableRemotePlayback
            aria-hidden
          >
            <source src={videoSrc} type="video/mp4" />
          </video>
        ) : (
          <img
            src={posterSrc}
            alt=""
            aria-hidden
            className="w-full h-full object-cover object-center md:object-[56%_center]"
            fetchPriority="high"
            decoding="async"
          />
        )}
        {light ? null : (
          <motion.div
            style={{ opacity: overlay }}
            className="absolute inset-0 bg-gradient-to-b from-montis-navy/40 via-montis-navy/10 to-montis-navy"
          />
        )}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="absolute top-[12vh] right-[var(--spacing-site-x)] max-w-xs text-right hidden sm:block"
      >
        <div className={`eyebrow mb-3 ${light ? "text-montis-navy/60" : "text-white/70"}`}>{t.hero.eyebrow}</div>
        <RevealLines
          as="p"
          className={`font-sans not-italic text-xl sm:text-2xl md:text-3xl leading-tight ${light ? "text-montis-navy" : "text-white"}`}
          text={t.hero.subtitle}
          delay={0.4}
        />
      </motion.div>

      <motion.div
        style={{ y: textY }}
        className="absolute left-0 right-0 bottom-0 site-container pb-[clamp(4rem,10vh,6rem)]"
      >
        <RevealLines
          as="h1"
          className={`font-sans not-italic text-hero-display tracking-tighter ${light ? "text-montis-navy" : "text-white"}`}
          text={t.hero.title}
        />
      </motion.div>
    </section>
  );
};
