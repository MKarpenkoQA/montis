import { SectionIntro } from "../ui/SectionIntro";

type PageIntroProps = {
  eyebrow: string;
  title: string;
  text: string;
  /** Тёмный вариант (navy) для страниц-«историй». */
  dark?: boolean;
};

/** Шапка внутренней страницы: тот же стиль, что у секций главной. */
export const PageIntro = ({ eyebrow, title, text, dark = false }: PageIntroProps) => (
  <section
    className={`relative overflow-hidden pt-[clamp(7.5rem,18vh,11rem)] pb-[clamp(3rem,8vh,5rem)] ${
      dark ? "bg-montis-navy text-white" : "bg-montis-cream"
    }`}
  >
    {dark && <div className="absolute inset-0 opacity-25 blur-3xl bg-gradient-to-r from-montis-blue via-transparent to-transparent" />}
    <div className="site-container relative">
      <SectionIntro
        eyebrow={eyebrow}
        title={title}
        titleAs="h1"
        description={text}
        eyebrowClassName={`${dark ? "text-montis-blue" : "text-montis-navy"} mb-5`}
        titleClassName={`font-sans not-italic text-section-display-lg ${dark ? "text-white" : "text-montis-navy"}`}
        descriptionClassName={dark ? "text-white/70" : "text-montis-ink/70 max-w-md"}
      />
    </div>
  </section>
);
