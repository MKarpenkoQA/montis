import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Language, SiteContent, SiteMedia } from "../content/types";
import { Field, ImageField } from "./fields";
import { changePassword, logout, saveContent, uploadFile } from "./api";
import { updateAllTranslations, updateSettings, updateTranslation } from "./updateContent";
import { compressImage, formatBytes } from "./compressImage";
import { CatalogEditor, CompositionListEditor, DocumentsEditor, FaqEditor, StoresEditor } from "./ModuleEditors";
import { DEFAULT_SEO } from "../content/seo";

const LANGS: { id: Language; label: string }[] = [
  { id: "ru", label: "RU" },
  { id: "uz", label: "UZ" },
  { id: "en", label: "EN" },
];

const SECTIONS = [
  "SEO",
  "Hero",
  "Источник",
  "Состав",
  "Очистка",
  "Форматы",
  "Каталог",
  "Где купить",
  "Точки продаж",
  "CTA",
  "Футер",
  "FAQ",
  "Документы",
  "Логотипы партнёров",
  "Медиа",
  "Настройки",
  "Доступ",
] as const;

type Section = (typeof SECTIONS)[number];

export const EditorPage = ({
  initialContent,
  onReload,
}: {
  initialContent: SiteContent;
  onReload: () => void;
}) => {
  const [content, setContent] = useState(initialContent);
  const [lang, setLang] = useState<Language>("ru");
  const [section, setSection] = useState<Section>("SEO");
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(initialContent));
  const statusTimer = useRef<number | undefined>(undefined);

  const t = content.translations[lang];
  const dirty = JSON.stringify(content) !== savedSnapshot;

  const showStatus = useCallback((text: string, error = false) => {
    window.clearTimeout(statusTimer.current);
    setStatus({ text, error });
    if (!error) statusTimer.current = window.setTimeout(() => setStatus(null), 4000);
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setStatus(null);
    try {
      const saved = await saveContent(content);
      setContent(saved);
      setSavedSnapshot(JSON.stringify(saved));
      showStatus("Сохранено ✓");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Ошибка сохранения", true);
    } finally {
      setSaving(false);
    }
  }, [content, showStatus]);

  const handleUpload = async (onApply: (url: string) => void, file: File) => {
    showStatus(`Подготовка «${file.name}»…`);
    try {
      const prepared = await compressImage(file).catch(() => ({ file, compressed: false, before: file.size, after: file.size }));
      showStatus(`Загрузка «${prepared.file.name}» (${formatBytes(prepared.after)})…`);
      const { url } = await uploadFile(prepared.file);
      onApply(url);
      showStatus(
        prepared.compressed
          ? `Загружено и сжато: ${formatBytes(prepared.before)} → ${formatBytes(prepared.after)}. Нажмите «Сохранить»`
          : "Файл загружен — не забудьте нажать «Сохранить»",
      );
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Не удалось загрузить файл", true);
    }
  };

  // Предупреждение о несохранённых изменениях и сохранение по Ctrl/Cmd+S.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!saving) void handleSave();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dirty, saving, handleSave]);

  const updateMedia = (mutate: (media: SiteMedia) => void) => {
    setContent((previous) => {
      const next = structuredClone(previous);
      mutate(next.media);
      return next;
    });
  };

  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", repeat: "" });
  const handlePasswordChange = async () => {
    if (passwordForm.next !== passwordForm.repeat) {
      showStatus("Новые пароли не совпадают", true);
      return;
    }
    try {
      await changePassword(passwordForm.current, passwordForm.next);
      setPasswordForm({ current: "", next: "", repeat: "" });
      showStatus("Пароль изменён ✓ На других устройствах нужно войти заново");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Не удалось сменить пароль", true);
    }
  };

  const sectionContent = useMemo(() => {
    switch (section) {
      case "SEO": {
        const seo = t.seo ?? { title: "", description: "" };
        const setSeo = (patch: Partial<typeof seo>) =>
          updateTranslation(content, setContent, lang, (b) => {
            b.seo = { ...(b.seo ?? { title: "", description: "" }), ...patch };
          });
        const titleLen = (seo.title || DEFAULT_SEO[lang].title).length;
        const descLen = (seo.description || DEFAULT_SEO[lang].description).length;
        return (
          <div className="grid gap-4">
            <p className="text-sm text-montis-ink/60">
              Как страница выглядит в Google, Яндексе и в превью ссылок (Telegram, WhatsApp). Для каждого языка — свой
              текст. Пустое поле — используется текст по умолчанию (показан серым).
            </p>
            <label className="block">
              <span className="eyebrow-s text-montis-ink/70 mb-1.5 block">Title — заголовок в поиске</span>
              <input
                value={seo.title}
                placeholder={DEFAULT_SEO[lang].title}
                onChange={(e) => setSeo({ title: e.target.value })}
                className="w-full rounded-xl border border-montis-ink/15 px-3 py-2.5 bg-white focus:outline-none focus:border-montis-blue"
              />
              <span className={`text-xs mt-1 block ${titleLen > 65 ? "text-red-600" : "text-montis-ink/50"}`}>
                {titleLen} символов · рекомендуется до 60–65
              </span>
            </label>
            <label className="block">
              <span className="eyebrow-s text-montis-ink/70 mb-1.5 block">Description — описание в поиске</span>
              <textarea
                value={seo.description}
                placeholder={DEFAULT_SEO[lang].description}
                onChange={(e) => setSeo({ description: e.target.value })}
                rows={4}
                className="w-full rounded-xl border border-montis-ink/15 px-3 py-2.5 bg-white focus:outline-none focus:border-montis-blue resize-y"
              />
              <span className={`text-xs mt-1 block ${descLen > 170 ? "text-red-600" : "text-montis-ink/50"}`}>
                {descLen} символов · рекомендуется 120–160
              </span>
            </label>
            <div className="rounded-2xl border border-montis-ink/10 bg-white p-4">
              <div className="text-xs text-montis-ink/50 mb-1">Предпросмотр в поиске</div>
              <div className="text-[#1a0dab] text-lg leading-snug">{seo.title || DEFAULT_SEO[lang].title}</div>
              <div className="text-[#006621] text-sm">montis-beverages.uz{lang === "ru" ? "" : ` › ${lang}`}</div>
              <div className="text-sm text-montis-ink/70">{seo.description || DEFAULT_SEO[lang].description}</div>
            </div>
          </div>
        );
      }
      case "Hero":
        return (
          <div className="grid gap-4">
            <Field label="Eyebrow" value={t.hero.eyebrow} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.hero.eyebrow = v; })} />
            <Field label="Заголовок" value={t.hero.title} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.hero.title = v; })} multiline hint="Перенос строки: \n" />
            <Field label="Подзаголовок" value={t.hero.subtitle} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.hero.subtitle = v; })} multiline />
          </div>
        );
      case "Источник":
        return (
          <div className="grid gap-4">
            <Field label="Eyebrow" value={t.source.eyebrow} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.source.eyebrow = v; })} />
            <Field label="Заголовок" value={t.source.title} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.source.title = v; })} multiline />
            <Field label="Текст" value={t.source.text} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.source.text = v; })} multiline />
            <Field label="Intro line (desktop)" value={t.source.introLine} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.source.introLine = v; })} />
            <Field label="Подпись глубины" value={t.source.depthLabel} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.source.depthLabel = v; })} multiline />
            <Field label="Единица глубины" value={t.source.depthUnit} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.source.depthUnit = v; })} />
          </div>
        );
      case "Состав":
        return (
          <div className="grid gap-4">
            <Field label="Eyebrow" value={t.composition.eyebrow} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.composition.eyebrow = v; })} />
            <Field label="Заголовок" value={t.composition.title} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.composition.title = v; })} multiline />
            <Field label="Текст" value={t.composition.text} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.composition.text = v; })} multiline />
            <Field label="Минерализация" value={t.composition.mineralization} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.composition.mineralization = v; })} />
            <Field label="Описание минерализации" value={t.composition.mineralizationDesc} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.composition.mineralizationDesc = v; })} multiline />
            <Field label="Значение" value={t.composition.mineralizationValue} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.composition.mineralizationValue = v; })} />
            <CompositionListEditor content={content} setContent={setContent} lang={lang} />
            <ImageField
              label="Изображение бутылки"
              value={t.composition.bottleImage}
              onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.composition.bottleImage = v; })}
              onUpload={(f) => handleUpload((url) => updateTranslation(content, setContent, lang, (b) => { b.composition.bottleImage = url; }), f)}
            />
          </div>
        );
      case "Очистка":
        return (
          <div className="grid gap-6">
            <Field label="Eyebrow" value={t.purification.eyebrow} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.purification.eyebrow = v; })} />
            <Field label="Заголовок" value={t.purification.title} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.purification.title = v; })} multiline />
            <Field label="Текст" value={t.purification.text} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.purification.text = v; })} multiline />
            {t.purification.steps.map((step, i) => (
              <div key={i} className="rounded-2xl border border-montis-ink/10 p-4 grid gap-3 bg-white/70">
                <div className="eyebrow-s text-montis-navy">Шаг {i + 1}</div>
                <Field label="Название" value={step.title} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.purification.steps[i].title = v; })} />
                <Field label="Описание" value={step.desc} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.purification.steps[i].desc = v; })} multiline />
              </div>
            ))}
          </div>
        );
      case "Форматы":
        return (
          <div className="grid gap-6">
            <Field label="Eyebrow" value={t.formats.eyebrow} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.formats.eyebrow = v; })} />
            <Field label="Заголовок" value={t.formats.title} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.formats.title = v; })} multiline />
            <Field label="Текст" value={t.formats.text} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.formats.text = v; })} multiline />
            {t.formats.cards.map((card, i) => (
              <div key={i} className="rounded-2xl border border-montis-ink/10 p-4 grid gap-3 bg-white/70">
                <div className="flex items-center justify-between gap-3">
                  <div className="eyebrow-s text-montis-navy">Формат {i + 1}</div>
                  <button
                    type="button"
                    disabled={t.formats.cards.length <= 1}
                    onClick={() => {
                      if (window.confirm(`Удалить формат «${card.volume}» на всех языках?`)) {
                        updateAllTranslations(setContent, (b) => { b.formats.cards.splice(i, 1); });
                      }
                    }}
                    className="text-xs text-red-600 hover:underline disabled:opacity-30"
                  >
                    Удалить
                  </button>
                </div>
                <Field label="Объём" value={card.volume} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.formats.cards[i].volume = v; })} />
                <Field label="Описание" value={card.desc} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.formats.cards[i].desc = v; })} multiline />
                <ImageField label="Негазированная" value={card.image} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.formats.cards[i].image = v; })} onUpload={(f) => handleUpload((url) => updateTranslation(content, setContent, lang, (b) => { b.formats.cards[i].image = url; }), f)} />
                <ImageField label="Газированная" value={card.sparkImage} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.formats.cards[i].sparkImage = v; })} onUpload={(f) => handleUpload((url) => updateTranslation(content, setContent, lang, (b) => { b.formats.cards[i].sparkImage = url; }), f)} />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                updateAllTranslations(setContent, (b) => {
                  const last = b.formats.cards[b.formats.cards.length - 1];
                  b.formats.cards.push(last ? { ...last, volume: `${last.volume} (копия)` } : { volume: "", desc: "", image: "", sparkImage: "", sparkLabel: "" });
                })
              }
              className="justify-self-start rounded-full border border-montis-navy px-4 py-2 eyebrow-s hover:bg-montis-navy hover:text-white transition-colors"
            >
              + Добавить формат
            </button>
            <p className="text-xs text-montis-ink/50 -mt-3">
              Формат добавляется и удаляется сразу на всех языках — после добавления заполните его на RU, UZ и EN. На
              компьютере карточки стоят по 3 в ряд.
            </p>
          </div>
        );
      case "Где купить":
        return (
          <div className="grid gap-4">
            <Field label="Eyebrow" value={t.distributors.eyebrow} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.distributors.eyebrow = v; })} />
            <Field label="Заголовок" value={t.distributors.title} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.distributors.title = v; })} multiline />
            <Field label="Текст" value={t.distributors.text} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.distributors.text = v; })} multiline />
            <Field label="Кнопка" value={t.distributors.offline} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.distributors.offline = v; })} />
          </div>
        );
      case "Каталог":
        return <CatalogEditor content={content} setContent={setContent} lang={lang} upload={handleUpload} />;
      case "Точки продаж":
        return <StoresEditor content={content} setContent={setContent} />;
      case "FAQ":
        return <FaqEditor content={content} setContent={setContent} lang={lang} />;
      case "Документы":
        return <DocumentsEditor content={content} setContent={setContent} lang={lang} upload={handleUpload} />;
      case "CTA":
        return (
          <div className="grid gap-4">
            <Field label="Eyebrow" value={t.cta.eyebrow} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.cta.eyebrow = v; })} />
            <Field label="Заголовок" value={t.cta.title} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.cta.title = v; })} multiline />
            <Field
              label="Кнопка"
              value={t.cta.button}
              onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.cta.button = v; })}
              hint="Ведёт в Telegram, если он указан в «Настройках», иначе — к контактам внизу страницы"
            />
          </div>
        );
      case "Футер":
        return (
          <div className="grid gap-4">
            <Field label="Описание" value={t.footer.desc} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.footer.desc = v; })} multiline />
            <Field label="Кнопка «Где купить»" value={t.buy} onChange={(v) => updateTranslation(content, setContent, lang, (b) => { b.buy = v; })} />
          </div>
        );
      case "Медиа":
        return (
          <div className="grid gap-6">
            <p className="text-sm text-montis-ink/60">
              Общие медиафайлы для всего сайта. Изменения применяются ко всем языкам.
            </p>
            <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-4 bg-white/70">
              <div className="eyebrow-s text-montis-navy">Hero</div>
              <ImageField
                label="Видео фона (компьютер, 1080p)"
                value={content.media.heroVideo}
                onChange={(v) => updateMedia((m) => { m.heroVideo = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.heroVideo = url; }), f)}
              />
              <ImageField
                label="Видео фона (телефон, вертикальное 720×1080, до 4 МБ)"
                value={content.media.heroVideoMobile ?? ""}
                onChange={(v) => updateMedia((m) => { m.heroVideoMobile = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.heroVideoMobile = url; }), f)}
              />
              <p className="text-xs text-montis-ink/50 -mt-2">
                Если меняете видео для компьютера — загрузите и облегчённую версию для телефона (или очистите поле, тогда на
                телефоне будет то же видео). Видео: MP4 (H.264), без звука, до 25 МБ.
              </p>
              <ImageField
                label="Картинка вместо видео на компьютере (от 1024 px, 16:9, от 1920 px в ширину)"
                value={content.media.heroDesktopImage ?? ""}
                onChange={(v) => updateMedia((m) => { m.heroDesktopImage = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.heroDesktopImage = url; }), f)}
                accept="image/*"
              />
              <label className="block">
                <span className="eyebrow-s text-montis-ink/70 mb-1.5 block">Цвет текста поверх картинки</span>
                <select
                  value={content.media.heroDesktopTone ?? "light"}
                  onChange={(e) => updateMedia((m) => { m.heroDesktopTone = e.target.value === "dark" ? "dark" : "light"; })}
                  className="w-full rounded-xl border border-montis-ink/15 px-3 py-2.5 bg-white text-sm"
                >
                  <option value="light">Светлая картинка — тёмно-синий текст</option>
                  <option value="dark">Тёмная картинка — белый текст</option>
                </select>
              </label>
              <p className="text-xs text-montis-ink/50 -mt-2">
                Пока поле с картинкой заполнено, на компьютере показывается она, а видео — только на телефоне и планшете.
                Очистите поле, чтобы вернуть видео на компьютере.
              </p>
              <ImageField
                label="Постер видео"
                value={content.media.heroPoster}
                onChange={(v) => updateMedia((m) => { m.heroPoster = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.heroPoster = url; }), f)}
              />
            </div>
            <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-4 bg-white/70">
              <div className="eyebrow-s text-montis-navy">Бренд</div>
              <ImageField
                label="Логотип"
                value={content.media.logo}
                onChange={(v) => updateMedia((m) => { m.logo = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.logo = url; }), f)}
              />
              <ImageField
                label="Иконка (favicon)"
                value={content.media.logoIcon}
                onChange={(v) => updateMedia((m) => { m.logoIcon = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.logoIcon = url; }), f)}
              />
            </div>
            <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-4 bg-white/70">
              <div className="eyebrow-s text-montis-navy">Источник (второй экран)</div>
              <ImageField
                label="Видео бутылки"
                value={content.media.sourceVideo}
                onChange={(v) => updateMedia((m) => { m.sourceVideo = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.sourceVideo = url; }), f)}
              />
              <ImageField
                label="Постер видео"
                value={content.media.sourcePoster}
                onChange={(v) => updateMedia((m) => { m.sourcePoster = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.sourcePoster = url; }), f)}
              />
              <ImageField
                label="Изображение (мобильная версия)"
                value={content.media.sourceMobileImage}
                onChange={(v) => updateMedia((m) => { m.sourceMobileImage = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.sourceMobileImage = url; }), f)}
              />
            </div>
            <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-4 bg-white/70">
              <div className="eyebrow-s text-montis-navy">Очистка</div>
              {content.media.purificationSteps.map((src, i) => (
                <ImageField
                  key={i}
                  label={`Шаг ${i + 1}`}
                  value={src}
                  onChange={(v) => updateMedia((m) => { m.purificationSteps[i] = v; })}
                  onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.purificationSteps[i] = url; }), f)}
                />
              ))}
            </div>
            <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-4 bg-white/70">
              <div className="eyebrow-s text-montis-navy">CTA</div>
              <ImageField
                label="Фоновое изображение"
                value={content.media.ctaBackground}
                onChange={(v) => updateMedia((m) => { m.ctaBackground = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.ctaBackground = url; }), f)}
              />
            </div>
            <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-4 bg-white/70">
              <div className="eyebrow-s text-montis-navy">Фото-блок на главной (после форматов)</div>
              <ImageField
                label="Большое фото (пусто — блок скрыт)"
                value={content.media.lifestyleMain}
                accept="image/*"
                onChange={(v) => updateMedia((m) => { m.lifestyleMain = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.lifestyleMain = url; }), f)}
              />
              <ImageField
                label="Фото сбоку (пусто — большое фото на всю ширину)"
                value={content.media.lifestyleSide}
                accept="image/*"
                onChange={(v) => updateMedia((m) => { m.lifestyleSide = v; })}
                onUpload={(f) => handleUpload((url) => updateMedia((m) => { m.lifestyleSide = url; }), f)}
              />
            </div>
          </div>
        );
      case "Настройки": {
        const phones = content.settings.phones.length ? content.settings.phones : [""];
        return (
          <div className="grid gap-6">
            <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-3 bg-white/70">
              <div className="eyebrow-s text-montis-navy">Телефоны</div>
              {phones.map((phone, i) => (
                <div key={i} className="flex items-end gap-2">
                  <div className="flex-1">
                    <Field
                      label={`Телефон ${i + 1}`}
                      value={phone}
                      onChange={(v) => updateSettings(setContent, (st) => { st.phones = phones.map((p, j) => (j === i ? v : p)); })}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => updateSettings(setContent, (st) => { st.phones = phones.filter((_, j) => j !== i); })}
                    className="mb-2 text-xs text-red-600 hover:underline"
                  >
                    Удалить
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => updateSettings(setContent, (st) => { st.phones = [...phones, ""]; })}
                className="justify-self-start rounded-full border border-montis-navy px-4 py-2 eyebrow-s hover:bg-montis-navy hover:text-white transition-colors"
              >
                + Добавить телефон
              </button>
            </div>
            <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-4 bg-white/70">
              <div className="eyebrow-s text-montis-navy">Адрес и карта</div>
              <Field label="Адрес" value={content.settings.address} onChange={(v) => updateSettings(setContent, (st) => { st.address = v; })} />
              <Field label="Карта — ссылка для встраивания" value={content.settings.mapEmbedUrl} onChange={(v) => updateSettings(setContent, (st) => { st.mapEmbedUrl = v; })} multiline />
              <Field label="Карта — ссылка «Открыть карту»" value={content.settings.mapExternalUrl} onChange={(v) => updateSettings(setContent, (st) => { st.mapExternalUrl = v; })} multiline />
            </div>
            <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-4 bg-white/70">
              <div className="eyebrow-s text-montis-navy">Соцсети</div>
              <Field label="Instagram" value={content.settings.instagramUrl ?? ""} onChange={(v) => updateSettings(setContent, (st) => { st.instagramUrl = v; })} hint="Полная ссылка https://… Пустое поле — иконка скрыта" />
              <Field label="Telegram" value={content.settings.telegramUrl ?? ""} onChange={(v) => updateSettings(setContent, (st) => { st.telegramUrl = v; })} hint="Например https://t.me/montis_uz. Сюда же ведёт кнопка «Сотрудничать с нами»" />
            </div>
            <div className="rounded-2xl border border-montis-ink/10 p-4 grid gap-4 bg-white/70">
              <div className="eyebrow-s text-montis-navy">Аналитика</div>
              <Field label="Яндекс.Метрика — номер счётчика" value={content.settings.yandexMetrikaId ?? ""} onChange={(v) => updateSettings(setContent, (st) => { st.yandexMetrikaId = v.trim(); })} hint="Только цифры, например 98765432. Пусто — Метрика не подключается" />
              <Field label="Google Analytics 4 — ID потока" value={content.settings.ga4Id ?? ""} onChange={(v) => updateSettings(setContent, (st) => { st.ga4Id = v.trim(); })} hint="Вида G-XXXXXXXXXX. Пусто — GA4 не подключается" />
              <div className="eyebrow-s text-montis-navy mt-2">Поисковики — подтверждение сайта</div>
              <Field label="Google Search Console" value={content.settings.googleVerification ?? ""} onChange={(v) => updateSettings(setContent, (st) => { st.googleVerification = v.trim(); })} hint="Способ «HTML-тег»: вставьте мета-тег целиком или только значение content" />
              <Field label="Яндекс Вебмастер" value={content.settings.yandexVerification ?? ""} onChange={(v) => updateSettings(setContent, (st) => { st.yandexVerification = v.trim(); })} hint="Способ «Мета-тег»: вставьте тег целиком или только значение content" />
              <Field label="Bing Webmaster Tools" value={content.settings.bingVerification ?? ""} onChange={(v) => updateSettings(setContent, (st) => { st.bingVerification = v.trim(); })} hint="Мета-тег msvalidate.01. Bing также питает поиск ChatGPT и Copilot" />
              <p className="text-xs text-montis-ink/50">
                Цели отправляются автоматически: phone_click, map_open, instagram, telegram, uzum_click, delivery_click,
                cta_partner, header_where_to_buy. В Метрике создайте их как «JavaScript-событие» с этими идентификаторами.
              </p>
            </div>
          </div>
        );
      }
      case "Логотипы партнёров":
        return (
          <div className="grid gap-4">
            <p className="text-sm text-montis-ink/60">
              Названия в бегущих колонках блока «Где купить». Одно название — одна строка. Общие для всех языков.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((column) => (
                <label key={column} className="block">
                  <span className="eyebrow-s text-montis-ink/70 mb-1.5 block">Колонка {column + 1}</span>
                  <textarea
                    rows={7}
                    value={(content.settings.distributorMarquee[column] ?? []).join("\n")}
                    onChange={(e) =>
                      updateSettings(setContent, (st) => {
                        const columns = [0, 1, 2, 3].map((c) => st.distributorMarquee[c] ?? []);
                        columns[column] = e.target.value.split("\n").map((name) => name.trimStart());
                        st.distributorMarquee = columns;
                      })
                    }
                    onBlur={() =>
                      updateSettings(setContent, (st) => {
                        st.distributorMarquee = st.distributorMarquee.map((col) => col.map((n) => n.trim()).filter(Boolean));
                      })
                    }
                    className="w-full rounded-xl border border-montis-ink/15 px-3 py-2.5 bg-white focus:outline-none focus:border-montis-blue resize-y"
                  />
                </label>
              ))}
            </div>
          </div>
        );
      case "Доступ":
        return (
          <div className="grid gap-4 max-w-md">
            <p className="text-sm text-montis-ink/60">
              Смена пароля входа в админку. Минимум 10 символов. После смены на других устройствах нужно войти заново.
            </p>
            {(["current", "next", "repeat"] as const).map((key) => (
              <label key={key} className="block">
                <span className="eyebrow-s text-montis-ink/70 mb-1.5 block">
                  {key === "current" ? "Текущий пароль" : key === "next" ? "Новый пароль" : "Новый пароль ещё раз"}
                </span>
                <input
                  type="password"
                  autoComplete={key === "current" ? "current-password" : "new-password"}
                  value={passwordForm[key]}
                  onChange={(e) => setPasswordForm((form) => ({ ...form, [key]: e.target.value }))}
                  className="w-full rounded-xl border border-montis-ink/15 px-3 py-2.5 bg-white focus:outline-none focus:border-montis-blue"
                />
              </label>
            ))}
            <button
              type="button"
              onClick={() => void handlePasswordChange()}
              disabled={!passwordForm.current || passwordForm.next.length < 10}
              className="justify-self-start rounded-full bg-montis-navy text-white px-5 py-2 eyebrow-s disabled:opacity-50"
            >
              Сменить пароль
            </button>
          </div>
        );
      default:
        return null;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, lang, section, t, passwordForm]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-montis-ink/10 bg-montis-cream/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="eyebrow-s text-montis-ink/60">MONTIS CMS</div>
            <h1 className="font-sans not-italic text-2xl text-montis-navy">Редактор контента</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a href="/" target="_blank" rel="noreferrer" className="rounded-full border border-montis-ink/15 px-4 py-2 eyebrow-s hover:border-montis-navy">
              Сайт ↗
            </a>
            <button type="button" onClick={() => {
                if (!dirty || window.confirm("Есть несохранённые изменения. Загрузить версию с сервера и потерять их?")) void onReload();
              }} className="rounded-full border border-montis-ink/15 px-4 py-2 eyebrow-s">
              Обновить
            </button>
            <button
              type="button"
              onClick={() => void logout().then(() => window.location.reload())}
              className="rounded-full border border-montis-ink/15 px-4 py-2 eyebrow-s"
            >
              Выйти
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              title="Ctrl/Cmd + S"
              className="rounded-full bg-montis-navy text-white px-5 py-2 eyebrow-s disabled:opacity-60"
            >
              {saving ? "Сохранение..." : dirty ? "Сохранить •" : "Сохранить"}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid lg:grid-cols-[220px_1fr] gap-6">
        <aside className="space-y-4">
          <div className="flex gap-2">
            {LANGS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLang(item.id)}
                className={`rounded-full px-3 py-1.5 eyebrow-s border ${lang === item.id ? "bg-montis-navy text-white border-montis-navy" : "border-montis-ink/15"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <nav className="flex lg:flex-col flex-wrap gap-2">
            {SECTIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setSection(item)}
                className={`rounded-xl px-3 py-2 text-left text-sm border ${section === item ? "bg-white border-montis-blue text-montis-navy" : "border-transparent hover:bg-white/70"}`}
              >
                {item}
              </button>
            ))}
          </nav>
        </aside>

        <main className="rounded-3xl border border-montis-ink/10 bg-white/80 p-5 sm:p-6">
          <h2 className="font-sans not-italic text-3xl text-montis-navy mb-5">{section}</h2>
          {sectionContent}
        </main>
      </div>

      {status && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 max-w-[90vw] rounded-2xl px-4 py-2 text-sm shadow-lg flex items-center gap-3 ${
            status.error ? "bg-red-600 text-white" : "bg-montis-navy text-white"
          }`}
        >
          <span>{status.text}</span>
          {status.error && (
            <button type="button" onClick={() => setStatus(null)} className="opacity-80 hover:opacity-100" aria-label="Закрыть">
              ✕
            </button>
          )}
        </div>
      )}
    </div>
  );
};
