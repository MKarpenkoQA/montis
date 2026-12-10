import { useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { Field, ImageField } from "./fields";
import type {
  CatalogBadge,
  CatalogItem,
  CatalogLine,
  Language,
  SiteContent,
  StoreType,
} from "../content/types";

/**
 * Редакторы новых модулей админки: каталог, показатели воды, FAQ, точки продаж, документы.
 * Тексты редактируются для выбранного языка; структура (добавление/удаление) — сразу для всех языков.
 */

type Setter = Dispatch<SetStateAction<SiteContent>>;
type Upload = (onApply: (url: string) => void, file: File) => Promise<void>;
type EditorProps = { content: SiteContent; setContent: Setter; lang: Language; upload: Upload };

const LANGS: Language[] = ["ru", "uz", "en"];

const mutate = (setContent: Setter, fn: (draft: SiteContent) => void) =>
  setContent((previous) => {
    const next = structuredClone(previous);
    fn(next);
    return next;
  });

const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 7)}`;
const emptyText = <T extends Record<string, string>>(keys: (keyof T)[]) =>
  Object.fromEntries(LANGS.map((lang) => [lang, Object.fromEntries(keys.map((key) => [key, ""]))])) as Record<Language, T>;

const Box = ({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) => (
  <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-3 bg-white/70">
    <div className="flex items-center justify-between gap-3">
      <div className="eyebrow-s text-montis-navy">{title}</div>
      {actions}
    </div>
    {children}
  </div>
);

const SmallButton = ({ onClick, children, danger = false, disabled = false }: { onClick: () => void; children: ReactNode; danger?: boolean; disabled?: boolean }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`text-xs hover:underline disabled:opacity-30 ${danger ? "text-red-600" : "text-montis-navy"}`}
  >
    {children}
  </button>
);

const AddButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className="justify-self-start rounded-full border border-montis-navy px-4 py-2 eyebrow-s hover:bg-montis-navy hover:text-white transition-colors"
  >
    {children}
  </button>
);

const ColorField = ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => (
  <label className="block">
    <span className="eyebrow-s text-montis-ink/70 mb-1.5 block">{label}</span>
    <span className="flex items-center gap-2">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-montis-ink/15 bg-white" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 rounded-xl border border-montis-ink/15 px-3 py-2.5 bg-white font-mono text-sm"
      />
    </span>
  </label>
);

const Select = <T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) => (
  <label className="block">
    <span className="eyebrow-s text-montis-ink/70 mb-1.5 block">{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value as T)} className="w-full rounded-xl border border-montis-ink/15 px-3 py-2.5 bg-white">
      {options.map(([optionValue, optionLabel]) => (
        <option key={optionValue} value={optionValue}>
          {optionLabel}
        </option>
      ))}
    </select>
  </label>
);

const Checkbox = ({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (value: boolean) => void; hint?: string }) => (
  <label className="flex items-start gap-3">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-4 w-4" />
    <span>
      <span className="text-sm text-montis-navy">{label}</span>
      {hint && <span className="block text-xs text-montis-ink/50">{hint}</span>}
    </span>
  </label>
);

/** Крупный переключатель «вкл / выкл» для главных настроек линейки. */
const Toggle = ({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (value: boolean) => void; hint?: string }) => (
  <label className={`flex items-center justify-between gap-4 rounded-2xl border p-4 cursor-pointer transition-colors ${checked ? "border-emerald-300 bg-emerald-50" : "border-montis-ink/15 bg-white"}`}>
    <span>
      <span className="block text-sm font-medium text-montis-navy">{label}</span>
      {hint && <span className="block text-xs text-montis-ink/55 mt-0.5">{hint}</span>}
    </span>
    <span className="flex items-center gap-2 shrink-0">
      <span className={`text-xs font-semibold ${checked ? "text-emerald-700" : "text-montis-ink/50"}`}>{checked ? "Вкл" : "Выкл"}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only peer" />
      <span className={`relative h-6 w-11 rounded-full transition-colors ${checked ? "bg-emerald-500" : "bg-montis-ink/20"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </span>
  </label>
);

/* ---------- Каталог ---------- */

const newItem = (accent: string): CatalogItem => ({
  id: uid("item"),
  accent,
  carbonated: false,
  badge: "",
  sugar: "",
  variants: [{ volume: "", image: "" }],
  text: emptyText<{ name: string; description: string; ingredients: string }>(["name", "description", "ingredients"]),
});

export const CatalogEditor = ({ content, setContent, lang, upload }: EditorProps) => {
  const [lineIndex, setLineIndex] = useState(0);
  const line: CatalogLine | undefined = content.catalog[lineIndex];
  const updateLine = (fn: (draft: CatalogLine) => void) => mutate(setContent, (draft) => fn(draft.catalog[lineIndex]));

  return (
    <div className="grid gap-5">
      <p className="text-sm text-montis-ink/60">
        Линейки продукции: вода, лимонады и будущие напитки. Неопубликованная линейка не видна на сайте, но её можно посмотреть по
        ссылке с <code>?preview</code> — например <code>/products/lemonades/?preview</code>. Тексты — для выбранного языка.
      </p>
      <div className="flex flex-wrap gap-2">
        {content.catalog.map((candidate, index) => (
          <button
            key={candidate.slug}
            type="button"
            onClick={() => setLineIndex(index)}
            className={`rounded-full px-4 py-2 text-sm border ${index === lineIndex ? "bg-montis-navy text-white border-montis-navy" : "border-montis-ink/15"}`}
          >
            {candidate.text[lang].name || candidate.slug}
            {!candidate.published && <span className="ml-2 opacity-60">· черновик</span>}
          </button>
        ))}
        <AddButton
          onClick={() => {
            mutate(setContent, (draft) => {
              draft.catalog.push({
                slug: uid("line"),
                category: "drinks",
                published: false,
                accent: "#730b12",
                surface: "#fbefc9",
                cover: "",
                packaging: "can",
                text: emptyText<{ name: string; tagline: string; description: string }>(["name", "tagline", "description"]),
                items: [newItem("#e4c93c")],
              });
            });
            setLineIndex(content.catalog.length);
          }}
        >
          + Линейка
        </AddButton>
      </div>

      {line && (
        <>
          <Box
            title="Линейка"
            actions={
              <SmallButton
                danger
                disabled={content.catalog.length <= 1}
                onClick={() => {
                  if (!window.confirm(`Удалить линейку «${line.text[lang].name || line.slug}»?`)) return;
                  mutate(setContent, (draft) => {
                    draft.catalog.splice(lineIndex, 1);
                  });
                  setLineIndex(0);
                }}
              >
                Удалить линейку
              </SmallButton>
            }
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <Toggle
                label="Показывать на сайте"
                checked={line.published}
                onChange={(value) => updateLine((d) => (d.published = value))}
                hint={
                  line.published
                    ? "Видна всем: каталог, страница, sitemap; «Напитки» — ещё и блоком на главной"
                    : `Скрыта. Посмотреть: /products/${line.slug}/?preview`
                }
              />
              <Toggle
                label="Метка «Скоро в продаже»"
                checked={line.items.length > 0 && line.items.every((candidate) => candidate.badge === "soon")}
                onChange={(value) =>
                  updateLine((d) => {
                    d.items.forEach((candidate) => {
                      if (value) candidate.badge = "soon";
                      else if (candidate.badge === "soon") candidate.badge = "";
                    });
                  })
                }
                hint="Сразу у всех вкусов. Другие метки — у каждого вкуса ниже"
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <Field
                label="Адрес (slug)"
                value={line.slug}
                onChange={(value) => updateLine((d) => (d.slug = value.toLowerCase().replace(/[^a-z0-9-]+/g, "-")))}
                hint={`/products/${line.slug}/`}
              />
              <Select
                label="Категория"
                value={line.category}
                options={[
                  ["water", "Вода"],
                  ["drinks", "Напитки"],
                ]}
                onChange={(value) => updateLine((d) => (d.category = value))}
              />
              <Select
                label="Упаковка"
                value={line.packaging}
                options={[
                  ["pet", "ПЭТ"],
                  ["can", "Банка"],
                  ["glass", "Стекло"],
                ]}
                onChange={(value) => updateLine((d) => (d.packaging = value))}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <ColorField label="Цвет линейки" value={line.accent} onChange={(value) => updateLine((d) => (d.accent = value))} />
              <ColorField label="Фон карточки и страницы" value={line.surface} onChange={(value) => updateLine((d) => (d.surface = value))} />
            </div>
            <Field label="Название" value={line.text[lang].name} onChange={(value) => updateLine((d) => (d.text[lang].name = value))} />
            <Field label="Подзаголовок" value={line.text[lang].tagline} onChange={(value) => updateLine((d) => (d.text[lang].tagline = value))} />
            <Field
              label="Описание"
              value={line.text[lang].description}
              onChange={(value) => updateLine((d) => (d.text[lang].description = value))}
              multiline
            />
            <ImageField
              label="Обложка для карточки"
              value={line.cover}
              onChange={(value) => updateLine((d) => (d.cover = value))}
              onUpload={(file) => upload((url) => updateLine((d) => (d.cover = url)), file)}
            />
          </Box>

          {line.items.map((item, itemIndex) => {
            const updateItem = (fn: (draft: CatalogItem) => void) => updateLine((d) => fn(d.items[itemIndex]));
            return (
              <Box
                key={item.id}
                title={`Вид / вкус ${itemIndex + 1}: ${item.text[lang].name || "без названия"}`}
                actions={
                  <SmallButton
                    danger
                    disabled={line.items.length <= 1}
                    onClick={() => window.confirm("Удалить этот вид на всех языках?") && updateLine((d) => d.items.splice(itemIndex, 1))}
                  >
                    Удалить
                  </SmallButton>
                }
              >
                <div className="grid sm:grid-cols-3 gap-3">
                  <Field label="Название" value={item.text[lang].name} onChange={(value) => updateItem((d) => (d.text[lang].name = value))} />
                  <ColorField label="Цвет вкуса" value={item.accent} onChange={(value) => updateItem((d) => (d.accent = value))} />
                  <Select<CatalogBadge>
                    label="Метка"
                    value={item.badge}
                    options={[
                      ["", "Нет"],
                      ["new", "Новинка"],
                      ["soon", "Скоро в продаже"],
                      ["limited", "Лимитированная серия"],
                    ]}
                    onChange={(value) => updateItem((d) => (d.badge = value))}
                  />
                </div>
                <Field label="Описание" value={item.text[lang].description} onChange={(value) => updateItem((d) => (d.text[lang].description = value))} multiline />
                <Field label="Состав" value={item.text[lang].ingredients} onChange={(value) => updateItem((d) => (d.text[lang].ingredients = value))} multiline />
                <div className="grid sm:grid-cols-2 gap-3 items-end">
                  <Field label="Сахар на 100 мл" value={item.sugar} onChange={(value) => updateItem((d) => (d.sugar = value))} hint="Например «4 г». Для воды оставьте пустым" />
                  <Checkbox label="Газированный" checked={item.carbonated} onChange={(value) => updateItem((d) => (d.carbonated = value))} />
                </div>
                <div className="grid gap-3">
                  <div className="eyebrow-s text-montis-ink/60">Объёмы и фото</div>
                  {item.variants.map((variant, variantIndex) => (
                    <div key={variantIndex} className="rounded-xl border border-montis-ink/10 p-3 grid gap-3 bg-montis-cream/40">
                      <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
                        <Field
                          label="Объём"
                          value={variant.volume}
                          onChange={(value) => updateItem((d) => (d.variants[variantIndex].volume = value))}
                          hint="«0,5 л». Пусто — не показывать"
                        />
                        <Field
                          label="Штук в блоке"
                          value={variant.packCount ? String(variant.packCount) : ""}
                          onChange={(value) =>
                            updateItem((d) => {
                              const count = Number(value.replace(/\D/g, ""));
                              if (count > 0) d.variants[variantIndex].packCount = count;
                              else delete d.variants[variantIndex].packCount;
                            })
                          }
                        />
                        <SmallButton danger disabled={item.variants.length <= 1} onClick={() => updateItem((d) => d.variants.splice(variantIndex, 1))}>
                          Удалить объём
                        </SmallButton>
                      </div>
                      <ImageField
                        label="Фото (PNG/WebP с прозрачным фоном)"
                        value={variant.image}
                        onChange={(value) => updateItem((d) => (d.variants[variantIndex].image = value))}
                        onUpload={(file) => upload((url) => updateItem((d) => (d.variants[variantIndex].image = url)), file)}
                      />
                    </div>
                  ))}
                  <AddButton onClick={() => updateItem((d) => d.variants.push({ volume: "", image: d.variants[d.variants.length - 1]?.image ?? "" }))}>
                    + Объём
                  </AddButton>
                </div>
                <div className="grid gap-3">
                  <div className="eyebrow-s text-montis-ink/60">Галерея на странице продукта (широкие фото, первое — крупное)</div>
                  {(item.gallery ?? []).map((src, galleryIndex) => (
                    <div key={galleryIndex} className="grid sm:grid-cols-[1fr_auto] gap-3 items-end">
                      <ImageField
                        label={`Фото ${galleryIndex + 1}`}
                        value={src}
                        accept="image/*"
                        onChange={(value) => updateItem((d) => { d.gallery![galleryIndex] = value; })}
                        onUpload={(file) => upload((url) => updateItem((d) => { d.gallery![galleryIndex] = url; }), file)}
                      />
                      <SmallButton danger onClick={() => updateItem((d) => { d.gallery!.splice(galleryIndex, 1); })}>Удалить</SmallButton>
                    </div>
                  ))}
                  {(item.gallery?.length ?? 0) < 3 && (
                    <AddButton onClick={() => updateItem((d) => { d.gallery = [...(d.gallery ?? []), ""]; })}>+ Фото в галерею</AddButton>
                  )}
                </div>
              </Box>
            );
          })}
          <AddButton onClick={() => updateLine((d) => d.items.push(newItem(d.accent)))}>+ Вид / вкус</AddButton>
        </>
      )}
    </div>
  );
};

/* ---------- Показатели воды ---------- */

export const CompositionListEditor = ({ content, setContent, lang }: Omit<EditorProps, "upload">) => {
  const list = content.translations[lang].composition.list ?? [];
  const update = (fn: (draft: NonNullable<SiteContent["translations"]["ru"]["composition"]["list"]>) => void) =>
    mutate(setContent, (draft) => {
      const composition = draft.translations[lang].composition;
      composition.list = composition.list ?? [];
      fn(composition.list);
    });

  return (
    <Box title="Показатели воды (карточки на главной и на странице «Качество»)">
      {list.map((row, index) => (
        <div key={index} className="grid sm:grid-cols-[1fr_1fr_1.4fr_auto] gap-2 items-end">
          <Field label="Метка" value={row.label} onChange={(value) => update((d) => (d[index].label = value))} />
          <Field label="Значение" value={row.value} onChange={(value) => update((d) => (d[index].value = value))} />
          <Field label="Подпись" value={row.desc} onChange={(value) => update((d) => (d[index].desc = value))} />
          <SmallButton danger onClick={() => update((d) => d.splice(index, 1))}>
            Удалить
          </SmallButton>
        </div>
      ))}
      <AddButton onClick={() => update((d) => d.push({ label: "", value: "", desc: "" }))}>+ Показатель</AddButton>
      <p className="text-xs text-montis-ink/50">Данные — из протокола лабораторного анализа. Список для каждого языка свой.</p>
    </Box>
  );
};

/* ---------- FAQ ---------- */

export const FaqEditor = ({ content, setContent, lang }: Omit<EditorProps, "upload">) => (
  <div className="grid gap-4">
    <p className="text-sm text-montis-ink/60">
      Вопросы и ответы на странице «Вопросы» (и в разметке для Google). Вопрос добавляется сразу на всех языках — заполните его на RU,
      UZ и EN. Пустой вопрос на сайте не показывается.
    </p>
    {content.faq.map((item, index) => (
      <Box
        key={item.id}
        title={`Вопрос ${index + 1}`}
        actions={
          <span className="flex gap-3">
            <SmallButton
              disabled={index === 0}
              onClick={() =>
                mutate(setContent, (d) => {
                  [d.faq[index - 1], d.faq[index]] = [d.faq[index], d.faq[index - 1]];
                })
              }
            >
              ↑
            </SmallButton>
            <SmallButton danger onClick={() => window.confirm("Удалить вопрос на всех языках?") && mutate(setContent, (d) => d.faq.splice(index, 1))}>
              Удалить
            </SmallButton>
          </span>
        }
      >
        <Field label="Вопрос" value={item.text[lang].q} onChange={(value) => mutate(setContent, (d) => (d.faq[index].text[lang].q = value))} />
        <Field label="Ответ" value={item.text[lang].a} onChange={(value) => mutate(setContent, (d) => (d.faq[index].text[lang].a = value))} multiline />
      </Box>
    ))}
    <AddButton onClick={() => mutate(setContent, (d) => d.faq.push({ id: uid("q"), text: emptyText<{ q: string; a: string }>(["q", "a"]) }))}>
      + Вопрос
    </AddButton>
  </div>
);

/* ---------- Точки продаж ---------- */

export const StoresEditor = ({ content, setContent }: Omit<EditorProps, "upload" | "lang">) => (
  <div className="grid gap-4">
    <p className="text-sm text-montis-ink/60">
      Список на странице «Где купить». Ссылка (https://…) — например, на страницу MONTIS в Uzum Market. Общий для всех языков.
    </p>
    {content.stores.map((store, index) => (
      <div key={store.id} className="rounded-2xl border border-montis-ink/10 p-3 grid sm:grid-cols-[1.2fr_minmax(8.5rem,0.9fr)_1.4fr_1.4fr_auto] gap-2 items-end bg-white/70">
        <Field label="Название" value={store.name} onChange={(value) => mutate(setContent, (d) => (d.stores[index].name = value))} />
        <Select<StoreType>
          label="Тип"
          value={store.type}
          options={[
            ["online", "Онлайн"],
            ["retail", "Магазин"],
            ["horeca", "HoReCa"],
          ]}
          onChange={(value) => mutate(setContent, (d) => (d.stores[index].type = value))}
        />
        <Field label="Адрес" value={store.address} onChange={(value) => mutate(setContent, (d) => (d.stores[index].address = value))} />
        <Field label="Ссылка" value={store.url} onChange={(value) => mutate(setContent, (d) => (d.stores[index].url = value.trim()))} />
        <SmallButton danger onClick={() => mutate(setContent, (d) => d.stores.splice(index, 1))}>
          Удалить
        </SmallButton>
      </div>
    ))}
    <AddButton onClick={() => mutate(setContent, (d) => d.stores.push({ id: uid("store"), name: "", type: "retail", url: "", address: "" }))}>
      + Точка продаж
    </AddButton>
  </div>
);

/* ---------- Документы ---------- */

export const DocumentsEditor = ({ content, setContent, lang, upload }: EditorProps) => (
  <div className="grid gap-4">
    <p className="text-sm text-montis-ink/60">
      Сертификаты и заключения на странице «Качество». Превью — картинка документа; файл — PDF для скачивания (необязательно).
    </p>
    {content.documents.map((doc, index) => (
      <Box
        key={doc.id}
        title={doc.text[lang].title || `Документ ${index + 1}`}
        actions={
          <SmallButton danger onClick={() => window.confirm("Удалить документ?") && mutate(setContent, (d) => d.documents.splice(index, 1))}>
            Удалить
          </SmallButton>
        }
      >
        <Field label="Название" value={doc.text[lang].title} onChange={(value) => mutate(setContent, (d) => (d.documents[index].text[lang].title = value))} />
        <Field label="Примечание" value={doc.text[lang].note} onChange={(value) => mutate(setContent, (d) => (d.documents[index].text[lang].note = value))} hint="Например: «действует до 30.03.2029»" />
        <ImageField
          label="Превью (картинка)"
          value={doc.image}
          onChange={(value) => mutate(setContent, (d) => (d.documents[index].image = value))}
          onUpload={(file) => upload((url) => mutate(setContent, (d) => (d.documents[index].image = url)), file)}
          accept="image/*"
        />
        <ImageField
          label="Файл (PDF)"
          value={doc.file}
          onChange={(value) => mutate(setContent, (d) => (d.documents[index].file = value))}
          onUpload={(file) => upload((url) => mutate(setContent, (d) => (d.documents[index].file = url)), file)}
          accept="application/pdf,image/*"
        />
      </Box>
    ))}
    <AddButton
      onClick={() =>
        mutate(setContent, (d) => d.documents.push({ id: uid("doc"), image: "", file: "", text: emptyText<{ title: string; note: string }>(["title", "note"]) }))
      }
    >
      + Документ
    </AddButton>
  </div>
);
