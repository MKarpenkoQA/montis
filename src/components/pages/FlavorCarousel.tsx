import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Pointer } from "lucide-react";
import { resolveMediaUrl } from "../../lib/mediaUrl";
import type { CatalogItem, Language } from "../../content/types";

/** Смешивает hex-цвет с белым: amount 0 — исходный цвет, 1 — белый. */
export const tint = (hex: string, amount: number): string => {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value.padEnd(6, "0");
  const channel = (index: number) => {
    const base = parseInt(full.slice(index, index + 2), 16) || 0;
    return Math.round(base + (255 - base) * amount)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(2)}${channel(4)}`;
};

/** Фон блока для вкуса: светлый оттенок его цвета; тёмные цвета осветляем сильнее, чтобы не было «грязи». */
export const flavorSurface = (hex: string): string => {
  const value = hex.replace("#", "").padEnd(6, "0");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return tint(hex, luminance < 0.35 ? 0.78 : 0.62);
};

type FlavorCarouselProps = {
  items: CatalogItem[];
  activeIndex: number;
  onChange: (index: number) => void;
  lang: Language;
  lineName: string;
  /** Подпись бейджа («Скоро в продаже»), если у вкуса он задан. */
  badgeLabel?: (item: CatalogItem) => string | null;
  badgeColor: string;
  labels: { prev: string; next: string; hint: string };
};

const SWIPE_DISTANCE = 60;
/** Подсказку «листайте» показываем один раз — потом запоминаем в браузере. */
const HINT_KEY = "montis:flavor-swipe-hint";

const hintAlreadySeen = () => {
  try {
    return window.localStorage.getItem(HINT_KEY) === "1";
  } catch {
    return true; // хранилище недоступно — лучше не показывать, чем показывать каждый раз
  }
};

const rememberHint = () => {
  try {
    window.localStorage.setItem(HINT_KEY, "1");
  } catch {
    /* ignore */
  }
};

/** Размер фонового названия: короткие слова крупнее, длинные мельче — чтобы влезали целиком. */
const watermarkSize = (word: string) => {
  const length = Math.max(word.length, 4);
  return `clamp(2.5rem, ${Math.min(13, 95 / length).toFixed(2)}vw, ${Math.min(10, 62 / length).toFixed(2)}rem)`;
};
const SWIPE_VELOCITY = 400;

/**
 * Карусель вкусов: банка по центру, соседние выглядывают по бокам.
 * Листается свайпом (на компьютере — перетаскиванием мышью), кликом по соседней банке и клавишами ← →; по кругу.
 */
export const FlavorCarousel = ({ items, activeIndex, onChange, lang, lineName, badgeLabel, badgeColor, labels }: FlavorCarouselProps) => {
  const count = items.length;
  const [hint, setHint] = useState(false);
  const hintTimers = useRef<number[]>([]);

  const dismissHint = useCallback(() => {
    hintTimers.current.forEach((timer) => window.clearTimeout(timer));
    hintTimers.current = [];
    setHint(false);
    rememberHint();
  }, []);

  // Первое посещение: через секунду банки «качаются», поверх проезжает палец с подсказкой.
  useEffect(() => {
    if (count < 2 || hintAlreadySeen()) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    hintTimers.current.push(window.setTimeout(() => setHint(true), 1000));
    hintTimers.current.push(window.setTimeout(dismissHint, reduceMotion ? 4000 : 5200));
    return () => hintTimers.current.forEach((timer) => window.clearTimeout(timer));
  }, [count, dismissHint]);

  const go = useCallback(
    (step: number) => {
      if (hint) dismissHint();
      onChange((activeIndex + step + count) % count);
    },
    [activeIndex, count, onChange, hint, dismissHint],
  );

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -SWIPE_DISTANCE || info.velocity.x < -SWIPE_VELOCITY) go(1);
    else if (info.offset.x > SWIPE_DISTANCE || info.velocity.x > SWIPE_VELOCITY) go(-1);
  };

  const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(-1);
    }
  };

  const active = items[activeIndex];
  const watermark = active?.text[lang].name.split(/\s*&\s*|\s+/)[0] ?? "";
  const badge = active && badgeLabel ? badgeLabel(active) : null;

  return (
    <div className="relative w-full select-none">
      <div
        className="relative h-[clamp(320px,46vh,560px)] outline-none focus-visible:ring-2 focus-visible:ring-montis-navy/40 rounded-3xl"
        role="group"
        aria-roledescription="carousel"
        aria-label={lineName}
        tabIndex={0}
        onKeyDown={handleKey}
      >
        {/* Крупное название вкуса за банкой */}
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={active?.id}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
            aria-hidden
          >
            <span
              className="font-sans font-semibold uppercase leading-none tracking-tight text-white/45 whitespace-nowrap"
              style={{ fontSize: watermarkSize(watermark) }}
            >
              {watermark}
            </span>
          </motion.div>
        </AnimatePresence>

        <motion.div
          className="absolute inset-0 cursor-grab active:cursor-grabbing touch-pan-y"
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.22}
          onDragStart={() => hint && dismissHint()}
          onDragEnd={handleDragEnd}
          animate={hint ? { x: [0, -44, 0, -44, 0] } : { x: 0 }}
          transition={hint ? { duration: 2.6, times: [0, 0.22, 0.5, 0.72, 1], ease: "easeInOut", delay: 0.3 } : { duration: 0.3 }}
        >
          {items.map((item, index) => {
            // Расстояние до активного по кругу: -1 — слева, 0 — центр, 1 — справа.
            let distance = (index - activeIndex + count) % count;
            if (distance > count / 2) distance -= count;
            const visible = Math.abs(distance) <= 1;
            const image = item.variants[0]?.image;
            return (
              <motion.div
                key={item.id}
                className="absolute left-1/2 top-1/2 h-full w-max"
                initial={false}
                style={{ x: "-50%", y: "-50%" }}
                animate={{
                  left: `${50 + distance * 34}%`,
                  scale: distance === 0 ? 1 : 0.62,
                  opacity: visible ? (distance === 0 ? 1 : 0.5) : 0,
                  filter: distance === 0 ? "blur(0px)" : "blur(1.5px)",
                  zIndex: distance === 0 ? 3 : visible ? 2 : 1,
                }}
                transition={{ type: "spring", stiffness: 260, damping: 30, mass: 0.9 }}
                onClick={() => distance !== 0 && visible && go(distance)}
                aria-hidden={distance !== 0}
              >
                {image && (
                  <img
                    src={resolveMediaUrl(image)}
                    alt={distance === 0 ? `${lineName} ${item.text[lang].name}` : ""}
                    draggable={false}
                    loading={visible ? "eager" : "lazy"}
                    className="h-full w-auto object-contain drop-shadow-[0_30px_45px_rgba(10,18,45,0.3)] pointer-events-none"
                  />
                )}
              </motion.div>
            );
          })}
        </motion.div>

        <AnimatePresence>
          {hint && (
            <motion.div
              key="swipe-hint"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.35 }}
              className="pointer-events-none absolute inset-x-0 bottom-[12%] z-20 flex flex-col items-center gap-3"
              aria-hidden
            >
              <motion.span
                className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-montis-navy shadow-lg"
                animate={{ x: [40, -40, 40, -40, 0], rotate: [8, -8, 8, -8, 0] }}
                transition={{ duration: 2.6, times: [0, 0.22, 0.5, 0.72, 1], ease: "easeInOut", delay: 0.3 }}
              >
                <Pointer className="h-6 w-6" />
              </motion.span>
              <span className="rounded-full bg-montis-navy/85 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur">
                {labels.hint}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {badge && (
          <span
            className="absolute left-1/2 -translate-x-1/2 top-2 z-10 eyebrow-s whitespace-nowrap rounded-full px-3 py-1.5 text-white shadow-md"
            style={{ backgroundColor: badgeColor }}
          >
            {badge}
          </span>
        )}

      </div>

      {/* Точки-вкусы */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2" role="tablist" aria-label={lineName}>
        {items.map((item, index) => {
          const selected = index === activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                if (hint) dismissHint();
                onChange(index);
              }}
              className={`group inline-flex min-h-[40px] items-center gap-2 rounded-full px-3 transition-all ${
                selected ? "bg-white/85 shadow-sm" : "hover:bg-white/50"
              }`}
            >
              <span
                className={`rounded-full border-2 border-white transition-all ${selected ? "h-3.5 w-3.5" : "h-2.5 w-2.5"}`}
                style={{ backgroundColor: item.accent }}
              />
              <span className={`eyebrow-s transition-colors ${selected ? "text-montis-ink" : "text-montis-ink/55"} ${selected ? "" : "hidden sm:inline"}`}>
                {item.text[lang].name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
