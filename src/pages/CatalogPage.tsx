import { useMemo, useState } from "react";
import { PageIntro } from "../components/pages/PageIntro";
import { LineCard } from "../components/pages/LineCard";
import { UI } from "../content/ui";
import type { CatalogCategory, Language, SiteContent } from "../content/types";

type CatalogPageProps = { content: SiteContent; lang: Language; preview: boolean };

export const visibleLines = (content: SiteContent, preview: boolean) =>
  content.catalog.filter((line) => line.published || preview);

export const CatalogPage = ({ content, lang, preview }: CatalogPageProps) => {
  const ui = UI[lang];
  const lines = useMemo(() => visibleLines(content, preview), [content, preview]);
  const categories = Array.from(new Set(lines.map((line) => line.category)));
  const [filter, setFilter] = useState<"all" | CatalogCategory>("all");
  const shown = filter === "all" ? lines : lines.filter((line) => line.category === filter);

  return (
    <>
      <PageIntro eyebrow={ui.catalog.eyebrow} title={ui.catalog.title} text={ui.catalog.text} />
      <section className="bg-montis-cream pb-[clamp(5rem,12vh,8rem)]">
        <div className="site-container">
          {categories.length > 1 && (
            <div className="flex flex-wrap gap-2 mb-8" role="tablist" aria-label={ui.catalog.eyebrow}>
              {(["all", ...categories] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={filter === key}
                  onClick={() => setFilter(key)}
                  className={`min-h-[44px] rounded-full px-5 eyebrow-s border transition-colors ${
                    filter === key ? "bg-montis-navy text-white border-montis-navy" : "border-montis-ink/15 text-montis-navy hover:border-montis-navy/40"
                  }`}
                >
                  {key === "all" ? ui.catalog.all : key === "water" ? ui.catalog.water : ui.catalog.drinks}
                </button>
              ))}
            </div>
          )}
          <div className={`grid grid-cols-1 gap-5 ${shown.length > 1 ? "md:grid-cols-2" : ""}`}>
            {shown.map((line, index) => (
              <LineCard key={line.slug} line={line} lang={lang} index={index} wide={shown.length === 1} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
};
