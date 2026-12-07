import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, type KeyboardEvent } from "react";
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

/** Размер фонового названия: короткие слова крупнее, длинные мельче — чтобы влезали целиком. */
const watermarkSize = (word: string) => {
  const length = Math.max(word.length, 4);
  return `clamp(2.5rem, ${Math.min(13, 95 / length).toFixed(2)}vw, ${Math.min(10, 62 / length).toFixed(2)}rem)`;
};
const SWIPE_VELOCITY = 400;

/**
 * Карусель вкусов: банка по центру, соседние выглядывают по бокам.
 * Листается свайпом/перетаскиванием, стрелками и клавишами ← →; по кругу.
 */
export const FlavorCarousel = ({ items, activeIndex, onChange, lang, lineName, badgeLabel, badgeColor, labels }: FlavorCarouselProps) => {
  const count = items.length;
  const go = useCallback((step: number) => onChange((activeIndex + step + count) % count), [activeIndex, count, onChange]);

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
          onDragEnd={handleDragEnd}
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

        {badge && (
          <span
            className="absolute left-1/2 -translate-x-1/2 top-2 z-10 eyebrow-s whitespace-nowrap rounded-full px-3 py-1.5 text-white shadow-md"
            style={{ backgroundColor: badgeColor }}
          >
            {badge}
          </span>
        )}

        <button
          type="button"
          onClick={() => go(-1)}
          aria-label={labels.prev}
          className="hidden md:inline-flex absolute left-0 top-1/2 -translate-y-1/2 z-10 h-12 w-12 items-center justify-center rounded-full bg-white/80 text-montis-navy shadow-md backdrop-blur hover:bg-white transition-colors"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label={labels.next}
          className="hidden md:inline-flex absolute right-0 top-1/2 -translate-y-1/2 z-10 h-12 w-12 items-center justify-center rounded-full bg-white/80 text-montis-navy shadow-md backdrop-blur hover:bg-white transition-colors"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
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
              onClick={() => onChange(index)}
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
      <p className="mt-2 text-center text-xs text-montis-ink/50 md:hidden">{labels.hint}</p>
    </div>
  );
};
