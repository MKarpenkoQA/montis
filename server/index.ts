import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import fs from "node:fs";
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { assertSecureAdminPassword } from "./auth.js";
import { createApiRouter } from "./routes.js";
import { applyContentMigrations, ensureUploadsDir, readSiteContent } from "./contentStore.js";
import { LANGUAGE_PATHS, renderLlms, renderPage, renderRobots, renderSitemap } from "./seo.js";
import { getIndexNowKey, notifyIndexNowOnNewRevision } from "./indexNow.js";
import { parseRoute, routePath } from "../src/lib/routes.js";
import { privacyLanguageFromPath, renderPrivacyPage } from "./privacy.js";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const PORT = Number(process.env.PORT ?? 3000);

const YEAR = 60 * 60 * 24 * 365;
const WEEK = 60 * 60 * 24 * 7;

const assertProductionBuild = (): void => {
  const indexHtml = path.join(DIST, "index.html");
  const assetsDir = path.join(DIST, "assets");
  if (!fs.existsSync(indexHtml) || !fs.existsSync(assetsDir)) {
    throw new Error(
      "dist/ is missing or incomplete. On your computer run: npm run build\n" +
        "Then upload dist/ (including dist/assets/) to the server.",
    );
  }
};

/** Адрес сайта для canonical/og:url/sitemap. Лучше задать SITE_URL в окружении. */
const getSiteUrl = (req: express.Request): string => {
  const fromEnv = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  const proto = (req.headers["x-forwarded-proto"] as string | undefined)?.split(",")[0]?.trim() || req.protocol;
  return `${proto}://${(req.get("host") ?? "").replace(/^www\./i, "")}`;
};

const startServer = async (): Promise<void> => {
  process.env.NODE_ENV ??= "production";
  const isProd = process.env.NODE_ENV === "production";

  assertSecureAdminPassword();
  if (isProd) assertProductionBuild();

  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  // Один адрес сайта для поисковиков: www.montis-beverages.uz → montis-beverages.uz (301).
  app.use((req, res, next) => {
    const host = req.get("host") ?? "";
    if (/^www\./i.test(host) && (req.method === "GET" || req.method === "HEAD")) {
      res.redirect(301, `https://${host.replace(/^www\./i, "")}${req.originalUrl}`);
      return;
    }
    next();
  });

  app.use(cookieParser());
  app.use(express.json({ limit: "4mb" }));

  app.use((_req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "strict-origin-when-cross-origin");
    res.set("X-Frame-Options", "SAMEORIGIN");
    next();
  });

  await ensureUploadsDir();
  await applyContentMigrations().catch((error) => console.error("[content] миграции не применены:", error));

  // Загрузки из админки имеют уникальные имена (с меткой времени) — кэшируем надолго.
  app.use(
    "/media/uploads",
    express.static(path.join(ROOT, "public/media/uploads"), {
      maxAge: YEAR * 1000,
      immutable: true,
      index: false,
    }),
  );
  // Остальные медиа могут заменяться под тем же именем — неделя + фоновое обновление.
  app.use(
    "/media",
    express.static(path.join(ROOT, "public/media"), {
      index: false,
      setHeaders: (res) => {
        res.set("Cache-Control", `public, max-age=${WEEK}, stale-while-revalidate=${WEEK}`);
      },
    }),
  );
  app.use("/api", createApiRouter());

  app.get("/robots.txt", (req, res) => {
    res.type("text/plain").set("Cache-Control", "public, max-age=3600").send(renderRobots(getSiteUrl(req)));
  });

  app.get("/llms.txt", async (req, res, next) => {
    try {
      const content = await readSiteContent();
      res.type("text/plain; charset=utf-8").set("Cache-Control", "public, max-age=3600").send(renderLlms(content, getSiteUrl(req)));
    } catch (error) {
      next(error);
    }
  });

  // Ключ IndexNow: поисковик проверяет, что уведомления шлёт владелец сайта.
  app.get(/^\/([a-f0-9]{32})\.txt$/, async (req, res, next) => {
    try {
      const key = await getIndexNowKey();
      if (req.params[0] !== key) return next();
      res.type("text/plain").set("Cache-Control", "public, max-age=86400").send(key);
    } catch (error) {
      next(error);
    }
  });

  app.get("/sitemap.xml", async (req, res, next) => {
    try {
      const content = await readSiteContent();
      res
        .type("application/xml")
        .set("Cache-Control", "public, max-age=3600")
        .send(renderSitemap(content, getSiteUrl(req)));
    } catch (error) {
      next(error);
    }
  });

  const server = http.createServer(app);

  let loadTemplate: (url: string, page: "index" | "admin") => Promise<string>;

  if (isProd) {
    const templates = new Map<string, string>();
    loadTemplate = async (_url, page) => {
      const file = path.join(DIST, `${page}.html`);
      const cached = templates.get(file);
      if (cached) return cached;
      const html = await readFile(file, "utf8");
      templates.set(file, html);
      return html;
    };

    app.get("/index.html", (_req, res) => res.redirect(301, "/"));
    app.use(
      express.static(DIST, {
        index: false, // главную рендерим сами (SEO), а не отдаём dist/index.html как есть
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.set("Cache-Control", `public, max-age=${YEAR}, immutable`);
          } else if (filePath.endsWith("sw.js") || filePath.endsWith(".html")) {
            res.set("Cache-Control", "no-cache");
          }
        },
      }),
    );
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      root: ROOT,
      appType: "custom",
      server: { middlewareMode: true, hmr: { server } },
    });
    app.use(vite.middlewares);
    loadTemplate = async (url, page) =>
      vite.transformIndexHtml(url, await readFile(path.join(ROOT, `${page}.html`), "utf8"));
  }

  app.get(["/admin", "/admin/", "/admin.html"], async (req, res, next) => {
    try {
      const html = await loadTemplate(req.originalUrl, "admin");
      res
        .status(200)
        .set({
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
        })
        .send(html);
    } catch (error) {
      next(error);
    }
  });

  app.get(["/privacy", "/privacy/", "/uz/privacy", "/uz/privacy/", "/en/privacy", "/en/privacy/"], async (req, res, next) => {
    const lang = privacyLanguageFromPath(req.path) ?? "ru";
    if (!req.path.endsWith("/")) {
      res.redirect(301, `${req.path}/`);
      return;
    }
    try {
      const content = await readSiteContent();
      res
        .status(200)
        .set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "Content-Language": lang })
        .send(renderPrivacyPage(content, lang, getSiteUrl(req)));
    } catch (error) {
      next(error);
    }
  });

  app.get("*", async (req, res, next) => {
    if (req.path.startsWith("/api/") || req.path.startsWith("/media/")) {
      next();
      return;
    }
    if (req.path.startsWith("/assets/")) {
      res.status(404).type("text/plain").send("Asset not found — upload dist/assets/ from npm run build");
      return;
    }

    // Один адрес на язык (иначе дубли в поиске): /uz → /uz/, /ru → /
    const query = req.url.slice(req.path.length);
    if (req.path === "/uz" || req.path === "/en") {
      res.redirect(301, `${req.path}/${query}`);
      return;
    }
    if (req.path === "/ru" || req.path === "/ru/" || req.path === "/index.html") {
      res.redirect(301, `/${query}`);
      return;
    }

    const parsed = parseRoute(req.path);
    // Один канонический адрес у страницы: /products → /products/, /ru/faq/ → /faq/
    if (parsed && routePath(parsed) !== req.path) {
      res.redirect(301, `${routePath(parsed)}${query}`);
      return;
    }

    try {
      const [template, content] = await Promise.all([loadTemplate(req.originalUrl, "index"), readSiteContent()]);
      let status = parsed ? 200 : 404;
      let noindex = !parsed;
      if (parsed?.page === "product") {
        const line = content.catalog.find((candidate) => candidate.slug === parsed.slug);
        const preview = "preview" in req.query;
        if (!line || (!line.published && !preview)) status = 404;
        if (!line || !line.published) noindex = true;
      }
      const route = parsed ?? { lang: "ru" as const, page: "home" as const };
      const html = renderPage({ template, content, route, siteUrl: getSiteUrl(req), noindex });
      res
        .status(status)
        .set({
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache",
          "Content-Language": route.lang,
        })
        .send(html);
    } catch (error) {
      next(error);
    }
  });

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error("[server]", err);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`MONTIS running at http://localhost:${PORT}`);
    console.log(`Languages: ${Object.values(LANGUAGE_PATHS).join(", ")} · Admin: /admin`);
    // После новой сборки сообщаем Яндексу и Bing о страницах (IndexNow), один раз на сборку.
    const publicUrl = process.env.SITE_URL?.trim().replace(/\/+$/, "") || "https://montis-beverages.uz";
    setTimeout(() => {
      notifyIndexNowOnNewRevision(publicUrl, async () => renderSitemap(await readSiteContent(), publicUrl)).catch((error) =>
        console.error("[indexnow]", error),
      );
    }, 5000);
  });

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      console.error(`Port ${PORT} is already in use. Stop the other process and run npm run dev again.`);
    } else {
      console.error(err);
    }
    process.exit(1);
  });
};

startServer().catch((error) => {
  console.error("[server] FATAL:", error);
  process.exit(1);
});
