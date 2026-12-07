import { Phone, Send } from "lucide-react";
import { PageIntro } from "../components/pages/PageIntro";
import { ResponsiveImage } from "../components/ui/ResponsiveImage";
import { UI } from "../content/ui";
import { resolveMediaUrl } from "../lib/mediaUrl";
import type { Language, SiteContent } from "../content/types";

type PartnersPageProps = { content: SiteContent; lang: Language };

const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export const PartnersPage = ({ content, lang }: PartnersPageProps) => {
  const ui = UI[lang];
  const water = content.catalog.find((line) => line.category === "water");
  const formats = water?.items.find((item) => !item.carbonated)?.variants.filter((variant) => variant.volume) ?? [];
  const phones = content.settings.phones.filter(Boolean);

  return (
    <>
      <PageIntro eyebrow={ui.partners.eyebrow} title={ui.partners.title} text={ui.partners.text} dark />

      <section className="bg-montis-cream py-[clamp(4rem,10vh,6rem)]">
        <div className="site-container">
          <h2 className="font-sans not-italic text-3xl md:text-4xl text-montis-navy mb-8">{ui.partners.advantagesTitle}</h2>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ui.partners.advantages.map((advantage, index) => (
              <li key={advantage} className="rounded-3xl bg-white border border-montis-ink/10 p-6 md:p-7 flex gap-5 items-start">
                <span className="font-sans text-3xl text-montis-blue tabular-nums leading-none">0{index + 1}</span>
                <span className="text-lg text-montis-navy leading-snug">{advantage}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-white py-[clamp(4rem,10vh,6rem)]">
        <div className="site-container grid lg:grid-cols-2 gap-10">
          <div>
            <h2 className="font-sans not-italic text-3xl md:text-4xl text-montis-navy mb-6">{ui.partners.capacityTitle}</h2>
            <dl className="divide-y divide-montis-ink/10 border-y border-montis-ink/10">
              {ui.partners.capacity.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-6 py-4">
                  <dt className="text-montis-ink/70">{row.label}</dt>
                  <dd className="font-sans text-xl md:text-2xl text-montis-navy tabular-nums text-right">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          {formats.length > 0 && (
            <div>
              <h2 className="font-sans not-italic text-3xl md:text-4xl text-montis-navy mb-6">{ui.partners.formatsTitle}</h2>
              <div className="grid grid-cols-3 gap-3">
                {formats.map((variant) => (
                  <div key={variant.volume} className="rounded-3xl bg-montis-cream p-4 flex flex-col items-center text-center">
                    <ResponsiveImage
                      src={resolveMediaUrl(variant.image)}
                      alt={`MONTIS ${variant.volume}`}
                      sizes="160px"
                      className="h-36 md:h-44 w-auto object-contain"
                    />
                    <span className="mt-3 font-sans text-xl text-montis-navy">{variant.volume}</span>
                    {variant.packCount ? <span className="text-sm text-montis-ink/60">{ui.product.pack(variant.packCount)}</span> : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section id="contact-partners" className="bg-montis-navy py-[clamp(4rem,10vh,6rem)]">
        <div className="site-container grid md:grid-cols-12 gap-8 items-end">
          <div className="md:col-span-7">
            <h2 className="font-sans not-italic text-section-display-lg text-white">{ui.partners.contactTitle}</h2>
            <p className="mt-4 text-white/70 max-w-md">{ui.partners.contactText}</p>
          </div>
          <div className="md:col-span-5 flex flex-col gap-3">
            {phones.map((phone) => (
              <a
                key={phone}
                href={telHref(phone)}
                data-goal="partners_call"
                className="inline-flex items-center justify-between gap-4 rounded-full bg-white text-montis-navy px-6 min-h-[56px] font-medium hover:bg-montis-blue hover:text-white transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  <Phone className="w-4 h-4" /> {phone}
                </span>
                <span className="eyebrow-s">{ui.nav.call}</span>
              </a>
            ))}
            {content.settings.telegramUrl && (
              <a
                href={content.settings.telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-goal="partners_telegram"
                className="inline-flex items-center justify-between gap-4 rounded-full border border-white/30 text-white px-6 min-h-[56px] font-medium hover:bg-white hover:text-montis-navy transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  <Send className="w-4 h-4" /> {content.settings.telegramUrl.replace(/^https:\/\/t\.me\//, "@")}
                </span>
                <span className="eyebrow-s">{ui.nav.telegram}</span>
              </a>
            )}
          </div>
        </div>
      </section>
    </>
  );
};
