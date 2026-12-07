import { motion } from "motion/react";
import { ArrowGlyph } from "../ui/ArrowGlyph";
import { ResponsiveImage } from "../ui/ResponsiveImage";
import { AppLink } from "../../lib/navigation";
import { pagePath } from "../../lib/routes";
import { resolveMediaUrl } from "../../lib/mediaUrl";
import { UI } from "../../content/ui";
import type { CatalogLine, Language } from "../../content/types";

const DRAFT_LABEL: Record<Language, string> = { ru: "черновик", uz: "qoralama", en: "draft" };

type LineCardProps = {
  line: CatalogLine;
  lang: Language;
  index?: number;
  /** Единственная линейка: карточка во всю ширину, текст слева, фото справа. */
  wide?: boolean;
};

/** Карточка линейки продукции: цвет фона и акцент берутся из настроек линейки. */
export const LineCard = ({ line, lang, index = 0, wide = false }: LineCardProps) => {
  const text = line.text[lang];
  const ui = UI[lang];
  const badge = line.items.find((item) => item.badge)?.badge;
  // Обложка-фотография (JPG) заполняет свою часть карточки; вырезанные PNG/WebP стоят «на полу».
  const covers = line.items.length > 1 && line.packaging === "can" ? line.items.slice(0, 4) : [];
  // Банки (несколько вкусов) показываем рядком, даже если обложка — фото: так карточка сразу говорит «вкусы».
  const isPhoto = !covers.length && /\.jpe?g(\?|$)/i.test(line.cover);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.6, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
    >
      <AppLink
        href={pagePath(lang, "product", line.slug)}
        className={`group relative flex h-full min-h-[440px] md:min-h-[520px] flex-col overflow-hidden ${wide ? "md:flex-row md:min-h-[460px]" : ""} rounded-[28px] border border-montis-ink/10 shadow-[0_12px_40px_rgba(15,29,61,0.08)] transition-shadow hover:shadow-[0_18px_60px_rgba(15,29,61,0.14)]`}
        style={{ backgroundColor: line.surface }}
      >
        <div className={`relative z-10 p-6 md:p-8 ${wide ? "md:w-1/2 md:p-12 lg:p-16 md:self-center md:pb-28 lg:pb-32" : ""}`}>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="eyebrow-s" style={{ color: line.accent }}>
              {line.category === "water" ? ui.catalog.water : ui.catalog.drinks}
            </span>
            {badge && (
              <span className="eyebrow-s rounded-full px-2.5 py-1 text-white" style={{ backgroundColor: line.accent }}>
                {ui.badges[badge]}
              </span>
            )}
            {!line.published && (
              <span className="eyebrow-s rounded-full px-2.5 py-1 bg-montis-ink/10 text-montis-ink">
                {DRAFT_LABEL[lang]}
              </span>
            )}
          </div>
          <h3 className={`font-sans not-italic leading-tight mt-3 ${wide ? "text-3xl md:text-5xl" : "text-3xl md:text-4xl"}`} style={{ color: line.accent }}>
            {text.name}
          </h3>
          <p className="mt-2 text-montis-ink/70 max-w-sm">{text.tagline}</p>
          {wide && text.description && (
            <p className="hidden md:block mt-5 text-montis-ink/70 max-w-md leading-relaxed">{text.description}</p>
          )}
        </div>

        <div
          className={
            isPhoto
              ? `relative flex-1 min-h-[260px] overflow-hidden ${wide ? "md:w-1/2 md:min-h-0" : ""}`
              : `relative flex-1 flex items-end justify-center px-6 pb-20 ${wide ? "md:items-center md:py-10 md:pr-10" : ""}`
          }
        >
          {covers.length ? (
            <div className="flex items-end justify-center -space-x-6 sm:-space-x-8">
              {covers.map((item, i) => (
                <ResponsiveImage
                  key={item.id}
                  src={resolveMediaUrl(item.variants[0]?.image ?? line.cover)}
                  alt={`${text.name} ${item.text[lang].name}`}
                  className={`h-[200px] sm:h-[260px] ${wide ? "md:h-[330px] lg:h-[380px]" : ""} w-auto object-contain drop-shadow-[0_18px_30px_rgba(10,18,45,0.25)] transition-transform duration-700 group-hover:-translate-y-2`}
                  sizes="160px"
                  width={420}
                  height={1100}
                  ariaHidden={i > 0}
                />
              ))}
            </div>
          ) : (
            <ResponsiveImage
              src={resolveMediaUrl(line.cover)}
              alt={text.name}
              sizes={isPhoto ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 70vw, 360px"}
              className={isPhoto
                ? "absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                : "max-h-[300px] md:max-h-[340px] w-auto max-w-full object-contain rounded-[20px] drop-shadow-[0_18px_45px_rgba(10,18,45,0.24)] transition-transform duration-700 group-hover:-translate-y-2"}
            />
          )}
        </div>

        <span
          className={`${
            isPhoto
              ? `relative self-start m-6 ${wide ? "md:absolute md:m-0 md:left-12 lg:left-16 md:bottom-12 lg:bottom-16" : ""}`
              : `absolute left-6 bottom-6 ${wide ? "md:left-12 lg:left-16 md:bottom-12 lg:bottom-16" : "md:left-8 md:bottom-8"}`
          } inline-flex items-center gap-3 eyebrow-s rounded-full pl-5 pr-4 py-3 text-white`}
          style={{ backgroundColor: line.accent }}
        >
          {ui.common.more}
          <ArrowGlyph className="shrink-0 transition-transform duration-500 group-hover:translate-x-1" />
        </span>
      </AppLink>
    </motion.div>
  );
};
