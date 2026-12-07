import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * IndexNow — мгновенное уведомление поисковиков о новых и изменённых страницах.
 * Протокол поддерживают Яндекс, Bing (а через него — поиск ChatGPT и Copilot), Seznam, Naver.
 * Google его не использует — ему достаточно sitemap в Search Console.
 *
 * Ключ создаётся один раз и хранится только на сервере (content/indexnow-key.txt),
 * поисковик проверяет его по адресу /<ключ>.txt. После каждой новой сборки (файл REVISION)
 * сервер один раз отправляет список страниц из sitemap.
 */

const CONTENT_DIR = path.join(process.cwd(), "content");
const KEY_FILE = path.join(CONTENT_DIR, "indexnow-key.txt");
const SENT_FILE = path.join(CONTENT_DIR, "indexnow-sent.txt");
const REVISION_FILE = path.join(process.cwd(), "REVISION");
const ENDPOINT = "https://api.indexnow.org/indexnow";

let cachedKey: string | null = null;

export const getIndexNowKey = async (): Promise<string> => {
  if (cachedKey) return cachedKey;
  try {
    const stored = (await fs.readFile(KEY_FILE, "utf8")).trim();
    if (/^[a-f0-9]{32}$/.test(stored)) return (cachedKey = stored);
  } catch {
    /* ключа ещё нет */
  }
  const key = crypto.randomBytes(16).toString("hex");
  await fs.mkdir(CONTENT_DIR, { recursive: true });
  await fs.writeFile(KEY_FILE, `${key}\n`, { encoding: "utf8", mode: 0o644 });
  return (cachedKey = key);
};

/** Извлекает адреса страниц из готового sitemap.xml. */
export const urlsFromSitemap = (sitemapXml: string): string[] =>
  [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

/**
 * Отправляет страницы в IndexNow, если для текущей сборки ещё не отправляли.
 * Только в production и только для настоящего домена (не localhost).
 */
export const notifyIndexNowOnNewRevision = async (siteUrl: string, getSitemap: () => Promise<string>): Promise<void> => {
  if (process.env.NODE_ENV !== "production" || process.env.INDEXNOW_DISABLED === "1") return;
  if (!/^https:\/\/(?!localhost|127\.)/i.test(siteUrl)) return;

  let revision = "";
  try {
    revision = (await fs.readFile(REVISION_FILE, "utf8")).trim();
  } catch {
    return; // ручная выкладка без REVISION — не шлём
  }
  const sent = await fs.readFile(SENT_FILE, "utf8").catch(() => "");
  if (sent.trim() === revision) return;
  // Сначала помечаем: Passenger запускает несколько процессов, слать нужно один раз.
  await fs.writeFile(SENT_FILE, `${revision}\n`, "utf8");

  const key = await getIndexNowKey();
  const host = new URL(siteUrl).host;
  const urlList = urlsFromSitemap(await getSitemap()).filter((url) => new URL(url).host === host);
  if (!urlList.length) return;

  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key, keyLocation: `${siteUrl}/${key}.txt`, urlList }),
      signal: AbortSignal.timeout(15000),
    });
    console.log(`[indexnow] ${urlList.length} страниц отправлено, ответ ${response.status}`);
  } catch (error) {
    console.error("[indexnow] не удалось отправить:", (error as Error).message);
  }
};
