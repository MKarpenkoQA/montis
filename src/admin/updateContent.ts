import type { Dispatch, SetStateAction } from "react";
import type { Language, SiteContent } from "../content/types";

/**
 * Изменение перевода через функциональное обновление состояния: так правки не
 * теряются, если колбэк сработал позже (например, после загрузки файла).
 * Параметр content оставлен для совместимости вызовов.
 */
export const updateTranslation = (
  _content: SiteContent,
  setContent: Dispatch<SetStateAction<SiteContent>>,
  language: Language,
  mutate: (bundle: SiteContent["translations"][Language]) => void,
): void => {
  setContent((previous) => {
    const next = structuredClone(previous);
    mutate(next.translations[language]);
    return next;
  });
};

/** Изменение, которое касается всех языков сразу (например, добавление формата). */
export const updateAllTranslations = (
  setContent: Dispatch<SetStateAction<SiteContent>>,
  mutate: (bundle: SiteContent["translations"][Language], language: Language) => void,
): void => {
  setContent((previous) => {
    const next = structuredClone(previous);
    for (const language of Object.keys(next.translations) as Language[]) mutate(next.translations[language], language);
    return next;
  });
};

export const updateSettings = (
  setContent: Dispatch<SetStateAction<SiteContent>>,
  mutate: (settings: SiteContent["settings"]) => void,
): void => {
  setContent((previous) => {
    const next = structuredClone(previous);
    mutate(next.settings);
    return next;
  });
};
