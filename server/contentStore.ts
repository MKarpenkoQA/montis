import fs from "node:fs/promises";
import path from "node:path";
import type { SiteContent } from "../src/content/types.js";
import { defaultSiteContent } from "../src/content/defaults.js";
import { parseSiteContent } from "./contentValidation.js";

const ROOT = process.cwd();
export const CONTENT_PATH = path.join(ROOT, "content/site.json");
export const BACKUP_DIR = path.join(ROOT, "content/backups");
export const UPLOADS_DIR = path.join(ROOT, "public/media/uploads");
const MAX_BACKUPS = 30;

let cache: { mtimeMs: number; content: SiteContent } | null = null;

const listBackups = async (): Promise<string[]> => {
  try {
    const files = await fs.readdir(BACKUP_DIR);
    return files.filter((name) => name.endsWith(".json")).sort();
  } catch {
    return [];
  }
};

const readJsonFile = async (filePath: string): Promise<SiteContent> =>
  parseSiteContent(JSON.parse(await fs.readFile(filePath, "utf8")));

/**
 * Читает контент. Если site.json отсутствует или повреждён — берёт последнюю
 * резервную копию, а если и её нет — контент, вшитый в сборку.
 * Результат кэшируется в памяти до изменения файла (mtime).
 */
export const readSiteContent = async (): Promise<SiteContent> => {
  try {
    const stat = await fs.stat(CONTENT_PATH);
    if (cache && cache.mtimeMs === stat.mtimeMs) return cache.content;
    const content = await readJsonFile(CONTENT_PATH);
    cache = { mtimeMs: stat.mtimeMs, content };
    return content;
  } catch (error) {
    console.error("[content] site.json не читается, используем резервную копию:", (error as Error).message);
  }

  const backups = await listBackups();
  for (const name of backups.reverse()) {
    try {
      return await readJsonFile(path.join(BACKUP_DIR, name));
    } catch {
      // пробуем следующую
    }
  }

  return parseSiteContent(defaultSiteContent);
};

const backupCurrent = async (): Promise<void> => {
  try {
    await fs.access(CONTENT_PATH);
  } catch {
    return;
  }
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  await fs.copyFile(CONTENT_PATH, path.join(BACKUP_DIR, `site-${stamp}.json`));

  const backups = await listBackups();
  for (const name of backups.slice(0, Math.max(0, backups.length - MAX_BACKUPS))) {
    await fs.rm(path.join(BACKUP_DIR, name), { force: true });
  }
};

/** Атомарная запись: сначала во временный файл, затем rename — файл никогда не остаётся «наполовину». */
export const writeSiteContent = async (content: unknown): Promise<SiteContent> => {
  const validated = parseSiteContent(content);
  await fs.mkdir(path.dirname(CONTENT_PATH), { recursive: true });
  await backupCurrent();

  const payload: SiteContent = {
    ...validated,
    meta: { ...validated.meta, updatedAt: new Date().toISOString() },
  };

  const tmpPath = `${CONTENT_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  await fs.rename(tmpPath, CONTENT_PATH);
  cache = null;
  return payload;
};

export const ensureUploadsDir = async () => {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
};

/* ---------- Миграции контента ----------
 * Рабочий content/site.json живёт на сервере и деплоем не перезаписывается.
 * Поэтому исправления текстов, которые нужно донести до живого сайта, оформляются
 * миграциями: каждая применяется один раз (id сохраняется в meta.migrations) и меняет
 * поле, только если в нём всё ещё старое значение — правки из админки не затираются.
 */

type Migration = { id: string; apply: (content: SiteContent) => void };

const replaceIf = <T extends Record<string, unknown>>(target: T | undefined, key: keyof T, from: unknown[], to: unknown) => {
  if (target && from.includes(target[key])) (target as Record<string, unknown>)[key as string] = to;
};

const MIGRATIONS: Migration[] = [
  {
    id: "2026-12-cta-footer-instagram",
    apply: (content) => {
      const { uz, en } = content.translations;
      replaceIf(uz?.cta, "button", ["Yetkazib berishga buyurtma"], "Hamkorlik qilish");
      replaceIf(en?.cta, "button", ["Order delivery"], "Partner with us");
      replaceIf(uz?.footer, "brand", ["Brend haqida"], "Qayerdan sotib olish");
      replaceIf(en?.footer, "brand", ["About brand"], "Where to buy");
      replaceIf(content.settings, "instagramUrl", ["", undefined], "https://www.instagram.com/montis_uz/");
    },
  },
];

export const applyContentMigrations = async (): Promise<void> => {
  let content: SiteContent;
  try {
    content = await readJsonFile(CONTENT_PATH);
  } catch {
    return; // файла нет или он повреждён — мигрировать нечего
  }
  const done = new Set(content.meta.migrations ?? []);
  const pending = MIGRATIONS.filter((migration) => !done.has(migration.id));
  if (!pending.length) return;

  for (const migration of pending) {
    migration.apply(content);
    done.add(migration.id);
  }
  content.meta = { ...content.meta, migrations: [...done] };
  await writeSiteContent(content);
  console.log(`[content] применены миграции: ${pending.map((m) => m.id).join(", ")}`);
};
