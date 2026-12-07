import { Router } from "express";
import multer from "multer";
import path from "node:path";
import {
  clearFailedLogins,
  clearSessionCookie,
  createSession,
  isValidSession,
  MIN_PASSWORD_LENGTH,
  setAdminPassword,
  loginRetryAfter,
  registerFailedLogin,
  requireAuth,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  verifyPassword,
} from "./auth.js";
import { ensureUploadsDir, readSiteContent, UPLOADS_DIR, writeSiteContent } from "./contentStore.js";

/**
 * SVG намеренно не разрешён: SVG может содержать <script>, а файл отдаётся
 * с того же домена, что и админка (риск XSS и кражи сессии).
 */
const ALLOWED_UPLOADS: Record<string, RegExp> = {
  ".png": /^image\/png$/,
  ".jpg": /^image\/jpe?g$/,
  ".jpeg": /^image\/jpe?g$/,
  ".webp": /^image\/webp$/,
  ".avif": /^image\/avif$/,
  ".gif": /^image\/gif$/,
  ".mp4": /^video\/mp4$/,
  ".webm": /^video\/webm$/,
  ".pdf": /^application\/pdf$/,
};

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const base = path
        .basename(file.originalname, ext)
        .replace(/[^a-zA-Z0-9-_]+/g, "-")
        .slice(0, 48);
      cb(null, `${base || "file"}-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = ALLOWED_UPLOADS[ext];
    cb(null, Boolean(mime && mime.test(file.mimetype)));
  },
});

export const createApiRouter = () => {
  const router = Router();

  // API никогда не должно кэшироваться: на хостинге стоит nginx (Engintron) с
  // микрокэшем, который отдавал один и тот же ответ /api/auth/me и /api/content
  // разным посетителям — админка «выкидывала» после входа и показывала старый контент.
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");
    res.set("X-Accel-Expires", "0");
    next();
  });

  router.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  router.get("/content", async (_req, res, next) => {
    try {
      res.json(await readSiteContent());
    } catch (error) {
      next(error);
    }
  });

  router.get("/auth/me", (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    res.json({ authenticated: isValidSession(token) });
  });

  router.post("/auth/login", (req, res) => {
    const retryAfter = loginRetryAfter(req);
    if (retryAfter > 0) {
      res.set("Retry-After", String(retryAfter));
      res.status(429).json({ error: `Слишком много попыток. Попробуйте через ${Math.ceil(retryAfter / 60)} мин.` });
      return;
    }

    const password = String(req.body?.password ?? "");
    if (!verifyPassword(password)) {
      registerFailedLogin(req);
      res.status(401).json({ error: "Неверный пароль" });
      return;
    }

    clearFailedLogins(req);
    setSessionCookie(req, res, createSession());
    res.json({ ok: true });
  });

  router.post("/auth/logout", (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.post("/auth/password", requireAuth, (req, res) => {
    const current = String(req.body?.current ?? "");
    const next = String(req.body?.next ?? "");
    if (!verifyPassword(current)) {
      registerFailedLogin(req);
      res.status(400).json({ error: "Текущий пароль указан неверно" });
      return;
    }
    if (next.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Новый пароль — минимум ${MIN_PASSWORD_LENGTH} символов` });
      return;
    }
    try {
      setAdminPassword(next);
    } catch (error) {
      console.error("[auth/password]", error);
      res.status(500).json({ error: "Не удалось сохранить пароль на сервере" });
      return;
    }
    // Секрет сессий зависит от пароля: старые сессии больше не действуют, выдаём новую.
    setSessionCookie(req, res, createSession());
    res.json({ ok: true });
  });

  router.put("/content", requireAuth, async (req, res) => {
    try {
      const saved = await writeSiteContent(req.body);
      res.json(saved);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Некорректные данные контента";
      console.error("[content:save]", message);
      res.status(400).json({ error: message });
    }
  });

  router.post(
    "/upload",
    requireAuth,
    async (_req, _res, next) => {
      await ensureUploadsDir();
      next();
    },
    (req, res, next) => {
      upload.single("file")(req, res, (error) => {
        if (error instanceof multer.MulterError) {
          res.status(400).json({
            error: error.code === "LIMIT_FILE_SIZE" ? "Файл слишком большой (макс. 25 МБ)" : "Некорректная загрузка",
          });
          return;
        }
        if (error) {
          console.error("[upload]", error);
          res.status(500).json({ error: "Не удалось сохранить файл на сервере" });
          return;
        }
        next();
      });
    },
    (req, res) => {
      if (!req.file) {
        res.status(400).json({ error: "Файл не выбран или формат не поддерживается (PNG, JPG, WebP, AVIF, GIF, MP4, WebM, PDF)" });
        return;
      }
      res.json({ url: `/media/uploads/${req.file.filename}` });
    },
  );

  return router;
};
