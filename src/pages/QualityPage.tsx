import { motion } from "motion/react";
import { FileText, Filter, Layers, Sun, Wind } from "lucide-react";
import { PageIntro } from "../components/pages/PageIntro";
import { ResponsiveImage } from "../components/ui/ResponsiveImage";
import { UI } from "../content/ui";
import { resolveMediaUrl } from "../lib/mediaUrl";
import type { Language, SiteContent } from "../content/types";

const STEP_ICONS = [Filter, Sun, Wind, Layers] as const;

type QualityPageProps = { content: SiteContent; lang: Language };

export const QualityPage = ({ content, lang }: QualityPageProps) => {
  const ui = UI[lang];
  const t = content.translations[lang];
  const profile = t.composition.list ?? [];
  const documents = content.documents.filter((doc) => doc.image || doc.file);

  return (
    <>
      <PageIntro eyebrow={ui.quality.eyebrow} title={ui.quality.title} text={ui.quality.text} />

      <section className="bg-montis-cream pb-[clamp(4rem,10vh,6rem)]">
        <div className="site-container grid md:grid-cols-2 gap-5">
          <div className="rounded-3xl bg-montis-navy text-white p-8 md:p-10 flex flex-col justify-between min-h-[320px]">
            <span className="eyebrow text-montis-blue">{ui.quality.sourceTitle}</span>
            <div>
              <div className="font-sans not-italic text-[clamp(4rem,10vw,7rem)] leading-none tabular-nums">
                {t.source.depthMax}
                <span className="text-2xl md:text-3xl text-white/60 ml-2">{t.source.depthUnit}</span>
              </div>
              <p className="mt-5 text-white/75 leading-relaxed max-w-md">{t.source.text}</p>
            </div>
          </div>
          <div className="rounded-3xl bg-white border border-montis-ink/10 p-8 md:p-10 flex flex-col justify-between min-h-[320px]">
            <span className="eyebrow text-montis-navy">{ui.quality.plantTitle}</span>
            <p className="mt-6 text-montis-ink/75 leading-relaxed text-lg">{ui.quality.plantText}</p>
          </div>
        </div>
      </section>

      <section className="bg-montis-navy text-white py-[clamp(4rem,10vh,7rem)]">
        <div className="site-container">
          <h2 className="font-sans not-italic text-section-display-lg mb-10 md:mb-14">{ui.quality.purificationTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {t.purification.steps.map((step, index) => {
              const Icon = STEP_ICONS[index] ?? Filter;
              return (
                <motion.div
                  key={step.title}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-10% 0px" }}
                  transition={{ duration: 0.6, delay: index * 0.08 }}
                  className="relative overflow-hidden rounded-3xl min-h-[300px] flex flex-col justify-end p-6"
                >
                  <ResponsiveImage
                    src={resolveMediaUrl(content.media.purificationSteps[index])}
                    alt={step.title}
                    sizes="(max-width: 640px) 100vw, 25vw"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-montis-navy via-montis-navy/70 to-montis-navy/20" />
                  <div className="relative">
                    <div className="flex items-center justify-between mb-4">
                      <span className="eyebrow-s text-white/70">0{index + 1}</span>
                      <span className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center">
                        <Icon className="w-4 h-4 text-montis-blue" />
                      </span>
                    </div>
                    <h3 className="font-sans not-italic text-2xl">{step.title}</h3>
                    <p className="mt-2 text-sm text-white/80 leading-relaxed">{step.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-white py-[clamp(4rem,10vh,6rem)]">
        <div className="site-container grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7">
            <h2 className="font-sans not-italic text-3xl md:text-4xl text-montis-navy mb-6">{ui.quality.compositionTitle}</h2>
            <dl className="divide-y divide-montis-ink/10 border-y border-montis-ink/10">
              {profile.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-6 py-4">
                  <dt className="text-montis-ink/70">{row.desc}</dt>
                  <dd className="font-sans text-xl md:text-2xl text-montis-navy tabular-nums">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="lg:col-span-5 grid gap-4 content-start">
            <div className="rounded-3xl bg-montis-cream p-6 md:p-8">
              <h3 className="eyebrow text-montis-navy mb-3">{ui.quality.standardsTitle}</h3>
              <p className="text-montis-ink/75 leading-relaxed">{ui.quality.standardsText}</p>
            </div>
            <div className="rounded-3xl bg-montis-cream p-6 md:p-8">
              <h3 className="eyebrow text-montis-navy mb-3">{ui.quality.storageTitle}</h3>
              <p className="text-montis-ink/75 leading-relaxed">{ui.quality.storageText}</p>
            </div>
          </div>
        </div>
      </section>

      {documents.length > 0 && (
        <section id="documents" className="bg-montis-cream py-[clamp(4rem,10vh,6rem)]">
          <div className="site-container">
            <h2 className="font-sans not-italic text-3xl md:text-4xl text-montis-navy mb-8">{ui.quality.documentsTitle}</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {documents.map((doc) => {
                const href = resolveMediaUrl(doc.file || doc.image);
                return (
                  <a
                    key={doc.id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block rounded-3xl bg-white border border-montis-ink/10 overflow-hidden hover:border-montis-navy/40 transition-colors"
                  >
                    {doc.image ? (
                      <div className="aspect-[3/4] bg-montis-ink/5 overflow-hidden">
                        <img
                          src={resolveMediaUrl(doc.image)}
                          alt={doc.text[lang].title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[3/4] flex items-center justify-center bg-montis-ink/5">
                        <FileText className="w-10 h-10 text-montis-navy/50" />
                      </div>
                    )}
                    <div className="p-4 md:p-5">
                      <h3 className="font-medium text-montis-navy leading-snug">{doc.text[lang].title}</h3>
                      {doc.text[lang].note && <p className="mt-1 text-sm text-montis-ink/60">{doc.text[lang].note}</p>}
                      <span className="mt-3 inline-block eyebrow-s text-montis-blue">{ui.quality.openDocument} ↗</span>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </>
  );
};
