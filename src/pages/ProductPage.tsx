import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowPillButton } from "../components/ui/ArrowPillButton";
import { ResponsiveImage } from "../components/ui/ResponsiveImage";
import { LineCard } from "../components/pages/LineCard";
import { FlavorCarousel, flavorSurface } from "../components/pages/FlavorCarousel";
import { NotFoundPage } from "./NotFoundPage";
import { visibleLines } from "./CatalogPage";
import { findLine } from "../content/pageSeo";
import { UI } from "../content/ui";
import { pagePath } from "../lib/routes";
import { resolveMediaUrl } from "../lib/mediaUrl";
import type { Language, SiteContent } from "../content/types";

type ProductPageProps = { content: SiteContent; lang: Language; slug?: string; preview: boolean };

/**
 * Страница линейки: переключатель вида/вкуса, выбор объёма, состав.
 * Один шаблон и для воды (без газа / с газом), и для напитков (вкусы с цветами).
 */
export const ProductPage = ({ content, lang, slug, preview }: ProductPageProps) => {
  const ui = UI[lang];
  const line = findLine(content, slug);
  const [itemId, setItemId] = useState(line?.items[0]?.id);
  const [variantIndex, setVariantIndex] = useState(0);

  useEffect(() => {
    setItemId(line?.items[0]?.id);
    setVariantIndex(0);
  }, [line?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const others = useMemo(
    () => visibleLines(content, preview).filter((other) => other.slug !== line?.slug),
    [content, preview, line?.slug],
  );

  if (!line || (!line.published && !preview)) return <NotFoundPage lang={lang} />;

  const text = line.text[lang];
  const item = line.items.find((candidate) => candidate.id === itemId) ?? line.items[0];
  const variants = item?.variants ?? [];
  const variant = variants[Math.min(variantIndex, Math.max(0, variants.length - 1))];
  const accent = item?.accent ?? line.accent;
  const isWater = line.category === "water";
  const waterProfile = content.translations[lang].composition.list ?? [];
  const isStillSparklingPair = line.items.length === 2 && line.items.some((i) => i.carbonated) && line.items.some((i) => !i.carbonated);
  // Линейка со вкусами (лимонады и т.п.): карусель, фон блока перетекает в цвет вкуса.
  const isFlavorLine = line.items.length > 1 && !isStillSparklingPair;
  const activeIndex = Math.max(0, line.items.findIndex((candidate) => candidate.id === item?.id));
  const heroBackground = isFlavorLine ? flavorSurface(accent) : line.surface;

  return (
    <>
      <section
        className="relative overflow-hidden pt-[clamp(6.5rem,15vh,9rem)] pb-16 md:pb-24 transition-colors duration-700 ease-out"
        style={{ backgroundColor: heroBackground }}
      >
        <div
          className="absolute -right-[15%] top-[10%] h-[70%] w-[55%] rounded-full blur-3xl opacity-40 transition-colors duration-700"
          style={{ backgroundColor: accent }}
          aria-hidden
        />
        <div className="site-container relative grid md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-6 order-2 md:order-1">
            <span className="eyebrow" style={{ color: line.accent }}>
              ✦ {isWater ? ui.catalog.water : ui.catalog.drinks}
            </span>
            <h1 className="font-sans not-italic text-section-display-lg mt-4 leading-[0.95]" style={{ color: line.accent }}>
              {text.name}
            </h1>
            <p className="mt-4 text-xl text-montis-ink/80">{text.tagline}</p>
            <p className="mt-5 text-montis-ink/70 leading-relaxed max-w-xl">{text.description}</p>

            {isFlavorLine && item && (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-8 rounded-3xl bg-white/55 backdrop-blur-sm border border-white/60 p-5 md:p-6 max-w-xl"
                >
                  <div className="flex items-center gap-3">
                    <span className="h-3 w-3 rounded-full border-2 border-white" style={{ backgroundColor: item.accent }} />
                    <span className="font-sans text-2xl md:text-3xl" style={{ color: line.accent }}>{item.text[lang].name}</span>
                  </div>
                  <p className="mt-2 text-montis-ink/75">{item.text[lang].description}</p>
                  <div className="mt-4 flex flex-wrap gap-2 text-sm">
                    {variant?.volume && (
                      <span className="rounded-full bg-white/80 px-3 py-1.5 text-montis-ink">
                        {ui.product.packaging[line.packaging]} · {variant.volume}
                      </span>
                    )}
                    {item.sugar && (
                      <span className="rounded-full bg-white/80 px-3 py-1.5 text-montis-ink">
                        {ui.product.sugar}: {item.sugar}
                      </span>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            )}

            {line.items.length > 1 && !isFlavorLine && (
              <div className="mt-8">
                <div
                  className={isStillSparklingPair ? "inline-flex rounded-full bg-white/70 p-1 border border-montis-ink/10" : "flex flex-wrap gap-2"}
                  role="tablist"
                >
                  {line.items.map((candidate) => {
                    const active = candidate.id === item?.id;
                    const label = isStillSparklingPair
                      ? candidate.carbonated
                        ? ui.product.sparkling
                        : ui.product.still
                      : candidate.text[lang].name;
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setItemId(candidate.id);
                          setVariantIndex(0);
                        }}
                        className={`min-h-[44px] rounded-full px-5 eyebrow-s inline-flex items-center gap-2 transition-colors ${
                          isStillSparklingPair ? "" : "border"
                        } ${active ? "text-white" : "text-montis-ink hover:bg-white"}`}
                        style={active ? { backgroundColor: candidate.accent, borderColor: candidate.accent } : { borderColor: "rgba(33,48,51,0.15)" }}
                      >
                        {!isStillSparklingPair && (
                          <span className="h-2.5 w-2.5 rounded-full border border-white/70" style={{ backgroundColor: candidate.accent }} />
                        )}
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {variants.filter((v) => v.volume).length > 1 && (
              <div className="mt-6">
                <div className="eyebrow-s text-montis-ink/60 mb-2">{ui.product.volume}</div>
                <div className="flex flex-wrap gap-2">
                  {variants.map((candidate, index) => (
                    <button
                      key={`${candidate.volume}-${index}`}
                      type="button"
                      onClick={() => setVariantIndex(index)}
                      aria-pressed={index === variantIndex}
                      className={`min-h-[44px] min-w-[72px] rounded-xl px-4 border font-medium transition-colors ${
                        index === variantIndex ? "bg-montis-navy text-white border-montis-navy" : "bg-white/70 border-montis-ink/15 text-montis-navy"
                      }`}
                    >
                      {candidate.volume}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-8 flex flex-wrap gap-3">
              <ArrowPillButton href={pagePath(lang, "where")} label={ui.product.whereToBuy} className="pl-6 pr-5 py-3.5" goal="product_where_to_buy" />
            </div>
          </div>

          <div className="md:col-span-6 order-1 md:order-2 flex justify-center">
            {isFlavorLine ? (
              <FlavorCarousel
                items={line.items}
                activeIndex={activeIndex}
                onChange={(index) => {
                  setItemId(line.items[index].id);
                  setVariantIndex(0);
                }}
                lang={lang}
                lineName={text.name}
                badgeLabel={(candidate) => (candidate.badge ? ui.badges[candidate.badge] : null)}
                badgeColor={line.accent}
                labels={{ prev: ui.product.prevFlavor, next: ui.product.nextFlavor, hint: ui.product.swipeHint }}
              />
            ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={`${item?.id}-${variantIndex}`}
                initial={{ opacity: 0, y: 20, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.98 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="relative"
              >
                {item?.badge && (
                  <span className="absolute left-0 top-4 z-10 eyebrow-s whitespace-nowrap rounded-full px-3 py-1.5 text-white" style={{ backgroundColor: line.accent }}>
                    {ui.badges[item.badge]}
                  </span>
                )}
                <ResponsiveImage
                  src={resolveMediaUrl(variant?.image || line.cover)}
                  alt={`${text.name} ${item?.text[lang].name ?? ""} ${variant?.volume ?? ""}`.trim()}
                  loading="eager"
                  fetchPriority="high"
                  sizes="(max-width: 768px) 80vw, 480px"
                  className="h-[min(40vh,360px)] md:h-[min(56vh,520px)] w-auto object-contain rounded-[24px] drop-shadow-[0_24px_50px_rgba(10,18,45,0.28)]"
                />
              </motion.div>
            </AnimatePresence>
            )}
          </div>
        </div>
      </section>

      <section className="bg-white py-[clamp(4rem,10vh,6rem)]">
        {item?.gallery && item.gallery.length > 0 && (
          <div className="site-container mb-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className={`grid grid-cols-1 gap-5 ${item.gallery.length > 1 ? "md:grid-cols-3" : ""}`}
              >
                {item.gallery.slice(0, 3).map((src, index) => (
                  <div
                    key={src}
                    className={`relative overflow-hidden rounded-[28px] bg-montis-cream ${
                      item.gallery!.length > 1
                        ? `aspect-[16/10] md:aspect-auto md:min-h-[380px] ${index === 0 ? "md:col-span-2" : ""}`
                        : "aspect-[16/10] md:aspect-[1376/768]"
                    }`}
                  >
                    <ResponsiveImage
                      src={resolveMediaUrl(src)}
                      alt={index === 0 ? `${text.name} — ${item.text[lang].name}` : ""}
                      sizes={item.gallery!.length === 1 ? "(max-width: 768px) 100vw, 1280px" : index === 0 ? "(max-width: 768px) 100vw, 66vw" : "(max-width: 768px) 100vw, 33vw"}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </div>
                ))}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
        <div className="site-container grid md:grid-cols-3 gap-5">
          <InfoCard title={item?.text[lang].name ?? text.name} accent={accent}>
            <p className="text-montis-ink/75 leading-relaxed">{item?.text[lang].description}</p>
          </InfoCard>
          <InfoCard title={ui.product.ingredients} accent={accent}>
            <p className="text-montis-ink/75 leading-relaxed">{item?.text[lang].ingredients}</p>
            {item?.sugar && (
              <p className="mt-4 flex items-baseline justify-between gap-4 border-t border-montis-ink/10 pt-4">
                <span className="text-montis-ink/60 text-sm">{ui.product.sugar}</span>
                <span className="font-sans text-2xl text-montis-navy">{item.sugar}</span>
              </p>
            )}
            {!isWater && <p className="mt-3 text-sm text-montis-ink/60">{ui.product.sugarFree}</p>}
          </InfoCard>
          <InfoCard title={ui.product.packaging[line.packaging]} accent={accent}>
            <ul className="space-y-2">
              {variants.map((candidate, index) => (
                <li key={index} className="flex items-baseline justify-between gap-4 border-b border-montis-ink/10 pb-2 last:border-0">
                  <span className="font-sans text-xl text-montis-navy">{candidate.volume || ui.product.packaging[line.packaging]}</span>
                  {candidate.packCount ? <span className="text-sm text-montis-ink/60">{ui.product.pack(candidate.packCount)}</span> : null}
                </li>
              ))}
            </ul>
          </InfoCard>
        </div>

        {isWater && waterProfile.length > 0 && (
          <div className="site-container mt-5">
            <div className="rounded-3xl bg-montis-navy text-white p-6 md:p-10">
              <div className="eyebrow text-montis-blue mb-6">{ui.product.composition}</div>
              <dl className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {waterProfile.map((row) => (
                  <div key={row.label}>
                    <dt className="text-white/60 text-sm">{row.desc}</dt>
                    <dd className="font-sans text-2xl md:text-3xl mt-1">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        )}
      </section>

      {others.length > 0 && (
        <section className="bg-montis-cream py-[clamp(4rem,10vh,6rem)]">
          <div className="site-container">
            <h2 className="font-sans not-italic text-3xl md:text-4xl text-montis-navy mb-8">{ui.product.other}</h2>
            <div className={`grid grid-cols-1 gap-5 ${others.length > 1 ? "md:grid-cols-2" : ""}`}>
              {others.map((other, index) => (
                <LineCard key={other.slug} line={other} lang={lang} index={index} wide={others.length === 1} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
};

const InfoCard = ({ title, accent, children }: { title: string; accent: string; children: ReactNode }) => (
  <div className="rounded-3xl border border-montis-ink/10 bg-montis-cream/60 p-6 md:p-8">
    <div className="flex items-center gap-3 mb-4">
      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accent }} />
      <h3 className="eyebrow text-montis-navy">{title}</h3>
    </div>
    {children}
  </div>
);
