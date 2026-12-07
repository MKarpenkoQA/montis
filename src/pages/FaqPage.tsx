import { Plus } from "lucide-react";
import { PageIntro } from "../components/pages/PageIntro";
import { ArrowPillButton } from "../components/ui/ArrowPillButton";
import { UI } from "../content/ui";
import { pagePath } from "../lib/routes";
import type { Language, SiteContent } from "../content/types";

type FaqPageProps = { content: SiteContent; lang: Language };

export const FaqPage = ({ content, lang }: FaqPageProps) => {
  const ui = UI[lang];
  const items = content.faq.filter((item) => item.text[lang].q.trim());

  return (
    <>
      <PageIntro eyebrow={ui.faq.eyebrow} title={ui.faq.title} text={ui.faq.text} />
      <section className="bg-montis-cream pb-[clamp(4rem,10vh,6rem)]">
        <div className="site-container max-w-4xl">
          <div className="divide-y divide-montis-ink/10 border-y border-montis-ink/10">
            {items.map((item, index) => (
              <details key={item.id} className="group py-2" open={index === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 min-h-[56px] [&::-webkit-details-marker]:hidden">
                  <span className="font-sans not-italic text-xl md:text-2xl text-montis-navy leading-snug">{item.text[lang].q}</span>
                  <span className="shrink-0 w-10 h-10 rounded-full border border-montis-ink/15 flex items-center justify-center transition-transform duration-300 group-open:rotate-45">
                    <Plus className="w-4 h-4 text-montis-navy" />
                  </span>
                </summary>
                <p className="pb-5 pr-14 text-montis-ink/75 leading-relaxed">{item.text[lang].a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <ArrowPillButton href={pagePath(lang, "partners")} label={ui.nav.partners} variant="outline" className="pl-6 pr-5 py-3.5" />
            <ArrowPillButton href={pagePath(lang, "quality")} label={ui.nav.quality} variant="outline" className="pl-6 pr-5 py-3.5" />
          </div>
        </div>
      </section>
    </>
  );
};
