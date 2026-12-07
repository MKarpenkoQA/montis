import { ArrowPillButton } from "../components/ui/ArrowPillButton";
import { LANGUAGE_PATHS } from "../content/seo";
import { UI } from "../content/ui";
import type { Language } from "../content/types";

const TEXT: Record<Language, { title: string; text: string }> = {
  ru: { title: "Страница не найдена", text: "Возможно, она переехала. Вернитесь на главную или откройте каталог." },
  uz: { title: "Sahifa topilmadi", text: "Ehtimol, u ko‘chirilgan. Bosh sahifaga qayting yoki katalogni oching." },
  en: { title: "Page not found", text: "It may have moved. Go back home or open the catalogue." },
};

export const NotFoundPage = ({ lang }: { lang: Language }) => (
  <section className="min-h-[70vh] bg-montis-cream flex items-center pt-28 pb-20">
    <div className="site-container">
      <p className="eyebrow text-montis-blue mb-4">404</p>
      <h1 className="font-sans not-italic text-section-display-lg text-montis-navy">{TEXT[lang].title}</h1>
      <p className="mt-4 text-montis-ink/70 max-w-md">{TEXT[lang].text}</p>
      <ArrowPillButton href={LANGUAGE_PATHS[lang]} label={UI[lang].nav.home} className="mt-8 pl-6 pr-5 py-3.5" />
    </div>
  </section>
);
