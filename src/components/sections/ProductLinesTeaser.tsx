import { SectionIntro } from "../ui/SectionIntro";
import { LineCard } from "../pages/LineCard";
import { UI } from "../../content/ui";
import type { Language, SiteContent } from "../../content/types";

/**
 * Другие линейки (сладкие напитки и т.п.) на главной. Блок появляется сам,
 * как только в админке опубликована линейка из категории «Напитки».
 */
export const ProductLinesTeaser = ({ content, lang, preview }: { content: SiteContent; lang: Language; preview: boolean }) => {
  const lines = content.catalog.filter((line) => line.category === "drinks" && (line.published || preview));
  if (!lines.length) return null;
  const ui = UI[lang];
  return (
    <section id="drinks" className="relative py-[clamp(5rem,12vh,8rem)] bg-white overflow-hidden">
      <div className="site-container">
        <SectionIntro
          eyebrow={`✦ ${ui.catalog.drinks}`}
          title={ui.catalog.drinksTitle}
          description={ui.catalog.drinksText}
          eyebrowClassName="mb-5"
          titleClassName="font-sans not-italic text-section-display-lg"
          descriptionClassName="text-montis-ink/70 max-w-md"
        />
        <div className={`grid gap-5 mt-12 ${lines.length > 1 ? "md:grid-cols-2" : ""}`}>
          {lines.map((line, index) => (
            <LineCard key={line.slug} line={line} lang={lang} index={index} wide={lines.length === 1} />
          ))}
        </div>
      </div>
    </section>
  );
};
