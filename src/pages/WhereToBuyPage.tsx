import { useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { PageIntro } from "../components/pages/PageIntro";
import { ArrowPillButton } from "../components/ui/ArrowPillButton";
import { UI } from "../content/ui";
import { pagePath } from "../lib/routes";
import type { Language, SiteContent, StoreType } from "../content/types";

type WhereToBuyPageProps = { content: SiteContent; lang: Language };

export const WhereToBuyPage = ({ content, lang }: WhereToBuyPageProps) => {
  const ui = UI[lang];
  const stores = content.stores.filter((store) => store.name.trim());
  const types = (["online", "retail", "horeca"] as StoreType[]).filter((type) => stores.some((store) => store.type === type));
  const [filter, setFilter] = useState<"all" | StoreType>("all");
  const shown = filter === "all" ? stores : stores.filter((store) => store.type === filter);
  const { mapEmbedUrl, mapExternalUrl } = content.settings;

  return (
    <>
      <PageIntro eyebrow={ui.where.eyebrow} title={ui.where.title} text={ui.where.text} />
      <section className="bg-montis-cream pb-[clamp(4rem,10vh,6rem)]">
        <div className="site-container">
          {types.length > 1 && (
            <div className="flex flex-wrap gap-2 mb-8" role="tablist">
              {(["all", ...types] as const).map((key) => (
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
                  {ui.where[key]}
                  {key !== "all" && <span className="ml-2 opacity-60">{stores.filter((s) => s.type === key).length}</span>}
                </button>
              ))}
            </div>
          )}

          {shown.length ? (
            <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              {shown.map((store) => {
                const body = (
                  <>
                    <span className="eyebrow-s text-montis-blue">{ui.where[store.type]}</span>
                    <span className="block font-sans not-italic text-xl md:text-2xl text-montis-navy mt-2 leading-tight">{store.name}</span>
                    {store.address && (
                      <span className="mt-2 flex items-start gap-1.5 text-sm text-montis-ink/60">
                        <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {store.address}
                      </span>
                    )}
                    {store.url && (
                      <span className="mt-4 inline-flex items-center gap-1.5 eyebrow-s text-montis-navy">
                        {ui.where.open} <ExternalLink className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </>
                );
                const className =
                  "block h-full rounded-2xl border border-montis-ink/10 bg-white/80 p-5 md:p-6 transition-colors";
                return (
                  <li key={store.id}>
                    {store.url ? (
                      <a href={store.url} target="_blank" rel="noopener noreferrer" className={`${className} hover:border-montis-navy/40`}>
                        {body}
                      </a>
                    ) : (
                      <div className={className}>{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-montis-ink/60">{ui.where.empty}</p>
          )}
        </div>
      </section>

      {mapEmbedUrl && (
        <section className="bg-montis-cream pb-[clamp(4rem,10vh,6rem)]">
          <div className="site-container">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
              <h2 className="font-sans not-italic text-3xl text-montis-navy">{ui.where.map}</h2>
              {mapExternalUrl && (
                <a href={mapExternalUrl} target="_blank" rel="noopener noreferrer" className="eyebrow-s text-montis-navy hover:text-montis-blue">
                  {content.translations[lang].distributors.mapLink} ↗
                </a>
              )}
            </div>
            <div className="relative aspect-[4/5] sm:aspect-[16/10] md:aspect-[21/9] rounded-3xl overflow-hidden border border-montis-ink/10 bg-white">
              <iframe title={ui.where.map} src={mapEmbedUrl} className="absolute inset-0 h-full w-full border-0" loading="lazy" />
            </div>
          </div>
        </section>
      )}

      <section className="bg-montis-navy py-14">
        <div className="site-container flex flex-col md:flex-row md:items-center justify-between gap-6">
          <p className="font-sans not-italic text-2xl md:text-3xl text-white">{ui.where.partnersCta}</p>
          <ArrowPillButton href={pagePath(lang, "partners")} label={ui.nav.partners} variant="light" className="pl-6 pr-5 py-3.5" />
        </div>
      </section>
    </>
  );
};
