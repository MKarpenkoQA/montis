import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Request, Response, NextFunction } from "express";

/**
 * Сессии админки — подписанные (HMAC) cookie без хранения на сервере.
 *
 * Раньше сессии лежали в памяти процесса (Map). На хостинге с Phusion Passenger
 * это ломало админку: Passenger запускает несколько процессов и перезапускает их
 * при простое, поэтому после входа запросы попадали в «чужой» процесс и получали
 * 401 «Требуется авторизация». Подписанный токен валиден в любом процессе и
 * переживает перезапуск. Смена ADMIN_PASSWORD или SESSION_SECRET разлогинивает всех.
 */

const SESSION_COOKIE = "montis_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
const DEFAULT_ADMIN_PASSWORD = "montis-admin";

export const getAdminPassword = (): string => process.env.ADMIN_PASSWORD ?? DEFAULT_ADMIN_PASSWORD;

/* ---------- Пароль, изменённый из админки ----------
 * Хранится как scrypt-хэш в content/admin-auth.json и имеет приоритет над ADMIN_PASSWORD.
 * Забыли пароль — удалите этот файл на сервере, снова заработает ADMIN_PASSWORD из окружения.
 * Файл перечитывается при изменении (mtime), поэтому смена пароля сразу действует во всех
 * процессах Passenger.
 */
export const AUTH_FILE = path.join(process.cwd(), "content/admin-auth.json");
type StoredPassword = { salt: string; hash: string; updatedAt: string };
let storedCache: { mtimeMs: number; value: StoredPassword | null } | null = null;

const readStoredPassword = (): StoredPassword | null => {
  let mtimeMs: number;
  try {
    mtimeMs = fs.statSync(AUTH_FILE).mtimeMs;
  } catch {
    storedCache = null;
    return null;
  }
  if (storedCache?.mtimeMs === mtimeMs) return storedCache.value;
  try {
    const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, "utf8")) as StoredPassword;
    const value = parsed.salt && parsed.hash ? parsed : null;
    storedCache = { mtimeMs, value };
    return value;
  } catch {
    storedCache = { mtimeMs, value: null };
    return null;
  }
};

const scrypt = (password: string, salt: string): string =>
  crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");

export const MIN_PASSWORD_LENGTH = 10;

export const setAdminPassword = (password: string): void => {
  const salt = crypto.randomBytes(16).toString("hex");
  const value: StoredPassword = { salt, hash: scrypt(password, salt), updatedAt: new Date().toISOString() };
  fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
  const tmp = `${AUTH_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmp, AUTH_FILE);
  storedCache = null;
};

const getSessionSecret = (): Buffer =>
  crypto
    .createHash("sha256")
    .update(`montis-session:${process.env.SESSION_SECRET ?? ""}:${readStoredPassword()?.hash ?? getAdminPassword()}`)
    .digest();

export const assertSecureAdminPassword = (): void => {
  if (process.env.NODE_ENV !== "production") return;
  if (readStoredPassword()) return;
  if (getAdminPassword() === DEFAULT_ADMIN_PASSWORD) {
    console.error("FATAL: Set ADMIN_PASSWORD before running in production.");
    process.exit(1);
  }
};

const safeEqual = (a: string, b: string): boolean => {
  // Сравниваем хэши одинаковой длины — без утечки по времени и длине строки.
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
};

export const verifyPassword = (password: string): boolean => {
  const stored = readStoredPassword();
  if (stored) {
    const candidate = Buffer.from(scrypt(password, stored.salt), "hex");
    const expected = Buffer.from(stored.hash, "hex");
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
  }
  return safeEqual(password, getAdminPassword());
};

const sign = (payload: string): string =>
  crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");

export const createSession = (): string => {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(8).toString("base64url");
  const payload = `${expiresAt}.${nonce}`;
  return `${payload}.${sign(payload)}`;
};

export const isValidSession = (token?: string): boolean => {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expires, nonce, signature] = parts;
  const expiresAt = Number(expires);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return false;
  return safeEqual(signature, sign(`${expires}.${nonce}`));
};

export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  if (!isValidSession(req.cookies?.[SESSION_COOKIE])) {
    res.status(401).json({ error: "Сессия истекла — войдите снова" });
    return;
  }
  next();
};

/* ---------- Защита от подбора пароля ---------- */

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

/** За Cloudflare реальный IP посетителя приходит в CF-Connecting-IP. */
const clientKey = (req: Request): string => {
  const cf = req.headers["cf-connecting-ip"];
  if (typeof cf === "string" && cf) return cf;
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
};

/** Сколько секунд ждать до следующей попытки (0 — можно пробовать). */
export const loginRetryAfter = (req: Request): number => {
  const key = clientKey(req);
  const entry = loginAttempts.get(key);
  if (!entry) return 0;
  if (entry.resetAt <= Date.now()) {
    loginAttempts.delete(key);
    return 0;
  }
  return entry.count >= LOGIN_MAX_ATTEMPTS ? Math.ceil((entry.resetAt - Date.now()) / 1000) : 0;
};

export const registerFailedLogin = (req: Request): void => {
  const key = clientKey(req);
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
  if (loginAttempts.size > 5000) {
    for (const [k, v] of loginAttempts) if (v.resetAt <= now) loginAttempts.delete(k);
  }
};

export const clearFailedLogins = (req: Request): void => {
  loginAttempts.delete(clientKey(req));
};

/* ---------- Cookie ---------- */

const isSecureRequest = (req: Request): boolean => {
  if (req.secure) return true;
  const forwarded = req.headers["x-forwarded-proto"];
  if (typeof forwarded === "string") return forwarded.split(",")[0]?.trim() === "https";
  return false;
};

export const setSessionCookie = (req: Request, res: Response, token: string) => {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production" && isSecureRequest(req),
    maxAge: SESSION_TTL_MS,
    path: "/",
  });
};

export const clearSessionCookie = (res: Response) => {
  res.clearCookie(SESSION_COOKIE, { path: "/" });
};

export const SESSION_COOKIE_NAME = SESSION_COOKIE;
