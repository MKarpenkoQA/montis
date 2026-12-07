import { useEffect, useState } from "react";
import type { SiteContent } from "../content/types";
import { defaultSiteMedia } from "../content/defaults";
import { getEmbeddedContent, getInitialContent } from "../lib/bootstrap";
import { loadSiteContent } from "../lib/loadSiteContent";

export const useSiteContent = () => {
  const [content, setContent] = useState<SiteContent>(getInitialContent);

  useEffect(() => {
    // Сервер уже встроил актуальный контент в HTML — второй запрос не нужен.
    if (getEmbeddedContent()) return;

    // Статический хостинг (без Node.js): пробуем API, иначе остаётся контент из сборки.
    let cancelled = false;
    void loadSiteContent().then((data) => {
      if (!cancelled) setContent({ ...data, media: { ...defaultSiteMedia, ...data.media } });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { content };
};
