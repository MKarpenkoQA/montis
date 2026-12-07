import { motion, useMotionValue, useTransform } from "motion/react";
import { useEffect, useState } from "react";
import { MontisLogo } from "./MontisLogo";
import { preloadCriticalContent } from "../preloadContent";
import type { SiteMedia } from "../content/types";

type PreloaderProps = {
  onDone: () => void;
  media: SiteMedia;
};

/**
 * Брендовая анимация длится ~1,4 с и больше не ждёт скачивания видео.
 * Если критичные ресурсы (логотип, постер, шрифт) грузятся дольше — ждём их,
 * но не дольше PRELOADER_MAX_MS: лучше показать сайт с постером, чем держать
 * посетителя на экране с процентами.
 * Повторный визит в той же вкладке/сессии — прелоадер сокращён.
 */
const PRELOADER_MIN_MS = 1400;
const PRELOADER_REPEAT_MIN_MS = 500;
const PRELOADER_MAX_MS = 3500;
const PRELOADER_EXIT_MS = 300;
const SEEN_KEY = "montis:preloader-seen";

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;

const wasSeen = (): boolean => {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
};

const markSeen = () => {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // приватный режим — не важно
  }
};

export const Preloader = ({ onDone, media }: PreloaderProps) => {
  const progress = useMotionValue(0);
  const [display, setDisplay] = useState("00");

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    const start = performance.now();
    const minMs = wasSeen() ? PRELOADER_REPEAT_MIN_MS : PRELOADER_MIN_MS;

    const tick = (now: number) => {
      if (cancelled) return;
      const t = Math.min(1, (now - start) / minMs);
      const value = easeOutCubic(t) * 99;
      setDisplay(String(Math.floor(value)).padStart(2, "0"));
      progress.set(value);
      if (t < 1) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    const ready = Promise.all([
      preloadCriticalContent(media),
      new Promise<void>((resolve) => window.setTimeout(resolve, minMs)),
    ]);
    const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, PRELOADER_MAX_MS));

    void Promise.race([ready, timeout]).then(() => {
      if (cancelled) return;
      cancelAnimationFrame(rafId);
      setDisplay("100");
      progress.set(100);
      markSeen();
      window.setTimeout(onDone, PRELOADER_EXIT_MS);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
    // media намеренно не в зависимостях: смена контента не должна перезапускать прелоадер
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onDone, progress]);

  const maskInset = useTransform(progress, [0, 100], [0, 100]);

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-montis-cream pt-safe pb-safe py-10 px-8"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, y: "-100%" }}
      transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
    >
      <div className="flex-1 flex items-center justify-center">
        <MontisLogo iconSize={88} fillProgress={maskInset} logoSrc={media.logo} />
      </div>
      <div className="w-full flex items-end">
        <span className="font-sans not-italic text-6xl md:text-8xl text-montis-navy leading-none tabular-nums">
          {display}
          <span className="text-montis-navy/40">%</span>
        </span>
      </div>
    </motion.div>
  );
};
