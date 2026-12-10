"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server/index.ts
var import_config2 = require("dotenv/config");
var import_express2 = __toESM(require("express"), 1);
var import_cookie_parser = __toESM(require("cookie-parser"), 1);
var import_node_fs2 = __toESM(require("node:fs"), 1);
var import_node_http = __toESM(require("node:http"), 1);
var import_promises3 = require("node:fs/promises");
var import_node_path5 = __toESM(require("node:path"), 1);

// server/auth.ts
var import_config = require("dotenv/config");
var import_node_crypto = __toESM(require("node:crypto"), 1);
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_path = __toESM(require("node:path"), 1);
var SESSION_COOKIE = "montis_admin_session";
var SESSION_TTL_MS = 1e3 * 60 * 60 * 12;
var DEFAULT_ADMIN_PASSWORD = "montis-admin";
var getAdminPassword = () => process.env.ADMIN_PASSWORD ?? DEFAULT_ADMIN_PASSWORD;
var AUTH_FILE = import_node_path.default.join(process.cwd(), "content/admin-auth.json");
var storedCache = null;
var readStoredPassword = () => {
  let mtimeMs;
  try {
    mtimeMs = import_node_fs.default.statSync(AUTH_FILE).mtimeMs;
  } catch {
    storedCache = null;
    return null;
  }
  if (storedCache?.mtimeMs === mtimeMs) return storedCache.value;
  try {
    const parsed = JSON.parse(import_node_fs.default.readFileSync(AUTH_FILE, "utf8"));
    const value = parsed.salt && parsed.hash ? parsed : null;
    storedCache = { mtimeMs, value };
    return value;
  } catch {
    storedCache = { mtimeMs, value: null };
    return null;
  }
};
var scrypt = (password, salt) => import_node_crypto.default.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
var MIN_PASSWORD_LENGTH = 10;
var setAdminPassword = (password) => {
  const salt = import_node_crypto.default.randomBytes(16).toString("hex");
  const value = { salt, hash: scrypt(password, salt), updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  import_node_fs.default.mkdirSync(import_node_path.default.dirname(AUTH_FILE), { recursive: true });
  const tmp = `${AUTH_FILE}.${process.pid}.tmp`;
  import_node_fs.default.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}
`, { encoding: "utf8", mode: 384 });
  import_node_fs.default.renameSync(tmp, AUTH_FILE);
  storedCache = null;
};
var getSessionSecret = () => import_node_crypto.default.createHash("sha256").update(`montis-session:${process.env.SESSION_SECRET ?? ""}:${readStoredPassword()?.hash ?? getAdminPassword()}`).digest();
var assertSecureAdminPassword = () => {
  if (process.env.NODE_ENV !== "production") return;
  if (readStoredPassword()) return;
  if (getAdminPassword() === DEFAULT_ADMIN_PASSWORD) {
    console.error("FATAL: Set ADMIN_PASSWORD before running in production.");
    process.exit(1);
  }
};
var safeEqual = (a, b) => {
  const ha = import_node_crypto.default.createHash("sha256").update(a).digest();
  const hb = import_node_crypto.default.createHash("sha256").update(b).digest();
  return import_node_crypto.default.timingSafeEqual(ha, hb);
};
var verifyPassword = (password) => {
  const stored = readStoredPassword();
  if (stored) {
    const candidate = Buffer.from(scrypt(password, stored.salt), "hex");
    const expected = Buffer.from(stored.hash, "hex");
    return candidate.length === expected.length && import_node_crypto.default.timingSafeEqual(candidate, expected);
  }
  return safeEqual(password, getAdminPassword());
};
var sign = (payload) => import_node_crypto.default.createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
var createSession = () => {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const nonce = import_node_crypto.default.randomBytes(8).toString("base64url");
  const payload = `${expiresAt}.${nonce}`;
  return `${payload}.${sign(payload)}`;
};
var isValidSession = (token) => {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expires, nonce, signature] = parts;
  const expiresAt = Number(expires);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return false;
  return safeEqual(signature, sign(`${expires}.${nonce}`));
};
var requireAuth = (req, res, next) => {
  if (!isValidSession(req.cookies?.[SESSION_COOKIE])) {
    res.status(401).json({ error: "\u0421\u0435\u0441\u0441\u0438\u044F \u0438\u0441\u0442\u0435\u043A\u043B\u0430 \u2014 \u0432\u043E\u0439\u0434\u0438\u0442\u0435 \u0441\u043D\u043E\u0432\u0430" });
    return;
  }
  next();
};
var LOGIN_WINDOW_MS = 15 * 60 * 1e3;
var LOGIN_MAX_ATTEMPTS = 10;
var loginAttempts = /* @__PURE__ */ new Map();
var clientKey = (req) => {
  const cf = req.headers["cf-connecting-ip"];
  if (typeof cf === "string" && cf) return cf;
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
};
var loginRetryAfter = (req) => {
  const key = clientKey(req);
  const entry = loginAttempts.get(key);
  if (!entry) return 0;
  if (entry.resetAt <= Date.now()) {
    loginAttempts.delete(key);
    return 0;
  }
  return entry.count >= LOGIN_MAX_ATTEMPTS ? Math.ceil((entry.resetAt - Date.now()) / 1e3) : 0;
};
var registerFailedLogin = (req) => {
  const key = clientKey(req);
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
  if (loginAttempts.size > 5e3) {
    for (const [k, v] of loginAttempts) if (v.resetAt <= now) loginAttempts.delete(k);
  }
};
var clearFailedLogins = (req) => {
  loginAttempts.delete(clientKey(req));
};
var isSecureRequest = (req) => {
  if (req.secure) return true;
  const forwarded = req.headers["x-forwarded-proto"];
  if (typeof forwarded === "string") return forwarded.split(",")[0]?.trim() === "https";
  return false;
};
var setSessionCookie = (req, res, token) => {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production" && isSecureRequest(req),
    maxAge: SESSION_TTL_MS,
    path: "/"
  });
};
var clearSessionCookie = (res) => {
  res.clearCookie(SESSION_COOKIE, { path: "/" });
};
var SESSION_COOKIE_NAME = SESSION_COOKIE;

// server/routes.ts
var import_express = require("express");
var import_multer = __toESM(require("multer"), 1);
var import_node_path3 = __toESM(require("node:path"), 1);

// server/contentStore.ts
var import_promises = __toESM(require("node:fs/promises"), 1);
var import_node_path2 = __toESM(require("node:path"), 1);

// content/site.json
var site_default = {
  meta: {
    updatedAt: "2026-12-07T19:40:54.643Z",
    migrations: [
      "2026-12-cta-footer-instagram",
      "2026-12-kp-facts-catalog",
      "2026-12-pickles-photos"
    ]
  },
  settings: {
    phones: [
      "+998(88) 141-09-80",
      "+998(97) 155-22-66"
    ],
    yandexMetrikaId: "",
    ga4Id: "",
    address: "\u0422\u0430\u0448\u043A\u0435\u043D\u0442\u0441\u043A\u0430\u044F \u043E\u0431\u043B., \u042E\u043A\u043E\u0440\u0438\u0447\u0438\u0440\u0447\u0438\u043A\u0441\u043A\u0438\u0439 \u0440-\u043D, \u0411\u043E\u0440\u0434\u043E\u043D\u043A\u0443\u043B\u044C, \u041C\u0438\u0440\u0430\u0431\u0430\u0434, 27",
    mapEmbedUrl: "https://umap.openstreetmap.de/ru/map/map_124569?scaleControl=false&miniMap=false&scrollWheelZoom=false&zoomControl=true&editMode=disabled&moreControl=true&searchControl=null&tilelayersControl=null&embedControl=null&datalayersControl=true&onLoadPanel=none&captionBar=false",
    mapExternalUrl: "https://umap.openstreetmap.de/ru/map/map_124569",
    instagramUrl: "https://www.instagram.com/montis_uz/",
    telegramUrl: "https://t.me/montis_uz",
    distributorMarquee: [
      [
        "Korzinka",
        "Makro",
        "Havas",
        "Carrefour",
        "Anglesey",
        "Smart Deli"
      ],
      [
        "Havas",
        "OqTepa",
        "Uzum Market",
        "Lebhar",
        "Beeline Cafe",
        "Yandex Eats"
      ],
      [
        "SmartLife",
        "Valio",
        "Maroqand",
        "Texnomart",
        "Osteria",
        "Black Bear"
      ],
      [
        "Korzinka",
        "Gorod",
        "Xiva Cafe",
        "Miraterra",
        "Evos",
        "Baraka"
      ]
    ]
  },
  media: {
    heroVideo: "/media/montis-hero.mp4",
    heroVideoMobile: "/media/montis-hero-mobile.mp4",
    heroPoster: "/media/mountain-lake-hero.jpg",
    heroDesktopImage: "/media/montis-hero-desktop.jpg",
    heroDesktopTone: "light",
    logo: "/media/logo-montis.png",
    logoIcon: "/media/logo-montis-icon.png",
    sourceVideo: "/media/montis-bottle.mp4",
    sourcePoster: "/media/montis-bottle-poster.jpg",
    sourceMobileImage: "/media/black.png",
    purificationSteps: [
      "/media/filtration.png",
      "/media/uv.png",
      "/media/ozone.png",
      "/media/osmos.png"
    ],
    ctaBackground: "/media/back.png",
    lifestyleMain: "/media/photos/montis-ice.jpg",
    lifestyleSide: "/media/photos/montis-lifestyle.jpg"
  },
  translations: {
    ru: {
      nav: {
        source: "\u0418\u0441\u0442\u043E\u0447\u043D\u0438\u043A",
        composition: "\u0421\u043E\u0441\u0442\u0430\u0432",
        purification: "\u041E\u0447\u0438\u0441\u0442\u043A\u0430",
        contact: "\u0421\u0432\u044F\u0437\u0430\u0442\u044C\u0441\u044F"
      },
      buy: "\u0413\u0434\u0435 \u043A\u0443\u043F\u0438\u0442\u044C",
      hero: {
        eyebrow: "\u2726 \u0420\u0435\u043B\u0438\u043A\u0442\u043E\u0432\u0430\u044F \u0432\u043E\u0434\u0430",
        title: "\u0412\u043E\u0434\u0430,\n\u0441\u043E\u0437\u0434\u0430\u043D\u043D\u0430\u044F\n\u043F\u0440\u0438\u0440\u043E\u0434\u043E\u0439",
        subtitle: "100% \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A \u043F\u0440\u0438\u0440\u043E\u0434\u043D\u043E\u0439 \u044D\u043D\u0435\u0440\u0433\u0438\u0438 \u0438\u0437 \u0441\u0430\u043C\u043E\u0433\u043E \u0441\u0435\u0440\u0434\u0446\u0430 \u0433\u043E\u0440"
      },
      source: {
        eyebrow: "\u2726 \u0423\u043D\u0438\u043A\u0430\u043B\u044C\u043D\u043E\u0441\u0442\u044C",
        title: "\u0421\u0438\u043B\u0430, \u0434\u043E\u0431\u044B\u0442\u0430\u044F\n\u0441 \u0433\u043B\u0443\u0431\u0438\u043D\u044B",
        text: "\u0418\u0441\u0442\u043E\u0447\u043D\u0438\u043A \u043D\u0430\u0445\u043E\u0434\u0438\u0442\u0441\u044F \u043D\u0430 \u0433\u043B\u0443\u0431\u0438\u043D\u0435 \u0431\u043E\u043B\u0435\u0435 210 \u043C\u0435\u0442\u0440\u043E\u0432 \u043F\u043E\u0434 \u0437\u0435\u043C\u043B\u0451\u0439, \u0432 \u044D\u043A\u043E\u043B\u043E\u0433\u0438\u0447\u0435\u0441\u043A\u0438 \u0447\u0438\u0441\u0442\u043E\u043C \u0440\u0435\u0433\u0438\u043E\u043D\u0435 \u043F\u043E\u0439\u043C\u044B \u0440\u0435\u043A\u0438 \u0427\u0438\u0440\u0447\u0438\u043A. \u0410\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u0430\u044F \u0441\u043A\u0432\u0430\u0436\u0438\u043D\u0430 \u0440\u0430\u0441\u043F\u043E\u043B\u043E\u0436\u0435\u043D\u0430 \u043F\u0440\u044F\u043C\u043E \u043D\u0430 \u0442\u0435\u0440\u0440\u0438\u0442\u043E\u0440\u0438\u0438 \u0437\u0430\u0432\u043E\u0434\u0430.",
        introLine: "\u0412\u043E\u0434\u0430 \u0434\u043E\u0431\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u0438\u0437 \u043F\u043E\u0434\u0437\u0435\u043C\u043D\u043E\u0433\u043E \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u0430",
        scrollHint: "\u043B\u0438\u0441\u0442\u0430\u0439\u0442\u0435 \u0432\u043D\u0438\u0437",
        depthLabel: "\u0422\u043E\u0447\u043A\u0430 \u0437\u0430\u0431\u043E\u0440\u0430 \u0432\u043E\u0434\u044B\n\u043D\u0430\u0445\u043E\u0434\u0438\u0442\u0441\u044F \u043D\u0430 \u0433\u043B\u0443\u0431\u0438\u043D\u0435",
        depthUnit: "\u043C\u0435\u0442\u0440\u043E\u0432",
        depthMax: 210,
        depthScale: [
          0,
          50,
          90,
          130,
          170,
          195,
          210
        ],
        advantages: [
          {
            title: "\u0410\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u0438\u0439 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A",
            text: "\u0413\u043B\u0443\u0431\u0438\u043D\u0430 \u0441\u043A\u0432\u0430\u0436\u0438\u043D\u044B \u2014 \u0431\u043E\u043B\u0435\u0435 210 \u043C, \u043F\u043E\u0439\u043C\u0430 \u0440\u0435\u043A\u0438 \u0427\u0438\u0440\u0447\u0438\u043A."
          },
          {
            title: "\u041D\u0438\u0437\u043A\u0430\u044F \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F",
            text: "\u041C\u0435\u043D\u0435\u0435 90 \u043C\u0433/\u043B \u0438 \u043D\u0438\u0437\u043A\u0430\u044F \u0436\u0451\u0441\u0442\u043A\u043E\u0441\u0442\u044C \u2014 \u0434\u043B\u044F \u0435\u0436\u0435\u0434\u043D\u0435\u0432\u043D\u043E\u0433\u043E \u0443\u043F\u043E\u0442\u0440\u0435\u0431\u043B\u0435\u043D\u0438\u044F."
          },
          {
            title: "\u0421\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F",
            text: "\u041E\u0422\u041A \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u0438\u0440\u0443\u0435\u0442 \u043A\u0430\u0447\u0435\u0441\u0442\u0432\u043E \u0438 \u043C\u0438\u043A\u0440\u043E\u0431\u0438\u043E\u043B\u043E\u0433\u0438\u044E \u043D\u0430 \u0432\u0441\u0435\u0445 \u044D\u0442\u0430\u043F\u0430\u0445."
          },
          {
            title: "4 \u0441\u0442\u0443\u043F\u0435\u043D\u0438 \u043E\u0447\u0438\u0441\u0442\u043A\u0438",
            text: "\u0424\u0438\u043B\u044C\u0442\u0440\u0430\u0446\u0438\u044F, \u0423\u0424-\u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0430, \u043E\u0437\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u0438 \u043E\u0441\u043C\u043E\u0441."
          }
        ]
      },
      composition: {
        eyebrow: "\u041C\u0438\u043D\u0435\u0440\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u043E\u0441\u0442\u0430\u0432",
        title: "\u041F\u0440\u0438\u0440\u043E\u0434\u043D\u044B\u0439 \u0431\u0430\u043B\u0430\u043D\u0441 \u044D\u043B\u0435\u043C\u0435\u043D\u0442\u043E\u0432",
        text: "\u0421\u0442\u043E\u043B\u043E\u0432\u0430\u044F \u043F\u0438\u0442\u044C\u0435\u0432\u0430\u044F \u0432\u043E\u0434\u0430 \u0441 \u043D\u0438\u0437\u043A\u043E\u0439 \u0436\u0451\u0441\u0442\u043A\u043E\u0441\u0442\u044C\u044E \u0438 \u043C\u0438\u043D\u0438\u043C\u0430\u043B\u044C\u043D\u044B\u043C \u043A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u043E\u043C \u043F\u0440\u0438\u043C\u0435\u0441\u0435\u0439 \u2014 \u0431\u043B\u0430\u0433\u043E\u0434\u0430\u0440\u044F \u043C\u043D\u043E\u0433\u043E\u0441\u0442\u0443\u043F\u0435\u043D\u0447\u0430\u0442\u043E\u0439 \u043E\u0447\u0438\u0441\u0442\u043A\u0435 \u0438 \u043E\u0441\u043C\u043E\u0441\u0443. \u041F\u043E\u0434\u0445\u043E\u0434\u0438\u0442 \u0434\u043B\u044F \u0435\u0436\u0435\u0434\u043D\u0435\u0432\u043D\u043E\u0433\u043E \u0443\u043F\u043E\u0442\u0440\u0435\u0431\u043B\u0435\u043D\u0438\u044F.",
        mineralization: "\u041D\u0438\u0437\u043A\u0430\u044F \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F",
        mineralizationDesc: "\u0418\u0434\u0435\u0430\u043B\u044C\u043D\u043E \u043F\u043E\u0434\u0445\u043E\u0434\u0438\u0442 \u0434\u043B\u044F \u043F\u0440\u0438\u0433\u043E\u0442\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u043F\u0438\u0449\u0438 \u0438 \u0447\u0430\u044F, \u043D\u0435 \u043C\u0435\u043D\u044F\u044F \u0432\u043A\u0443\u0441 \u043F\u0440\u043E\u0434\u0443\u043A\u0442\u043E\u0432.",
        mineralizationValue: "< 90",
        mineralizationUnit: "\u043C\u0433/\u043B",
        tableTitle: "\u041E\u0431\u0449\u0430\u044F \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F",
        bottleImage: "/media/photos/montis-label-still.jpg",
        items: {
          ca: {
            label: "Ca",
            value: "25\u201450 \u043C\u0433/\u043B",
            desc: "\u041A\u0430\u043B\u044C\u0446\u0438\u0439 \u2014 \u0434\u043B\u044F \u0437\u0434\u043E\u0440\u043E\u0432\u044C\u044F \u043A\u043E\u0441\u0442\u0435\u0439 \u0438 \u0437\u0443\u0431\u043E\u0432"
          },
          mg: {
            label: "Mg",
            value: "5\u201425 \u043C\u0433/\u043B",
            desc: "\u041C\u0430\u0433\u043D\u0438\u0439 \u2014 \u0434\u043B\u044F \u043D\u0435\u0440\u0432\u043D\u043E\u0439 \u0441\u0438\u0441\u0442\u0435\u043C\u044B \u0438 \u0441\u0435\u0440\u0434\u0446\u0430"
          },
          na: {
            label: "Na",
            value: "5\u201420 \u043C\u0433/\u043B",
            desc: "\u041D\u0430\u0442\u0440\u0438\u0439 \u2014 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u0432\u043E\u0434\u043D\u044B\u0439 \u0431\u0430\u043B\u0430\u043D\u0441"
          },
          hco3: {
            label: "HCO\u2083",
            value: "100\u2014250 \u043C\u0433/\u043B",
            desc: "\u0413\u0438\u0434\u0440\u043E\u043A\u0430\u0440\u0431\u043E\u043D\u0430\u0442\u044B \u2014 \u0434\u043B\u044F \u043F\u0438\u0449\u0435\u0432\u0430\u0440\u0435\u043D\u0438\u044F"
          },
          k: {
            label: "K",
            value: "1\u20145 \u043C\u0433/\u043B",
            desc: "\u041A\u0430\u043B\u0438\u0439 \u2014 \u0434\u043B\u044F \u043E\u0431\u043C\u0435\u043D\u0430 \u0432\u0435\u0449\u0435\u0441\u0442\u0432"
          },
          so4: {
            label: "SO\u2084",
            value: "5\u201420 \u043C\u0433/\u043B",
            desc: "\u0421\u0443\u043B\u044C\u0444\u0430\u0442\u044B \u2014 \u0441\u043F\u043E\u0441\u043E\u0431\u0441\u0442\u0432\u0443\u044E\u0442 \u043E\u0447\u0438\u0449\u0435\u043D\u0438\u044E \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u043C\u0430"
          }
        },
        list: [
          {
            label: "\u041C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F",
            value: "< 90 \u043C\u0433/\u043B",
            desc: "\u041E\u0431\u0449\u0430\u044F \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F"
          },
          {
            label: "\u0416\u0451\u0441\u0442\u043A\u043E\u0441\u0442\u044C",
            value: "0,1 \u043C\u0433-\u044D\u043A\u0432/\u043B",
            desc: "\u041E\u0431\u0449\u0430\u044F \u0436\u0451\u0441\u0442\u043A\u043E\u0441\u0442\u044C"
          },
          {
            label: "Ca",
            value: "20\u201325 \u043C\u0433/\u043B",
            desc: "\u041A\u0430\u043B\u044C\u0446\u0438\u0439"
          },
          {
            label: "Cl",
            value: "20\u201330 \u043C\u0433/\u043B",
            desc: "\u0425\u043B\u043E\u0440\u0438\u0434\u044B"
          }
        ]
      },
      purification: {
        eyebrow: "\u2726 \u0422\u0435\u0445\u043D\u043E\u043B\u043E\u0433\u0438\u0438",
        title: "4 \u0441\u0442\u0443\u043F\u0435\u043D\u0438\n\u043E\u0447\u0438\u0441\u0442\u043A\u0438",
        text: "\u0421\u0430\u043C\u044B\u0435 \u0441\u043E\u0432\u0440\u0435\u043C\u0435\u043D\u043D\u044B\u0435 \u043C\u0435\u0442\u043E\u0434\u044B \u0444\u0438\u043B\u044C\u0442\u0440\u0430\u0446\u0438\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u044E\u0442 \u043F\u0440\u0438\u0440\u043E\u0434\u043D\u044B\u0435 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430 \u0432\u043E\u0434\u044B \u0438 \u0434\u0435\u043B\u0430\u044E\u0442 \u0435\u0451 \u0430\u0431\u0441\u043E\u043B\u044E\u0442\u043D\u043E \u0431\u0435\u0437\u043E\u043F\u0430\u0441\u043D\u043E\u0439.",
        steps: [
          {
            title: "\u0424\u0438\u043B\u044C\u0442\u0440\u0430\u0446\u0438\u044F",
            desc: "\u0423\u0434\u0430\u043B\u0435\u043D\u0438\u0435 \u043C\u0435\u0445\u0430\u043D\u0438\u0447\u0435\u0441\u043A\u0438\u0445 \u043F\u0440\u0438\u043C\u0435\u0441\u0435\u0439 \u0447\u0435\u0440\u0435\u0437 \u0441\u0438\u0441\u0442\u0435\u043C\u0443 \u043C\u043D\u043E\u0433\u043E\u0441\u043B\u043E\u0439\u043D\u044B\u0445 \u0444\u0438\u043B\u044C\u0442\u0440\u043E\u0432."
          },
          {
            title: "\u0423\u0424-\u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0430",
            desc: "\u041E\u0431\u0435\u0437\u0437\u0430\u0440\u0430\u0436\u0438\u0432\u0430\u043D\u0438\u0435 \u0443\u043B\u044C\u0442\u0440\u0430\u0444\u0438\u043E\u043B\u0435\u0442\u043E\u043C, \u0443\u043D\u0438\u0447\u0442\u043E\u0436\u0430\u044E\u0449\u0438\u043C \u0431\u0430\u043A\u0442\u0435\u0440\u0438\u0438 \u0438 \u0432\u0438\u0440\u0443\u0441\u044B."
          },
          {
            title: "\u041E\u0437\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435",
            desc: "\u041D\u0430\u0441\u044B\u0449\u0435\u043D\u0438\u0435 \u043E\u0437\u043E\u043D\u043E\u043C \u0434\u043B\u044F \u0433\u043B\u0443\u0431\u043E\u043A\u043E\u0439 \u0434\u0435\u0437\u0438\u043D\u0444\u0435\u043A\u0446\u0438\u0438 \u0438 \u0447\u0438\u0441\u0442\u043E\u0442\u044B \u0432\u043A\u0443\u0441\u0430."
          },
          {
            title: "\u041E\u0441\u043C\u043E\u0441",
            desc: "\u0422\u043E\u043D\u043A\u0430\u044F \u043E\u0447\u0438\u0441\u0442\u043A\u0430 \u043D\u0430 \u043C\u043E\u043B\u0435\u043A\u0443\u043B\u044F\u0440\u043D\u043E\u043C \u0443\u0440\u043E\u0432\u043D\u0435."
          }
        ]
      },
      formats: {
        eyebrow: "\u2726 \u0424\u043E\u0440\u043C\u0430\u0442\u044B",
        title: "\u0423\u0434\u043E\u0431\u0441\u0442\u0432\u043E \u0432\n\u043A\u0430\u0436\u0434\u043E\u043C \u0444\u043E\u0440\u043C\u0430\u0442\u0435",
        text: "MONTIS \u043F\u0440\u0435\u0434\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u0430 \u0432 \u0440\u0430\u0437\u043B\u0438\u0447\u043D\u044B\u0445 \u043E\u0431\u044A\u0435\u043C\u0430\u0445, \u0447\u0442\u043E\u0431\u044B \u0432\u043E\u0434\u0430, \u043A\u043E\u0442\u043E\u0440\u043E\u0439 \u0432\u044B \u0434\u043E\u0432\u0435\u0440\u044F\u0435\u0442\u0435, \u0432\u0441\u0435\u0433\u0434\u0430 \u0431\u044B\u043B\u0430 \u0440\u044F\u0434\u043E\u043C.",
        stillLabel: "\u041D\u0435\u0433\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F",
        cards: [
          {
            volume: "0,5 \u043B",
            desc: "\u0418\u0434\u0435\u0430\u043B\u044C\u043D\u043E\n\u043D\u0430 \u043A\u0430\u0436\u0434\u044B\u0439 \u0434\u0435\u043D\u044C",
            image: "/media/0,5.png",
            sparkImage: "/media/gaz-0.5.png",
            sparkLabel: "\u0413\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F"
          },
          {
            volume: "1 \u043B",
            desc: "\u0411\u0430\u043B\u0430\u043D\u0441\n\u043F\u043E\u043B\u044C\u0437\u044B \u0438 \u043E\u0431\u044A\u0435\u043C\u0430",
            image: "/media/1l.png",
            sparkImage: "/media/gaz-1l.png",
            sparkLabel: "\u0413\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F"
          },
          {
            volume: "1,5 \u043B",
            desc: "\u041B\u0435\u0433\u043A\u043E \u0443\u0442\u043E\u043B\u044F\u0435\u0442\n\u0436\u0430\u0436\u0434\u0443",
            image: "/media/1.5l.png",
            sparkImage: "/media/gaz-1.5l.png",
            sparkLabel: "\u0413\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F"
          }
        ]
      },
      distributors: {
        eyebrow: "\u2726 \u0413\u0434\u0435 \u043A\u0443\u043F\u0438\u0442\u044C",
        title: "MONTIS \u0440\u044F\u0434\u043E\u043C\n\u0441 \u0432\u0430\u043C\u0438",
        text: "\u0412\u044B \u043D\u0430\u0439\u0434\u0451\u0442\u0435 MONTIS \u0432 \u0441\u0443\u043F\u0435\u0440\u043C\u0430\u0440\u043A\u0435\u0442\u0430\u0445, \u0440\u0435\u0441\u0442\u043E\u0440\u0430\u043D\u0430\u0445 \u0438 \u043A\u043E\u0444\u0435\u0439\u043D\u044F\u0445 \u043F\u043E \u0432\u0441\u0435\u0439 \u0441\u0442\u0440\u0430\u043D\u0435, \u0430 \u0442\u0430\u043A\u0436\u0435 \u043D\u0430 \u043F\u043E\u043F\u0443\u043B\u044F\u0440\u043D\u044B\u0445 \u043F\u043B\u043E\u0449\u0430\u0434\u043A\u0430\u0445 \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u0438.",
        offline: "\u041D\u0430\u0439\u0442\u0438 \u043C\u0430\u0433\u0430\u0437\u0438\u043D",
        mapTitle: "\u0422\u043E\u0447\u043A\u0438 \u043F\u0440\u043E\u0434\u0430\u0436",
        mapLink: "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u043A\u0430\u0440\u0442\u0443"
      },
      cta: {
        eyebrow: "\u2726 \u041F\u043E\u0434\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u0431\u0430\u043B\u0430\u043D\u0441",
        title: "\u041F\u043E\u0447\u0443\u0432\u0441\u0442\u0432\u0443\u0439\u0442\u0435\n\u044D\u043D\u0435\u0440\u0433\u0438\u044E \u0433\u043E\u0440",
        button: "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u0447\u0430\u0442\u044C \u0441 \u043D\u0430\u043C\u0438"
      },
      footer: {
        desc: "\u041D\u043E\u0432\u044B\u0439 \u0441\u0442\u0430\u043D\u0434\u0430\u0440\u0442 \u043F\u0440\u0438\u0440\u043E\u0434\u043D\u043E\u0439 \u0432\u043E\u0434\u044B. \u041C\u044B \u0437\u0430\u0431\u043E\u0442\u0438\u043C\u0441\u044F \u043E \u0432\u0430\u0448\u0435\u043C \u0437\u0434\u043E\u0440\u043E\u0432\u044C\u0435, \u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u044F\u044F \u043F\u0440\u043E\u0434\u0443\u043A\u0442 \u0432\u044B\u0441\u043E\u0447\u0430\u0439\u0448\u0435\u0433\u043E \u043A\u0430\u0447\u0435\u0441\u0442\u0432\u0430.",
        contacts: "\u041A\u043E\u043D\u0442\u0430\u043A\u0442\u044B",
        nav: "\u041D\u0430\u0432\u0438\u0433\u0430\u0446\u0438\u044F",
        brand: "\u0413\u0434\u0435 \u043A\u0443\u043F\u0438\u0442\u044C",
        rights: "\u0412\u0441\u0435 \u043F\u0440\u0430\u0432\u0430 \u0437\u0430\u0449\u0438\u0449\u0435\u043D\u044B.",
        privacy: "\u041F\u043E\u043B\u0438\u0442\u0438\u043A\u0430 \u043A\u043E\u043D\u0444\u0438\u0434\u0435\u043D\u0446\u0438\u0430\u043B\u044C\u043D\u043E\u0441\u0442\u0438",
        terms: "\u0423\u0441\u043B\u043E\u0432\u0438\u044F \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u044F"
      }
    },
    uz: {
      nav: {
        source: "Manba",
        composition: "Tarkib",
        purification: "Tozalash",
        contact: "Bog'lanish"
      },
      buy: "Qayerdan sotib olish",
      hero: {
        eyebrow: "\u2726 Relikt suv",
        title: "Tabiat tomonidan\nyaratilgan suv",
        subtitle: "Tog'lar qalbidagi tabiiy energiya manbai"
      },
      source: {
        eyebrow: "\u2726 Noyoblik",
        title: "Chuqurlikdan\nolingan kuch",
        text: "Manba yer ostida 210 metrdan ortiq chuqurlikda, Chirchiq daryosi qayirining ekologik toza hududida joylashgan. Artezian quduq to\u2018g\u2018ridan-to\u2018g\u2018ri zavod hududida.",
        introLine: "Suv yer osti manbasidan olinadi",
        scrollHint: "pastga aylantiring",
        depthLabel: "Suv olish nuqtasi\nchuqurlikda joylashgan",
        depthUnit: "metr",
        depthMax: 210,
        depthScale: [
          0,
          50,
          90,
          130,
          170,
          195,
          210
        ],
        advantages: [
          {
            title: "Artezian manba",
            text: "Quduq chuqurligi \u2014 210 m dan ortiq, Chirchiq daryosi qayiri."
          },
          {
            title: "Past minerallashuv",
            text: "90 mg/l dan kam va past qattiqlik \u2014 kundalik iste\u2019mol uchun."
          },
          {
            title: "O\u2018z laboratoriyamiz",
            text: "Sifat va mikrobiologiya har bosqichda nazorat qilinadi."
          },
          {
            title: "4 bosqichli tozalash",
            text: "Filtrlash, UB-ishlov, ozonlash va osmos."
          }
        ]
      },
      composition: {
        eyebrow: "Mineral tarkib",
        title: "Elementlarning tabiiy muvozanati",
        text: "Past qattiqlikka ega va aralashmalari juda kam bo\u2018lgan osh ichimlik suvi \u2014 ko\u2018p bosqichli tozalash va osmos tufayli. Kundalik iste\u2019mol uchun mos.",
        mineralization: "Past minerallashuv",
        mineralizationDesc: "Ovqat va choy tayyorlash uchun ideal \u2014 mahsulotlarning ta'mini o'zgartirmaydi.",
        mineralizationValue: "< 90",
        mineralizationUnit: "mg/l",
        tableTitle: "Umumiy minerallashuv",
        bottleImage: "/media/photos/montis-label-still.jpg",
        items: {
          ca: {
            label: "Ca",
            value: "25\u201450 mg/l",
            desc: "Kalsiy \u2014 suyak va tishlar salomatligi uchun"
          },
          mg: {
            label: "Mg",
            value: "5\u201425 mg/l",
            desc: "Magniy \u2014 asab tizimi va yurak uchun"
          },
          na: {
            label: "Na",
            value: "5\u201420 mg/l",
            desc: "Natriy \u2014 suv balansini qo'llab-quvvatlaydi"
          },
          hco3: {
            label: "HCO\u2083",
            value: "100\u2014250 mg/l",
            desc: "Gidrokarbonatlar \u2014 ovqat hazm qilish uchun"
          },
          k: {
            label: "K",
            value: "1\u20145 mg/l",
            desc: "Kaliy \u2014 moddalar almashinuvi uchun"
          },
          so4: {
            label: "SO\u2084",
            value: "5\u201420 mg/l",
            desc: "Sulfatlar \u2014 organizmni tozalashga yordam beradi"
          }
        },
        list: [
          {
            label: "Minerallashuv",
            value: "< 90 mg/l",
            desc: "Umumiy minerallashuv"
          },
          {
            label: "Qattiqlik",
            value: "0,1 mg-ekv/l",
            desc: "Umumiy qattiqlik"
          },
          {
            label: "Ca",
            value: "20\u201325 mg/l",
            desc: "Kalsiy"
          },
          {
            label: "Cl",
            value: "20\u201330 mg/l",
            desc: "Xloridlar"
          }
        ]
      },
      purification: {
        eyebrow: "\u2726 Texnologiyalar",
        title: "4 bosqichli\ntozalash",
        text: "Zamonaviy filtrlash usullari suvning tabiiy xossalarini saqlaydi va uni mutlaqo xavfsiz qiladi.",
        steps: [
          {
            title: "Filtrlash",
            desc: "Ko'p qatlamli filtrlar orqali mexanik zarralarni olib tashlash."
          },
          {
            title: "UB-ishlov",
            desc: "Ultrabinafsha nur bilan bakteriya va viruslarni yo'qotish."
          },
          {
            title: "Ozonlash",
            desc: "Chuqur dezinfeksiya uchun ozon bilan to'yintirish."
          },
          {
            title: "Osmos",
            desc: "Molekulyar darajadagi nozik tozalash."
          }
        ]
      },
      formats: {
        eyebrow: "\u2726 Formatlar",
        title: "Har bir\nformatda qulaylik",
        text: "MONTIS turli hajmlarda taqdim etiladi, shunda ishonchli suvingiz har doim yoningizda bo'ladi.",
        stillLabel: "Gazsiz",
        cards: [
          {
            volume: "0,5 l",
            desc: "Har kun uchun\nideal",
            image: "/media/0,5.png",
            sparkImage: "/media/gaz-0.5.png",
            sparkLabel: "Gazlangan"
          },
          {
            volume: "1 l",
            desc: "Foyda va\nhajm muvozanati",
            image: "/media/1l.png",
            sparkImage: "/media/gaz-1l.png",
            sparkLabel: "Gazlangan"
          },
          {
            volume: "1,5 l",
            desc: "Chanqoqni\nyengil qondiradi",
            image: "/media/1.5l.png",
            sparkImage: "/media/gaz-1.5l.png",
            sparkLabel: "Gazlangan"
          }
        ]
      },
      distributors: {
        eyebrow: "\u2726 Qayerdan topish mumkin",
        title: "MONTIS\nyoningizda",
        text: "MONTIS-ni supermarketlar, restoranlar va kafelarda, shuningdek mashhur yetkazib berish platformalarida topasiz.",
        offline: "Do'kon topish",
        mapTitle: "Sotuv nuqtalari",
        mapLink: "Xaritani ochish"
      },
      cta: {
        eyebrow: "\u2726 Muvozanatni saqlash",
        title: "Tog'lar\nenergiyasini his eting",
        button: "Hamkorlik qilish"
      },
      footer: {
        desc: "Tabiiy suvning yangi standarti. Biz sizning sog'lig'ingiz haqida qayg'uramiz.",
        contacts: "Kontaktlar",
        nav: "Navigatsiya",
        brand: "Qayerdan sotib olish",
        rights: "Barcha huquqlar himoyalangan.",
        privacy: "Maxfiylik siyosati",
        terms: "Foydalanish shartlari"
      }
    },
    en: {
      nav: {
        source: "Source",
        composition: "Composition",
        purification: "Purification",
        contact: "Contact"
      },
      buy: "Where to buy",
      hero: {
        eyebrow: "\u2726 Relict water",
        title: "Water shaped\nby nature",
        subtitle: "100% source of natural energy from the heart of the mountains"
      },
      source: {
        eyebrow: "\u2726 Uniqueness",
        title: "Strength\nfrom the depths",
        text: "The source lies more than 210 metres underground, in the ecologically clean floodplain of the Chirchik River. The artesian well is located right on the plant\u2019s grounds.",
        introLine: "Water is drawn from an underground source",
        scrollHint: "scroll down",
        depthLabel: "The intake point\nsits at a depth of",
        depthUnit: "meters",
        depthMax: 210,
        depthScale: [
          0,
          50,
          90,
          130,
          170,
          195,
          210
        ],
        advantages: [
          {
            title: "Artesian source",
            text: "The well is over 210 m deep, in the Chirchik River floodplain."
          },
          {
            title: "Low mineralization",
            text: "Under 90 mg/L and low hardness \u2014 for everyday drinking."
          },
          {
            title: "In-house laboratory",
            text: "Quality and microbiology are checked at every stage."
          },
          {
            title: "4-stage purification",
            text: "Filtration, UV treatment, ozonation and osmosis."
          }
        ]
      },
      composition: {
        eyebrow: "Mineral composition",
        title: "Natural balance of elements",
        text: "Table drinking water with low hardness and minimal impurities, thanks to multi-stage purification and osmosis. Suitable for everyday drinking.",
        mineralization: "Low mineralization",
        mineralizationDesc: "Perfect for cooking and tea without altering the taste of food.",
        mineralizationValue: "< 90",
        mineralizationUnit: "mg/L",
        tableTitle: "Total mineralization",
        bottleImage: "/media/photos/montis-label-still.jpg",
        items: {
          ca: {
            label: "Ca",
            value: "25\u201450 mg/l",
            desc: "Calcium \u2014 for bone and dental health"
          },
          mg: {
            label: "Mg",
            value: "5\u201425 mg/l",
            desc: "Magnesium \u2014 for the nervous system and heart"
          },
          na: {
            label: "Na",
            value: "5\u201420 mg/l",
            desc: "Sodium \u2014 supports water balance"
          },
          hco3: {
            label: "HCO\u2083",
            value: "100\u2014250 mg/l",
            desc: "Bicarbonates \u2014 for digestion"
          },
          k: {
            label: "K",
            value: "1\u20145 mg/l",
            desc: "Potassium \u2014 for metabolism"
          },
          so4: {
            label: "SO\u2084",
            value: "5\u201420 mg/l",
            desc: "Sulfates \u2014 help cleanse the body"
          }
        },
        list: [
          {
            label: "Mineralization",
            value: "< 90 mg/L",
            desc: "Total mineralization"
          },
          {
            label: "Hardness",
            value: "0.1 mEq/L",
            desc: "Total hardness"
          },
          {
            label: "Ca",
            value: "20\u201325 mg/L",
            desc: "Calcium"
          },
          {
            label: "Cl",
            value: "20\u201330 mg/L",
            desc: "Chlorides"
          }
        ]
      },
      purification: {
        eyebrow: "\u2726 Technologies",
        title: "4 stages\nof purification",
        text: "Modern filtration preserves the water's natural properties while keeping it absolutely safe.",
        steps: [
          {
            title: "Filtration",
            desc: "Removal of mechanical impurities through a multi-layer filter system."
          },
          {
            title: "UV treatment",
            desc: "Ultraviolet light destroys bacteria and viruses."
          },
          {
            title: "Ozonation",
            desc: "Ozone saturation for deep disinfection and clean taste."
          },
          {
            title: "Osmosis",
            desc: "Fine purification at the molecular level."
          }
        ]
      },
      formats: {
        eyebrow: "\u2726 Formats",
        title: "Convenience in\nevery size",
        text: "MONTIS comes in different bottle sizes, so the water you trust is always with you.",
        stillLabel: "Still",
        cards: [
          {
            volume: "0.5 L",
            desc: "Perfect\nfor every day",
            image: "/media/0,5.png",
            sparkImage: "/media/gaz-0.5.png",
            sparkLabel: "Sparkling"
          },
          {
            volume: "1 L",
            desc: "Balanced\nvolume and benefit",
            image: "/media/1l.png",
            sparkImage: "/media/gaz-1l.png",
            sparkLabel: "Sparkling"
          },
          {
            volume: "1.5 L",
            desc: "Easily\nquenches thirst",
            image: "/media/1.5l.png",
            sparkImage: "/media/gaz-1.5l.png",
            sparkLabel: "Sparkling"
          }
        ]
      },
      distributors: {
        eyebrow: "\u2726 Where to buy",
        title: "MONTIS close\nto you",
        text: "Find MONTIS in supermarkets, restaurants and caf\xE9s across the country, as well as on popular delivery platforms.",
        offline: "Find a store",
        mapTitle: "Store locations",
        mapLink: "Open map"
      },
      cta: {
        eyebrow: "\u2726 Stay balanced",
        title: "Feel the energy\nof pure mountains",
        button: "Partner with us"
      },
      footer: {
        desc: "A new standard of natural water. We care about your health by providing a product of the highest quality.",
        contacts: "Contacts",
        nav: "Navigation",
        brand: "Where to buy",
        rights: "All rights reserved.",
        privacy: "Privacy policy",
        terms: "Terms of use"
      }
    }
  },
  catalog: [
    {
      slug: "water",
      category: "water",
      published: true,
      accent: "#1A2B56",
      surface: "#e8f1f7",
      cover: "/media/photos/montis-lineup.jpg",
      packaging: "pet",
      text: {
        ru: {
          name: "\u041F\u0438\u0442\u044C\u0435\u0432\u0430\u044F \u0432\u043E\u0434\u0430 MONTIS",
          tagline: "\u0421\u0442\u043E\u043B\u043E\u0432\u0430\u044F \u043F\u0440\u0438\u0440\u043E\u0434\u043D\u0430\u044F \u0432\u043E\u0434\u0430",
          description: "MONTIS \u2014 \u0441\u0442\u043E\u043B\u043E\u0432\u0430\u044F \u043F\u0440\u0438\u0440\u043E\u0434\u043D\u0430\u044F \u0432\u043E\u0434\u0430 \u0438\u0437 \u0430\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u043E\u0433\u043E \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u0430 \u0433\u043B\u0443\u0431\u0438\u043D\u043E\u0439 \u0431\u043E\u043B\u0435\u0435 210 \u043C. \u041F\u0440\u043E\u0445\u043E\u0434\u0438\u0442 4 \u0441\u0442\u0443\u043F\u0435\u043D\u0438 \u043E\u0447\u0438\u0441\u0442\u043A\u0438 \u0438 \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u044C \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u043E\u0439 \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u0438. \u0412\u044B\u043F\u0443\u0441\u043A\u0430\u0435\u0442\u0441\u044F \u0431\u0435\u0437 \u0433\u0430\u0437\u0430 \u0438 \u0441 \u0433\u0430\u0437\u043E\u043C."
        },
        uz: {
          name: "MONTIS ichimlik suvi",
          tagline: "Tabiiy osh suvi",
          description: "MONTIS \u2014 210 m dan ortiq chuqurlikdagi artezian manbadan olingan tabiiy osh suvi. 4 bosqichli tozalash va o\u2018z laboratoriyamiz nazoratidan o\u2018tadi. Gazsiz va gazli turlarda."
        },
        en: {
          name: "MONTIS drinking water",
          tagline: "Natural table water",
          description: "MONTIS is natural table water from an artesian source over 210 m deep. It goes through 4 purification stages and in-house laboratory control. Available still and sparkling."
        }
      },
      items: [
        {
          id: "still",
          accent: "#2a9fc4",
          carbonated: false,
          badge: "",
          sugar: "",
          variants: [
            {
              volume: "0,5 \u043B",
              image: "/media/0,5.png",
              packCount: 12
            },
            {
              volume: "1 \u043B",
              image: "/media/1l.png",
              packCount: 8
            },
            {
              volume: "1,5 \u043B",
              image: "/media/1.5l.png",
              packCount: 6
            }
          ],
          gallery: [
            "/media/photos/montis-still.jpg"
          ],
          text: {
            ru: {
              name: "\u041D\u0435\u0433\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F",
              description: "\u041C\u044F\u0433\u043A\u0438\u0439 \u0447\u0438\u0441\u0442\u044B\u0439 \u0432\u043A\u0443\u0441 \u043D\u0430 \u043A\u0430\u0436\u0434\u044B\u0439 \u0434\u0435\u043D\u044C \u2014 \u0434\u043E\u043C\u0430, \u0432 \u043E\u0444\u0438\u0441\u0435 \u0438 \u0432 \u0434\u043E\u0440\u043E\u0433\u0435.",
              ingredients: "\u0412\u043E\u0434\u0430 \u043F\u0438\u0442\u044C\u0435\u0432\u0430\u044F \u0441\u0442\u043E\u043B\u043E\u0432\u0430\u044F \u043F\u0440\u0438\u0440\u043E\u0434\u043D\u0430\u044F, \u043D\u0435\u0433\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F."
            },
            uz: {
              name: "Gazsiz",
              description: "Har kun uchun yumshoq va toza ta\u2019m \u2014 uyda, ofisda va yo\u2018lda.",
              ingredients: "Tabiiy osh ichimlik suvi, gazsiz."
            },
            en: {
              name: "Still",
              description: "A soft, clean taste for every day \u2014 at home, in the office and on the go.",
              ingredients: "Natural table drinking water, still."
            }
          }
        },
        {
          id: "sparkling",
          accent: "#1A2B56",
          carbonated: true,
          badge: "",
          sugar: "",
          variants: [
            {
              volume: "0,5 \u043B",
              image: "/media/gaz-0.5.png",
              packCount: 12
            },
            {
              volume: "1 \u043B",
              image: "/media/gaz-1l.png",
              packCount: 8
            },
            {
              volume: "1,5 \u043B",
              image: "/media/gaz-1.5l.png",
              packCount: 6
            }
          ],
          gallery: [
            "/media/photos/montis-sparkling.jpg"
          ],
          text: {
            ru: {
              name: "\u0413\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F",
              description: "\u0411\u043E\u0434\u0440\u044F\u0449\u0438\u0435 \u043F\u0443\u0437\u044B\u0440\u044C\u043A\u0438 \u0438 \u0442\u0430 \u0436\u0435 \u0447\u0438\u0441\u0442\u0430\u044F \u0430\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u0430\u044F \u043E\u0441\u043D\u043E\u0432\u0430.",
              ingredients: "\u0412\u043E\u0434\u0430 \u043F\u0438\u0442\u044C\u0435\u0432\u0430\u044F \u0441\u0442\u043E\u043B\u043E\u0432\u0430\u044F \u043F\u0440\u0438\u0440\u043E\u0434\u043D\u0430\u044F, \u0433\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F."
            },
            uz: {
              name: "Gazli",
              description: "Tetiklashtiruvchi pufakchalar va o\u2018sha toza artezian asos.",
              ingredients: "Tabiiy osh ichimlik suvi, gazlangan."
            },
            en: {
              name: "Sparkling",
              description: "Refreshing bubbles on the same clean artesian base.",
              ingredients: "Natural table drinking water, sparkling."
            }
          }
        }
      ]
    },
    {
      slug: "lemonades",
      category: "drinks",
      published: false,
      accent: "#730b12",
      surface: "#fbefc9",
      cover: "/media/photos/montis-lemonades-lineup.jpg",
      packaging: "can",
      text: {
        ru: {
          name: "MONTIS Lemonades",
          tagline: "\u0413\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0435 \u043B\u0438\u043C\u043E\u043D\u0430\u0434\u044B \u0441 \u0441\u043E\u043A\u043E\u043C \u0444\u0440\u0443\u043A\u0442\u043E\u0432",
          description: "MONTIS Lemonades \u2014 \u0441\u043E\u0432\u0440\u0435\u043C\u0435\u043D\u043D\u0430\u044F \u043B\u0438\u043D\u0435\u0439\u043A\u0430 \u043B\u0438\u043C\u043E\u043D\u0430\u0434\u043E\u0432 \u0441 \u044F\u0440\u043A\u0438\u043C\u0438 \u0444\u0440\u0443\u043A\u0442\u043E\u0432\u044B\u043C\u0438 \u0432\u043A\u0443\u0441\u0430\u043C\u0438, \u0432\u0434\u043E\u0445\u043D\u043E\u0432\u043B\u0451\u043D\u043D\u044B\u043C\u0438 \u0441\u043E\u0447\u0435\u0442\u0430\u043D\u0438\u044F\u043C\u0438 \u043D\u0430\u0442\u0443\u0440\u0430\u043B\u044C\u043D\u044B\u0445 \u0444\u0440\u0443\u043A\u0442\u043E\u0432 \u0438 \u044F\u0433\u043E\u0434. \u041D\u0430\u043F\u0438\u0442\u043A\u0438 \u0433\u043E\u0442\u043E\u0432\u044F\u0442\u0441\u044F \u043D\u0430 \u043E\u0441\u043D\u043E\u0432\u0435 \u043D\u0430\u0442\u0443\u0440\u0430\u043B\u044C\u043D\u043E\u0433\u043E \u043A\u043E\u043C\u043F\u0430\u0443\u043D\u0434\u0430 \u0438 \u0441\u043E\u043A\u0430 \u0444\u0440\u0443\u043A\u0442\u043E\u0432, \u0431\u0435\u0437 \u0438\u0441\u043A\u0443\u0441\u0441\u0442\u0432\u0435\u043D\u043D\u044B\u0445 \u043F\u043E\u0434\u0441\u043B\u0430\u0441\u0442\u0438\u0442\u0435\u043B\u0435\u0439."
        },
        uz: {
          name: "MONTIS Lemonades",
          tagline: "Meva sharbatli gazlangan limonadlar",
          description: "MONTIS Lemonades \u2014 tabiiy meva va rezavorlar uyg\u2018unligidan ilhomlangan yorqin ta\u2019mli zamonaviy limonadlar. Ichimliklar tabiiy kompaund va meva sharbati asosida, sun\u2019iy shirinlashtiruvchilarsiz tayyorlanadi."
        },
        en: {
          name: "MONTIS Lemonades",
          tagline: "Sparkling lemonades with fruit juice",
          description: "MONTIS Lemonades is a modern line of lemonades with bright fruit flavours inspired by natural fruit and berry pairings. Made with a natural compound and fruit juice, with no artificial sweeteners."
        }
      },
      items: [
        {
          id: "lemon",
          accent: "#e4c93c",
          carbonated: true,
          badge: "soon",
          sugar: "4 \u0433",
          variants: [
            {
              volume: "450 \u043C\u043B",
              image: "/media/products/montis-lemonade-lemon-v2.webp"
            }
          ],
          text: {
            ru: {
              name: "Lemon",
              description: "\u041E\u0441\u0432\u0435\u0436\u0430\u044E\u0449\u0435\u0435 \u0441\u043E\u0447\u0435\u0442\u0430\u043D\u0438\u0435 \u043B\u0438\u043C\u043E\u043D\u0430 \u0438 \u043B\u0430\u0439\u043C\u0430.",
              ingredients: "\u0413\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u043B\u0438\u043C\u043E\u043D\u0430\u0434 \u0441 \u0441\u043E\u043A\u043E\u043C \u043B\u0438\u043C\u043E\u043D\u0430 \u0438 \u043B\u0430\u0439\u043C\u0430."
            },
            uz: {
              name: "Lemon",
              description: "Limon va laymning tetiklashtiruvchi uyg\u2018unligi.",
              ingredients: "Limon va laym sharbatli gazlangan tabiiy limonad."
            },
            en: {
              name: "Lemon",
              description: "A refreshing blend of lemon and lime.",
              ingredients: "Sparkling lemonade with lemon and lime juice."
            }
          },
          gallery: [
            "/media/photos/montis-lemonades-lineup.jpg"
          ]
        },
        {
          id: "strawberry-tangerine",
          accent: "#ef8f2f",
          carbonated: true,
          badge: "soon",
          sugar: "4 \u0433",
          variants: [
            {
              volume: "450 \u043C\u043B",
              image: "/media/products/montis-lemonade-strawberry-v2.webp"
            }
          ],
          text: {
            ru: {
              name: "Strawberry & tangerine",
              description: "\u042F\u0440\u043A\u0438\u0439 \u043B\u0438\u043C\u043E\u043D\u0430\u0434 \u0441 \u0441\u043E\u043A\u043E\u043C \u043A\u043B\u0443\u0431\u043D\u0438\u043A\u0438 \u0438 \u043C\u0430\u043D\u0434\u0430\u0440\u0438\u043D\u0430.",
              ingredients: "\u0413\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u043B\u0438\u043C\u043E\u043D\u0430\u0434 \u0441 \u0441\u043E\u043A\u043E\u043C \u043A\u043B\u0443\u0431\u043D\u0438\u043A\u0438 \u0438 \u043C\u0430\u043D\u0434\u0430\u0440\u0438\u043D\u0430."
            },
            uz: {
              name: "Strawberry & tangerine",
              description: "Qulupnay va mandarin sharbatli yorqin limonad.",
              ingredients: "Qulupnay va mandarin sharbatli gazlangan tabiiy limonad."
            },
            en: {
              name: "Strawberry & tangerine",
              description: "A bright lemonade with strawberry and tangerine juice.",
              ingredients: "Sparkling lemonade with strawberry and tangerine juice."
            }
          },
          gallery: [
            "/media/photos/montis-lemonades-lineup.jpg"
          ]
        },
        {
          id: "anor",
          accent: "#7a1e2b",
          carbonated: true,
          badge: "soon",
          sugar: "4 \u0433",
          variants: [
            {
              volume: "450 \u043C\u043B",
              image: "/media/products/montis-lemonade-anor-v2.webp"
            }
          ],
          text: {
            ru: {
              name: "Anor",
              description: "\u041A\u043B\u0430\u0441\u0441\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0433\u0440\u0430\u043D\u0430\u0442\u043E\u0432\u044B\u0439 \u043D\u0430\u043F\u0438\u0442\u043E\u043A.",
              ingredients: "\u0413\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u043B\u0438\u043C\u043E\u043D\u0430\u0434 \u0441 \u0441\u043E\u043A\u043E\u043C \u0433\u0440\u0430\u043D\u0430\u0442\u0430."
            },
            uz: {
              name: "Anor",
              description: "Klassik anor ichimligi.",
              ingredients: "Anor sharbatli gazlangan tabiiy limonad."
            },
            en: {
              name: "Anor",
              description: "A classic pomegranate drink.",
              ingredients: "Sparkling lemonade with pomegranate juice."
            }
          },
          gallery: [
            "/media/photos/montis-lemonades-lineup.jpg"
          ]
        },
        {
          id: "lychee",
          accent: "#e59a9a",
          carbonated: true,
          badge: "soon",
          sugar: "4 \u0433",
          variants: [
            {
              volume: "450 \u043C\u043B",
              image: "/media/products/montis-lemonade-lychee-v2.webp"
            }
          ],
          text: {
            ru: {
              name: "Lychee",
              description: "\u041B\u0438\u043C\u043E\u043D\u0430\u0434 \u0441 \u0441\u043E\u043A\u043E\u043C \u044D\u043A\u0437\u043E\u0442\u0438\u0447\u0435\u0441\u043A\u043E\u0433\u043E \u0444\u0440\u0443\u043A\u0442\u0430 \u043B\u0438\u0447\u0438.",
              ingredients: "\u0413\u0430\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u043B\u0438\u043C\u043E\u043D\u0430\u0434 \u0441 \u0441\u043E\u043A\u043E\u043C \u043B\u0438\u0447\u0438."
            },
            uz: {
              name: "Lychee",
              description: "Ekzotik lichi mevasi sharbatli limonad.",
              ingredients: "Lichi sharbatli gazlangan tabiiy limonad."
            },
            en: {
              name: "Lychee",
              description: "A lemonade with juice of the exotic lychee fruit.",
              ingredients: "Sparkling lemonade with lychee juice."
            }
          },
          gallery: [
            "/media/photos/montis-lemonades-lineup.jpg"
          ]
        }
      ]
    }
  ],
  faq: [
    {
      id: "source",
      text: {
        ru: {
          q: "\u041E\u0442\u043A\u0443\u0434\u0430 \u0431\u0435\u0440\u0451\u0442\u0441\u044F \u0432\u043E\u0434\u0430 MONTIS?",
          a: "\u0418\u0437 \u0430\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u043E\u0439 \u0441\u043A\u0432\u0430\u0436\u0438\u043D\u044B \u0433\u043B\u0443\u0431\u0438\u043D\u043E\u0439 \u0431\u043E\u043B\u0435\u0435 210 \u043C\u0435\u0442\u0440\u043E\u0432 \u0432 \u044D\u043A\u043E\u043B\u043E\u0433\u0438\u0447\u0435\u0441\u043A\u0438 \u0447\u0438\u0441\u0442\u043E\u0439 \u043F\u043E\u0439\u043C\u0435 \u0440\u0435\u043A\u0438 \u0427\u0438\u0440\u0447\u0438\u043A. \u0421\u043A\u0432\u0430\u0436\u0438\u043D\u0430 \u0440\u0430\u0441\u043F\u043E\u043B\u043E\u0436\u0435\u043D\u0430 \u043F\u0440\u044F\u043C\u043E \u043D\u0430 \u0442\u0435\u0440\u0440\u0438\u0442\u043E\u0440\u0438\u0438 \u0437\u0430\u0432\u043E\u0434\u0430."
        },
        uz: {
          q: "MONTIS suvi qayerdan olinadi?",
          a: "Chirchiq daryosi qayirining ekologik toza hududidagi 210 metrdan chuqur artezian quduqdan. Quduq zavod hududida joylashgan."
        },
        en: {
          q: "Where does MONTIS water come from?",
          a: "From an artesian well more than 210 metres deep in the ecologically clean Chirchik River floodplain. The well is located on the plant\u2019s grounds."
        }
      }
    },
    {
      id: "purification",
      text: {
        ru: {
          q: "\u041A\u0430\u043A \u043E\u0447\u0438\u0449\u0430\u0435\u0442\u0441\u044F \u0432\u043E\u0434\u0430?",
          a: "\u0412\u043E\u0434\u0430 \u043F\u0440\u043E\u0445\u043E\u0434\u0438\u0442 4 \u0441\u0442\u0443\u043F\u0435\u043D\u0438: \u0444\u0438\u043B\u044C\u0442\u0440\u0430\u0446\u0438\u044E, \u0423\u0424-\u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0443, \u043E\u0437\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u0438 \u043E\u0441\u043C\u043E\u0441. \u041A\u0430\u0447\u0435\u0441\u0442\u0432\u043E \u0438 \u043C\u0438\u043A\u0440\u043E\u0431\u0438\u043E\u043B\u043E\u0433\u0438\u044E \u043D\u0430 \u0432\u0441\u0435\u0445 \u044D\u0442\u0430\u043F\u0430\u0445 \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u0438\u0440\u0443\u0435\u0442 \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F (\u041E\u0422\u041A)."
        },
        uz: {
          q: "Suv qanday tozalanadi?",
          a: "Suv 4 bosqichdan o\u2018tadi: filtrlash, UB-ishlov, ozonlash va osmos. Sifat va mikrobiologiyani o\u2018z laboratoriyamiz nazorat qiladi."
        },
        en: {
          q: "How is the water purified?",
          a: "It goes through 4 stages: filtration, UV treatment, ozonation and osmosis. Our in-house laboratory checks quality and microbiology at every stage."
        }
      }
    },
    {
      id: "mineralization",
      text: {
        ru: {
          q: "\u041A\u0430\u043A\u0430\u044F \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F \u0443 \u0432\u043E\u0434\u044B MONTIS?",
          a: "\u041E\u0431\u0449\u0430\u044F \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F \u2014 \u043C\u0435\u043D\u0435\u0435 90 \u043C\u0433/\u043B, \u0436\u0451\u0441\u0442\u043A\u043E\u0441\u0442\u044C \u2014 0,1 \u043C\u0433-\u044D\u043A\u0432/\u043B. \u042D\u0442\u043E \u0441\u0442\u043E\u043B\u043E\u0432\u0430\u044F \u0432\u043E\u0434\u0430 \u0434\u043B\u044F \u0435\u0436\u0435\u0434\u043D\u0435\u0432\u043D\u043E\u0433\u043E \u0443\u043F\u043E\u0442\u0440\u0435\u0431\u043B\u0435\u043D\u0438\u044F."
        },
        uz: {
          q: "MONTIS suvining minerallashuvi qanday?",
          a: "Umumiy minerallashuv \u2014 90 mg/l dan kam, qattiqlik \u2014 0,1 mg-ekv/l. Bu kundalik iste\u2019mol uchun osh suvi."
        },
        en: {
          q: "What is the mineralization of MONTIS water?",
          a: "Total mineralization is under 90 mg/L and hardness is 0.1 mEq/L \u2014 table water for everyday drinking."
        }
      }
    },
    {
      id: "formats",
      text: {
        ru: {
          q: "\u0412 \u043A\u0430\u043A\u0438\u0445 \u0444\u043E\u0440\u043C\u0430\u0442\u0430\u0445 \u0432\u044B\u043F\u0443\u0441\u043A\u0430\u0435\u0442\u0441\u044F \u0432\u043E\u0434\u0430?",
          a: "0,5 \u043B (\u0431\u043B\u043E\u043A 12 \u0448\u0442.), 1 \u043B (\u0431\u043B\u043E\u043A 8 \u0448\u0442.) \u0438 1,5 \u043B (\u0431\u043B\u043E\u043A 6 \u0448\u0442.) \u2014 \u0431\u0435\u0437 \u0433\u0430\u0437\u0430 \u0438 \u0441 \u0433\u0430\u0437\u043E\u043C, \u0432 \u041F\u042D\u0422-\u0431\u0443\u0442\u044B\u043B\u043A\u0430\u0445."
        },
        uz: {
          q: "Suv qaysi formatlarda chiqariladi?",
          a: "0,5 l (blokda 12 dona), 1 l (8 dona) va 1,5 l (6 dona) \u2014 gazsiz va gazli, PET idishlarda."
        },
        en: {
          q: "Which formats are available?",
          a: "0.5 L (pack of 12), 1 L (pack of 8) and 1.5 L (pack of 6) \u2014 still and sparkling, in PET bottles."
        }
      }
    },
    {
      id: "certificates",
      text: {
        ru: {
          q: "\u0415\u0441\u0442\u044C \u043B\u0438 \u0441\u0435\u0440\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u044B?",
          a: "\u0414\u0430: \u0441\u0435\u0440\u0442\u0438\u0444\u0438\u043A\u0430\u0442 HALAL \u0438 \u0441\u0430\u043D\u0438\u0442\u0430\u0440\u043D\u043E-\u044D\u043F\u0438\u0434\u0435\u043C\u0438\u043E\u043B\u043E\u0433\u0438\u0447\u0435\u0441\u043A\u043E\u0435 \u0437\u0430\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435. \u041F\u0440\u043E\u0434\u0443\u043A\u0446\u0438\u044F \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 UzTR:861-032:2019 \u0438 O\u2018zDST 950:2011. \u0414\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u044B \u2014 \u043D\u0430 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \xAB\u041A\u0430\u0447\u0435\u0441\u0442\u0432\u043E\xBB."
        },
        uz: {
          q: "Sertifikatlar bormi?",
          a: "Ha: HALAL sertifikati va sanitariya-epidemiologiya xulosasi. Mahsulot UzTR:861-032:2019 va O\u2018zDST 950:2011 talablariga javob beradi."
        },
        en: {
          q: "Do you have certificates?",
          a: "Yes: a HALAL certificate and a sanitary-epidemiological conclusion. Products comply with UzTR:861-032:2019 and O\u2018zDST 950:2011. See the Quality page."
        }
      }
    },
    {
      id: "storage",
      text: {
        ru: {
          q: "\u041A\u0430\u043A \u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0432\u043E\u0434\u0443?",
          a: "\u0412\u0434\u0430\u043B\u0438 \u043E\u0442 \u0441\u043E\u043B\u043D\u0435\u0447\u043D\u044B\u0445 \u043B\u0443\u0447\u0435\u0439 \u0438 \u0432\u043B\u0430\u0433\u0438, \u043F\u0440\u0438 \u0442\u0435\u043C\u043F\u0435\u0440\u0430\u0442\u0443\u0440\u0435 \u043E\u0442 +1 \u0434\u043E +25 \xB0C."
        },
        uz: {
          q: "Suvni qanday saqlash kerak?",
          a: "Quyosh nuri va namlikdan uzoqda, +1 dan +25 \xB0C gacha haroratda."
        },
        en: {
          q: "How should the water be stored?",
          a: "Away from direct sunlight and moisture, at +1 to +25 \xB0C."
        }
      }
    },
    {
      id: "partners",
      text: {
        ru: {
          q: "\u041A\u0430\u043A \u0437\u0430\u043A\u0430\u0437\u0430\u0442\u044C MONTIS \u0434\u043B\u044F \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430, \u043E\u0444\u0438\u0441\u0430 \u0438\u043B\u0438 \u0440\u0435\u0441\u0442\u043E\u0440\u0430\u043D\u0430?",
          a: "\u041F\u043E\u0437\u0432\u043E\u043D\u0438\u0442\u0435 \u043D\u0430\u043C \u0438\u043B\u0438 \u043D\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0432 Telegram \u2014 \u043C\u044B \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u043C \u0441 \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430\u043C\u0438, \u043E\u0444\u0438\u0441\u0430\u043C\u0438, HoReCa \u0438 \u0434\u0438\u0441\u0442\u0440\u0438\u0431\u044C\u044E\u0442\u043E\u0440\u0430\u043C\u0438, \u0432\u043E\u0437\u043C\u043E\u0436\u0435\u043D \u0432\u044B\u043F\u0443\u0441\u043A \u043F\u043E\u0434 \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u043E\u0439 \u0442\u043E\u0440\u0433\u043E\u0432\u043E\u0439 \u043C\u0430\u0440\u043A\u043E\u0439 (\u0421\u0422\u041C)."
        },
        uz: {
          q: "MONTIS ni do\u2018kon, ofis yoki restoran uchun qanday buyurtma qilish mumkin?",
          a: "Bizga qo\u2018ng\u2018iroq qiling yoki Telegram\u2019da yozing \u2014 do\u2018konlar, ofislar, HoReCa va distribyutorlar bilan ishlaymiz, xususiy savdo belgisi (STM) bilan ishlab chiqarish ham mumkin."
        },
        en: {
          q: "How can I order MONTIS for a shop, office or restaurant?",
          a: "Call us or message us on Telegram \u2014 we work with shops, offices, HoReCa and distributors, and can produce private-label (STM) orders."
        }
      }
    }
  ],
  stores: [
    {
      id: "korzinka",
      name: "Korzinka",
      type: "retail",
      url: "",
      address: ""
    },
    {
      id: "makro",
      name: "Makro",
      type: "retail",
      url: "",
      address: ""
    },
    {
      id: "havas",
      name: "Havas",
      type: "retail",
      url: "",
      address: ""
    },
    {
      id: "carrefour",
      name: "Carrefour",
      type: "retail",
      url: "",
      address: ""
    },
    {
      id: "anglesey",
      name: "Anglesey",
      type: "horeca",
      url: "",
      address: ""
    },
    {
      id: "smart-deli",
      name: "Smart Deli",
      type: "retail",
      url: "",
      address: ""
    },
    {
      id: "oqtepa",
      name: "OqTepa",
      type: "horeca",
      url: "",
      address: ""
    },
    {
      id: "uzum-market",
      name: "Uzum Market",
      type: "online",
      url: "",
      address: ""
    },
    {
      id: "lebhar",
      name: "Lebhar",
      type: "horeca",
      url: "",
      address: ""
    },
    {
      id: "beeline-cafe",
      name: "Beeline Cafe",
      type: "horeca",
      url: "",
      address: ""
    },
    {
      id: "yandex-eats",
      name: "Yandex Eats",
      type: "online",
      url: "",
      address: ""
    },
    {
      id: "smartlife",
      name: "SmartLife",
      type: "retail",
      url: "",
      address: ""
    },
    {
      id: "valio",
      name: "Valio",
      type: "retail",
      url: "",
      address: ""
    },
    {
      id: "maroqand",
      name: "Maroqand",
      type: "horeca",
      url: "",
      address: ""
    },
    {
      id: "texnomart",
      name: "Texnomart",
      type: "retail",
      url: "",
      address: ""
    },
    {
      id: "osteria",
      name: "Osteria",
      type: "horeca",
      url: "",
      address: ""
    },
    {
      id: "black-bear",
      name: "Black Bear",
      type: "horeca",
      url: "",
      address: ""
    },
    {
      id: "gorod",
      name: "Gorod",
      type: "retail",
      url: "",
      address: ""
    },
    {
      id: "xiva-cafe",
      name: "Xiva Cafe",
      type: "horeca",
      url: "",
      address: ""
    },
    {
      id: "miraterra",
      name: "Miraterra",
      type: "horeca",
      url: "",
      address: ""
    },
    {
      id: "evos",
      name: "Evos",
      type: "horeca",
      url: "",
      address: ""
    },
    {
      id: "baraka",
      name: "Baraka",
      type: "retail",
      url: "",
      address: ""
    }
  ],
  documents: [
    {
      id: "halal",
      image: "/media/docs/cert-halal.webp",
      file: "",
      text: {
        ru: {
          title: "\u0421\u0435\u0440\u0442\u0438\u0444\u0438\u043A\u0430\u0442 HALAL",
          note: "International Halal Certification, \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u0435\u0442 \u0434\u043E 30.03.2029"
        },
        uz: {
          title: "HALAL sertifikati",
          note: "International Halal Certification, 30.03.2029 gacha amal qiladi"
        },
        en: {
          title: "HALAL certificate",
          note: "International Halal Certification, valid until 30.03.2029"
        }
      }
    },
    {
      id: "sanitary",
      image: "/media/docs/cert-sanitary.webp",
      file: "",
      text: {
        ru: {
          title: "\u0421\u0430\u043D\u0438\u0442\u0430\u0440\u043D\u043E-\u044D\u043F\u0438\u0434\u0435\u043C\u0438\u043E\u043B\u043E\u0433\u0438\u0447\u0435\u0441\u043A\u043E\u0435 \u0437\u0430\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435",
          note: "\u2116 492272, \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u0435\u0442 \u0434\u043E 18.12.2028"
        },
        uz: {
          title: "Sanitariya-epidemiologiya xulosasi",
          note: "\u2116 492272, 18.12.2028 gacha amal qiladi"
        },
        en: {
          title: "Sanitary-epidemiological conclusion",
          note: "No. 492272, valid until 18.12.2028"
        }
      }
    }
  ]
};

// src/content/defaults.ts
var defaultSiteMedia = {
  heroVideo: "/media/montis-hero.mp4",
  heroVideoMobile: "/media/montis-hero-mobile.mp4",
  heroPoster: "/media/mountain-lake-hero.jpg",
  heroDesktopImage: "/media/montis-hero-desktop.jpg",
  heroDesktopTone: "light",
  logo: "/media/logo-montis.png",
  logoIcon: "/media/logo-montis-icon.png",
  sourceVideo: "/media/montis-bottle.mp4",
  sourcePoster: "/media/montis-bottle-poster.jpg",
  sourceMobileImage: "/media/black.png",
  purificationSteps: [
    "/media/filtration.png",
    "/media/uv.png",
    "/media/ozone.png",
    "/media/osmos.png"
  ],
  ctaBackground: "/media/back.png",
  lifestyleMain: "/media/photos/montis-ice.jpg",
  lifestyleSide: "/media/photos/montis-lifestyle.jpg"
};
var bundled = site_default;
var defaultSiteContent = {
  ...bundled,
  catalog: bundled.catalog ?? [],
  faq: bundled.faq ?? [],
  stores: bundled.stores ?? [],
  documents: bundled.documents ?? [],
  media: { ...defaultSiteMedia, ...bundled.media }
};

// server/contentValidation.ts
var LANGUAGES = ["ru", "uz", "en"];
var REQUIRED_SECTIONS = [
  "nav",
  "hero",
  "source",
  "composition",
  "purification",
  "formats",
  "distributors",
  "cta",
  "footer"
];
var isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var isSafeMediaUrl = (value) => typeof value === "string" && value.length < 500 && (/^\/(?!\/)/.test(value) || /^https:\/\//i.test(value));
var isSafeExternalUrl = (value) => typeof value === "string" && (value === "" || /^https:\/\//i.test(value));
var mergeMedia = (value) => {
  if (!isRecord(value)) return defaultSiteMedia;
  const merged = { ...defaultSiteMedia };
  for (const key of Object.keys(defaultSiteMedia)) {
    if (key === "purificationSteps" || key === "heroDesktopTone") continue;
    const candidate = value[key];
    if (isSafeMediaUrl(candidate)) merged[key] = candidate;
    else if (candidate === "" && (key === "lifestyleMain" || key === "lifestyleSide" || key === "heroDesktopImage")) merged[key] = "";
  }
  if (value.heroDesktopTone === "light" || value.heroDesktopTone === "dark") merged.heroDesktopTone = value.heroDesktopTone;
  const steps = Array.isArray(value.purificationSteps) ? value.purificationSteps.filter(isSafeMediaUrl) : [];
  merged.purificationSteps = steps.length === 4 ? steps : defaultSiteMedia.purificationSteps;
  return merged;
};
var parseSettings = (value) => {
  const phones = Array.isArray(value.phones) ? value.phones.filter((p) => typeof p === "string") : [];
  const marquee = Array.isArray(value.distributorMarquee) ? value.distributorMarquee.filter(Array.isArray).map((column) => column.filter((name) => typeof name === "string")) : [];
  for (const key of ["mapEmbedUrl", "mapExternalUrl", "instagramUrl", "telegramUrl"]) {
    if (value[key] !== void 0 && !isSafeExternalUrl(value[key])) {
      throw new Error(`\u041F\u043E\u043B\u0435 \xAB${key}\xBB \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u0441\u0441\u044B\u043B\u043A\u043E\u0439 https:// \u0438\u043B\u0438 \u043F\u0443\u0441\u0442\u044B\u043C`);
    }
  }
  const yandexMetrikaId = typeof value.yandexMetrikaId === "string" ? value.yandexMetrikaId.trim() : "";
  if (yandexMetrikaId && !/^\d{5,12}$/.test(yandexMetrikaId)) {
    throw new Error("\u041D\u043E\u043C\u0435\u0440 \u0441\u0447\u0451\u0442\u0447\u0438\u043A\u0430 \u042F\u043D\u0434\u0435\u043A\u0441.\u041C\u0435\u0442\u0440\u0438\u043A\u0438 \u2014 \u0442\u043E\u043B\u044C\u043A\u043E \u0446\u0438\u0444\u0440\u044B, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 12345678");
  }
  const ga4Id = typeof value.ga4Id === "string" ? value.ga4Id.trim().toUpperCase() : "";
  if (ga4Id && !/^G-[A-Z0-9]{4,16}$/.test(ga4Id)) {
    throw new Error("ID Google Analytics 4 \u0434\u043E\u043B\u0436\u0435\u043D \u0432\u044B\u0433\u043B\u044F\u0434\u0435\u0442\u044C \u043A\u0430\u043A G-XXXXXXXXXX");
  }
  const verification = (key, label) => {
    const raw = typeof value[key] === "string" ? value[key].trim() : "";
    const code = (raw.match(/content=["']([^"']+)["']/i)?.[1] ?? raw).trim();
    if (code && !/^[A-Za-z0-9_\-]{6,120}$/.test(code)) throw new Error(`\u041A\u043E\u0434 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u044F ${label}: \u0432\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 content \u0438\u0437 \u043C\u0435\u0442\u0430-\u0442\u0435\u0433\u0430`);
    return code;
  };
  return {
    phones,
    yandexMetrikaId,
    ga4Id,
    googleVerification: verification("googleVerification", "Google"),
    yandexVerification: verification("yandexVerification", "\u042F\u043D\u0434\u0435\u043A\u0441\u0430"),
    bingVerification: verification("bingVerification", "Bing"),
    address: typeof value.address === "string" ? value.address : "",
    mapEmbedUrl: typeof value.mapEmbedUrl === "string" ? value.mapEmbedUrl : "",
    mapExternalUrl: typeof value.mapExternalUrl === "string" ? value.mapExternalUrl : "",
    instagramUrl: typeof value.instagramUrl === "string" ? value.instagramUrl : "",
    telegramUrl: typeof value.telegramUrl === "string" ? value.telegramUrl : "",
    distributorMarquee: marquee
  };
};
var str = (value, max = 4e3) => typeof value === "string" ? value.slice(0, max) : "";
var color = (value, fallback) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : fallback;
var media = (value) => isSafeMediaUrl(value) ? value : "";
var slugify = (value, fallback) => {
  const slug = str(value, 80).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || fallback;
};
var localized = (value, keys) => {
  const source = isRecord(value) ? value : {};
  return Object.fromEntries(
    LANGUAGES.map((lang) => {
      const entry = isRecord(source[lang]) ? source[lang] : {};
      return [lang, Object.fromEntries(keys.map((key) => [key, str(entry[key])]))];
    })
  );
};
var parseItem = (value, index) => {
  const item = isRecord(value) ? value : {};
  const variants = Array.isArray(item.variants) ? item.variants.filter(isRecord) : [];
  const badge = ["new", "soon", "limited"].includes(item.badge) ? item.badge : "";
  return {
    id: slugify(item.id, `item-${index + 1}`),
    accent: color(item.accent, "#2a9fc4"),
    carbonated: Boolean(item.carbonated),
    badge,
    sugar: str(item.sugar, 40),
    variants: variants.slice(0, 12).map((variant) => ({
      volume: str(variant.volume, 40),
      image: media(variant.image),
      ...Number.isFinite(Number(variant.packCount)) && Number(variant.packCount) > 0 ? { packCount: Math.round(Number(variant.packCount)) } : {}
    })),
    ...Array.isArray(item.gallery) ? { gallery: item.gallery.filter(isSafeMediaUrl).slice(0, 6) } : {},
    text: localized(item.text, ["name", "description", "ingredients"])
  };
};
var parseCatalog = (value) => {
  if (!Array.isArray(value)) return defaultSiteContent.catalog;
  const seen = /* @__PURE__ */ new Set();
  return value.filter(isRecord).slice(0, 40).map((line, index) => {
    let slug = slugify(line.slug, `line-${index + 1}`);
    while (seen.has(slug)) slug = `${slug}-${index + 1}`;
    seen.add(slug);
    return {
      slug,
      category: line.category === "drinks" ? "drinks" : "water",
      published: Boolean(line.published),
      accent: color(line.accent, "#1A2B56"),
      surface: color(line.surface, "#f4f1ec"),
      cover: media(line.cover),
      packaging: line.packaging === "can" || line.packaging === "glass" ? line.packaging : "pet",
      text: localized(line.text, ["name", "tagline", "description"]),
      items: (Array.isArray(line.items) ? line.items : []).slice(0, 40).map(parseItem)
    };
  });
};
var parseFaq = (value) => Array.isArray(value) ? value.filter(isRecord).slice(0, 100).map((item, index) => ({
  id: slugify(item.id, `q-${index + 1}`),
  text: localized(item.text, ["q", "a"])
})) : defaultSiteContent.faq;
var parseStores = (value) => Array.isArray(value) ? value.filter(isRecord).slice(0, 300).map((store, index) => {
  const url = str(store.url, 500).trim();
  if (url && !/^https:\/\//i.test(url)) throw new Error(`\u0421\u0441\u044B\u043B\u043A\u0430 \u0442\u043E\u0447\u043A\u0438 \u043F\u0440\u043E\u0434\u0430\u0436 \xAB${str(store.name, 60)}\xBB \u0434\u043E\u043B\u0436\u043D\u0430 \u043D\u0430\u0447\u0438\u043D\u0430\u0442\u044C\u0441\u044F \u0441 https://`);
  return {
    id: slugify(store.id, `store-${index + 1}`),
    name: str(store.name, 120),
    type: store.type === "online" || store.type === "horeca" ? store.type : "retail",
    url,
    address: str(store.address, 300)
  };
}) : defaultSiteContent.stores;
var parseDocuments = (value) => Array.isArray(value) ? value.filter(isRecord).slice(0, 50).map((doc, index) => ({
  id: slugify(doc.id, `doc-${index + 1}`),
  image: media(doc.image),
  file: media(doc.file),
  text: localized(doc.text, ["title", "note"])
})) : defaultSiteContent.documents;
var parseSiteContent = (value) => {
  if (!isRecord(value)) {
    throw new Error("\u041A\u043E\u043D\u0442\u0435\u043D\u0442 \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u043E\u0431\u044A\u0435\u043A\u0442\u043E\u043C");
  }
  if (!isRecord(value.settings)) {
    throw new Error("\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0431\u043B\u043E\u043A settings");
  }
  if (!isRecord(value.translations)) {
    throw new Error("\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0431\u043B\u043E\u043A translations");
  }
  for (const language of LANGUAGES) {
    const bundle = value.translations[language];
    if (!isRecord(bundle)) {
      throw new Error(`\u041E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043F\u0435\u0440\u0435\u0432\u043E\u0434: ${language}`);
    }
    for (const section of REQUIRED_SECTIONS) {
      if (!isRecord(bundle[section])) {
        throw new Error(`\u0412 \u043F\u0435\u0440\u0435\u0432\u043E\u0434\u0435 \xAB${language}\xBB \u043D\u0435\u0442 \u0440\u0430\u0437\u0434\u0435\u043B\u0430 \xAB${section}\xBB`);
      }
    }
  }
  return {
    ...value,
    meta: {
      updatedAt: isRecord(value.meta) && typeof value.meta.updatedAt === "string" ? value.meta.updatedAt : (/* @__PURE__ */ new Date(0)).toISOString(),
      migrations: isRecord(value.meta) && Array.isArray(value.meta.migrations) ? value.meta.migrations.filter((id) => typeof id === "string") : []
    },
    media: mergeMedia(value.media),
    settings: parseSettings(value.settings),
    catalog: parseCatalog(value.catalog),
    faq: parseFaq(value.faq),
    stores: parseStores(value.stores),
    documents: parseDocuments(value.documents)
  };
};

// server/migrationData.ts
var KP_FACTS_OLD_VALUES = {
  "translations.ru.source.text": "\u041C\u044B \u0431\u0435\u0440\u0451\u043C \u0432\u043E\u0434\u0443 \u0442\u0430\u043C, \u0433\u0434\u0435 \u043D\u0438\u0447\u0442\u043E \u043D\u0435 \u0432\u043B\u0438\u044F\u0435\u0442 \u043D\u0430 \u0435\u0451 \u0441\u043E\u0441\u0442\u0430\u0432 \u2014 \u0438\u0437 \u0437\u0430\u0449\u0438\u0449\u0451\u043D\u043D\u043E\u0433\u043E \u0430\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u043E\u0433\u043E \u0433\u043E\u0440\u0438\u0437\u043E\u043D\u0442\u0430 \u043F\u043E\u0434 \u0442\u043E\u043B\u0449\u0435\u0439 \u0433\u043E\u0440\u043D\u044B\u0445 \u043F\u043E\u0440\u043E\u0434.",
  "translations.ru.source.depthMax": 430,
  "translations.ru.source.depthScale": [
    0,
    85,
    170,
    250,
    340,
    400,
    430
  ],
  "translations.ru.source.advantages": [
    {
      "title": "\u0410\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u0438\u0439 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A",
      "text": "\u0412\u043E\u0434\u0430 \u0434\u043E\u0431\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u0441 \u0433\u043B\u0443\u0431\u0438\u043D\u044B 430 \u043C \u0438\u0437 \u0437\u0430\u0449\u0438\u0449\u0451\u043D\u043D\u043E\u0433\u043E \u0433\u043E\u0440\u0438\u0437\u043E\u043D\u0442\u0430."
    },
    {
      "title": "\u0423\u043B\u044C\u0442\u0440\u0430\u043B\u0451\u0433\u043A\u0430\u044F \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F",
      "text": "\u0414\u043E 0,2 \u0433/\u043B \u2014 \u0438\u0434\u0435\u0430\u043B\u044C\u043D\u0430 \u0434\u043B\u044F \u0435\u0436\u0435\u0434\u043D\u0435\u0432\u043D\u043E\u0433\u043E \u0443\u043F\u043E\u0442\u0440\u0435\u0431\u043B\u0435\u043D\u0438\u044F."
    },
    {
      "title": "\u041F\u0440\u0438\u0440\u043E\u0434\u043D\u044B\u0439 \u0431\u0430\u043B\u0430\u043D\u0441",
      "text": "\u041E\u043F\u0442\u0438\u043C\u0430\u043B\u044C\u043D\u043E\u0435 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435 \u043C\u0438\u043A\u0440\u043E\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u043E\u0432 \u0431\u0435\u0437 \u0438\u0441\u043A\u0443\u0441\u0441\u0442\u0432\u0435\u043D\u043D\u044B\u0445 \u0434\u043E\u0431\u0430\u0432\u043E\u043A."
    },
    {
      "title": "4 \u0441\u0442\u0443\u043F\u0435\u043D\u0438 \u043E\u0447\u0438\u0441\u0442\u043A\u0438",
      "text": "\u0421\u043E\u0432\u0440\u0435\u043C\u0435\u043D\u043D\u044B\u0435 \u0442\u0435\u0445\u043D\u043E\u043B\u043E\u0433\u0438\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u044E\u0442 \u043F\u0440\u0438\u0440\u043E\u0434\u043D\u044B\u0435 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430 \u0432\u043E\u0434\u044B."
    }
  ],
  "translations.ru.composition.text": "MONTIS \u043E\u0431\u043B\u0430\u0434\u0430\u0435\u0442 \u043B\u0451\u0433\u043A\u043E\u0439 \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u0435\u0439 \u0438 \u043E\u043F\u0442\u0438\u043C\u0430\u043B\u044C\u043D\u044B\u043C \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435\u043C \u043C\u0430\u043A\u0440\u043E\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u043E\u0432 \u0434\u043B\u044F \u0435\u0436\u0435\u0434\u043D\u0435\u0432\u043D\u043E\u0433\u043E \u0443\u043F\u043E\u0442\u0440\u0435\u0431\u043B\u0435\u043D\u0438\u044F.",
  "translations.ru.composition.mineralization": "\u0421\u043B\u0430\u0431\u043E\u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u043E\u0432\u0430\u043D\u043D\u0430\u044F \u0432\u043E\u0434\u0430",
  "translations.ru.composition.mineralizationValue": "\u0434\u043E 0,2",
  "translations.ru.composition.mineralizationUnit": "\u0433/\u043B",
  "translations.ru.composition.tableTitle": "\u041E\u0431\u0449\u0430\u044F \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F",
  "translations.uz.source.text": "Biz suvni uning tarkibiga hech narsa ta'sir qilmaydigan joyda \u2014 himoyalangan artezian gorizontidan olamiz.",
  "translations.uz.source.depthMax": 430,
  "translations.uz.source.depthScale": [
    0,
    85,
    170,
    250,
    340,
    400,
    430
  ],
  "translations.uz.source.advantages": [
    {
      "title": "Artezian manba",
      "text": "Suv 430 m chuqurlikdan himoyalangan gorizontdan olinadi."
    },
    {
      "title": "Ultra-yengil minerallashuv",
      "text": "0,2 g/l gacha \u2014 kundalik iste'mol uchun ideal."
    },
    {
      "title": "Tabiiy muvozanat",
      "text": "Mikroelementlarning optimal tarkibi."
    },
    {
      "title": "4 bosqichli tozalash",
      "text": "Zamonaviy texnologiyalar tabiiy xossalarni saqlaydi."
    }
  ],
  "translations.uz.composition.text": "MONTIS yengil minerallashuv va kundalik iste'mol uchun makroelementlarning optimal tarkibiga ega.",
  "translations.uz.composition.mineralization": "Kam mineralizatsiyalangan suv",
  "translations.uz.composition.mineralizationValue": "0,2 gacha",
  "translations.uz.composition.mineralizationUnit": "g/l",
  "translations.uz.composition.tableTitle": "Umumiy minerallashuv",
  "translations.en.source.text": "We draw water where nothing can touch its composition \u2014 from a protected artesian horizon deep beneath the mountain rock.",
  "translations.en.source.depthMax": 430,
  "translations.en.source.depthScale": [
    0,
    85,
    170,
    250,
    340,
    400,
    430
  ],
  "translations.en.source.advantages": [
    {
      "title": "Artesian source",
      "text": "Water is drawn from 430 m deep in a protected horizon."
    },
    {
      "title": "Ultra-light mineralization",
      "text": "Up to 0.2 g/L \u2014 ideal for daily drinking."
    },
    {
      "title": "Natural balance",
      "text": "Optimal trace elements with no artificial additives."
    },
    {
      "title": "4-stage purification",
      "text": "Modern technology preserves the water's natural properties."
    }
  ],
  "translations.en.composition.text": "MONTIS has light mineralization and an optimal amount of macroelements for everyday drinking.",
  "translations.en.composition.mineralization": "Low-mineralized water",
  "translations.en.composition.mineralizationValue": "up to 0.2",
  "translations.en.composition.mineralizationUnit": "g/l",
  "translations.en.composition.tableTitle": "Total mineralization",
  "settings.address": "\u0422\u0430\u0448\u043A\u0435\u043D\u0442, \u0423\u0437\u0431\u0435\u043A\u0438\u0441\u0442\u0430\u043D"
};

// server/contentStore.ts
var ROOT = process.cwd();
var CONTENT_PATH = import_node_path2.default.join(ROOT, "content/site.json");
var BACKUP_DIR = import_node_path2.default.join(ROOT, "content/backups");
var UPLOADS_DIR = import_node_path2.default.join(ROOT, "public/media/uploads");
var MAX_BACKUPS = 30;
var cache = null;
var listBackups = async () => {
  try {
    const files = await import_promises.default.readdir(BACKUP_DIR);
    return files.filter((name) => name.endsWith(".json")).sort();
  } catch {
    return [];
  }
};
var readJsonFile = async (filePath) => parseSiteContent(JSON.parse(await import_promises.default.readFile(filePath, "utf8")));
var readSiteContent = async () => {
  try {
    const stat = await import_promises.default.stat(CONTENT_PATH);
    if (cache && cache.mtimeMs === stat.mtimeMs) return cache.content;
    const content = await readJsonFile(CONTENT_PATH);
    cache = { mtimeMs: stat.mtimeMs, content };
    return content;
  } catch (error) {
    console.error("[content] site.json \u043D\u0435 \u0447\u0438\u0442\u0430\u0435\u0442\u0441\u044F, \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u043C \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u0443\u044E \u043A\u043E\u043F\u0438\u044E:", error.message);
  }
  const backups = await listBackups();
  for (const name of backups.reverse()) {
    try {
      return await readJsonFile(import_node_path2.default.join(BACKUP_DIR, name));
    } catch {
    }
  }
  return parseSiteContent(defaultSiteContent);
};
var backupCurrent = async () => {
  try {
    await import_promises.default.access(CONTENT_PATH);
  } catch {
    return;
  }
  await import_promises.default.mkdir(BACKUP_DIR, { recursive: true });
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
  await import_promises.default.copyFile(CONTENT_PATH, import_node_path2.default.join(BACKUP_DIR, `site-${stamp}.json`));
  const backups = await listBackups();
  for (const name of backups.slice(0, Math.max(0, backups.length - MAX_BACKUPS))) {
    await import_promises.default.rm(import_node_path2.default.join(BACKUP_DIR, name), { force: true });
  }
};
var writeSiteContent = async (content) => {
  const validated = parseSiteContent(content);
  await import_promises.default.mkdir(import_node_path2.default.dirname(CONTENT_PATH), { recursive: true });
  await backupCurrent();
  const payload = {
    ...validated,
    meta: { ...validated.meta, updatedAt: (/* @__PURE__ */ new Date()).toISOString() }
  };
  const tmpPath = `${CONTENT_PATH}.${process.pid}.${Date.now()}.tmp`;
  await import_promises.default.writeFile(tmpPath, `${JSON.stringify(payload, null, 2)}
`, "utf8");
  await import_promises.default.rename(tmpPath, CONTENT_PATH);
  cache = null;
  return payload;
};
var ensureUploadsDir = async () => {
  await import_promises.default.mkdir(UPLOADS_DIR, { recursive: true });
};
var replaceIf = (target, key, from, to) => {
  if (target && from.includes(target[key])) target[key] = to;
};
var getPath = (obj, path6) => path6.split(".").reduce((acc, key) => acc && typeof acc === "object" ? acc[key] : void 0, obj);
var setPath = (obj, path6, value) => {
  const keys = path6.split(".");
  const last = keys.pop();
  const parent = keys.reduce((acc, key) => acc && typeof acc === "object" ? acc[key] : void 0, obj);
  if (parent && typeof parent === "object") parent[last] = structuredClone(value);
};
var sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
var MIGRATIONS = [
  {
    id: "2026-12-cta-footer-instagram",
    apply: (content) => {
      const { uz, en } = content.translations;
      replaceIf(uz?.cta, "button", ["Yetkazib berishga buyurtma"], "Hamkorlik qilish");
      replaceIf(en?.cta, "button", ["Order delivery"], "Partner with us");
      replaceIf(uz?.footer, "brand", ["Brend haqida"], "Qayerdan sotib olish");
      replaceIf(en?.footer, "brand", ["About brand"], "Where to buy");
      replaceIf(content.settings, "instagramUrl", ["", void 0], "https://www.instagram.com/montis_uz/");
    }
  },
  {
    // Факты из презентации бренда (КП): 210 м, пойма Чирчика, минерализация < 90 мг/л,
    // Telegram, адрес; плюс новые модули — каталог (вода + лимонады), FAQ, точки продаж, документы.
    id: "2026-12-kp-facts-catalog",
    apply: (content) => {
      const defaults = defaultSiteContent;
      for (const [path6, oldValue] of Object.entries(KP_FACTS_OLD_VALUES)) {
        if (sameJson(getPath(content, path6), oldValue)) setPath(content, path6, getPath(defaults, path6));
      }
      for (const lang of ["ru", "uz", "en"]) {
        const composition = content.translations[lang]?.composition;
        if (composition && !composition.list) composition.list = structuredClone(defaults.translations[lang].composition.list);
      }
      replaceIf(content.settings, "telegramUrl", ["", void 0], defaults.settings.telegramUrl);
      if (!Array.isArray(content.catalog) || !content.catalog.length) content.catalog = structuredClone(defaults.catalog);
      if (!Array.isArray(content.faq) || !content.faq.length) content.faq = structuredClone(defaults.faq);
      if (!Array.isArray(content.stores) || !content.stores.length) content.stores = structuredClone(defaults.stores);
      if (!Array.isArray(content.documents) || !content.documents.length) content.documents = structuredClone(defaults.documents);
    }
  },
  {
    // Фото из кейса Pickles: обложка воды в каталоге, галереи «без газа / с газом», фото в «Составе».
    // Меняем только то, что ещё стоит по умолчанию — правки из админки не трогаем.
    id: "2026-12-pickles-photos",
    apply: (content) => {
      const defaults = defaultSiteContent;
      for (const lang of ["ru", "uz", "en"]) {
        const composition = content.translations[lang]?.composition;
        if (composition) replaceIf(composition, "bottleImage", ["/media/1.5l.png"], defaults.translations[lang].composition.bottleImage);
      }
      const water = content.catalog?.find((line) => line.slug === "water");
      const defaultWater = defaults.catalog.find((line) => line.slug === "water");
      if (water && defaultWater) {
        replaceIf(water, "cover", ["/media/1.5l.png"], defaultWater.cover);
        for (const item of water.items) {
          const source = defaultWater.items.find((candidate) => candidate.id === item.id);
          if (source?.gallery && !item.gallery?.length) item.gallery = structuredClone(source.gallery);
        }
      }
    }
  },
  {
    // Лимонады (черновик): общий кадр банок из презентации — обложка линейки и галерея вкусов.
    id: "2026-12-lemonades-photo",
    apply: (content) => {
      const defaults = defaultSiteContent;
      const lemonades = content.catalog?.find((line) => line.slug === "lemonades");
      const source = defaults.catalog.find((line) => line.slug === "lemonades");
      if (!lemonades || !source) return;
      replaceIf(lemonades, "cover", ["/media/products/montis-lemonade-lemon.webp"], source.cover);
      for (const item of lemonades.items) {
        const sourceItem = source.items.find((candidate) => candidate.id === item.id);
        if (sourceItem?.gallery && !item.gallery?.length) item.gallery = structuredClone(sourceItem.gallery);
        for (const variant of item.variants) {
          if (!variant.volume) variant.volume = "450 \u043C\u043B";
          const recut = variant.image.match(/^\/media\/products\/montis-lemonade-(anor|lychee|lemon|strawberry)\.webp$/);
          if (recut) variant.image = `/media/products/montis-lemonade-${recut[1]}-v2.webp`;
        }
      }
    }
  }
];
var applyContentMigrations = async () => {
  let content;
  try {
    content = await readJsonFile(CONTENT_PATH);
  } catch {
    return;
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
  console.log(`[content] \u043F\u0440\u0438\u043C\u0435\u043D\u0435\u043D\u044B \u043C\u0438\u0433\u0440\u0430\u0446\u0438\u0438: ${pending.map((m) => m.id).join(", ")}`);
};

// server/routes.ts
var ALLOWED_UPLOADS = {
  ".png": /^image\/png$/,
  ".jpg": /^image\/jpe?g$/,
  ".jpeg": /^image\/jpe?g$/,
  ".webp": /^image\/webp$/,
  ".avif": /^image\/avif$/,
  ".gif": /^image\/gif$/,
  ".mp4": /^video\/mp4$/,
  ".webm": /^video\/webm$/,
  ".pdf": /^application\/pdf$/
};
var upload = (0, import_multer.default)({
  storage: import_multer.default.diskStorage({
    destination: UPLOADS_DIR,
    filename: (_req, file, cb) => {
      const ext = import_node_path3.default.extname(file.originalname).toLowerCase();
      const base = import_node_path3.default.basename(file.originalname, ext).replace(/[^a-zA-Z0-9-_]+/g, "-").slice(0, 48);
      cb(null, `${base || "file"}-${Date.now()}${ext}`);
    }
  }),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = import_node_path3.default.extname(file.originalname).toLowerCase();
    const mime = ALLOWED_UPLOADS[ext];
    cb(null, Boolean(mime && mime.test(file.mimetype)));
  }
});
var createApiRouter = () => {
  const router = (0, import_express.Router)();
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
      res.status(429).json({ error: `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u043D\u043E\u0433\u043E \u043F\u043E\u043F\u044B\u0442\u043E\u043A. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0447\u0435\u0440\u0435\u0437 ${Math.ceil(retryAfter / 60)} \u043C\u0438\u043D.` });
      return;
    }
    const password = String(req.body?.password ?? "");
    if (!verifyPassword(password)) {
      registerFailedLogin(req);
      res.status(401).json({ error: "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043F\u0430\u0440\u043E\u043B\u044C" });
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
      res.status(400).json({ error: "\u0422\u0435\u043A\u0443\u0449\u0438\u0439 \u043F\u0430\u0440\u043E\u043B\u044C \u0443\u043A\u0430\u0437\u0430\u043D \u043D\u0435\u0432\u0435\u0440\u043D\u043E" });
      return;
    }
    if (next.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `\u041D\u043E\u0432\u044B\u0439 \u043F\u0430\u0440\u043E\u043B\u044C \u2014 \u043C\u0438\u043D\u0438\u043C\u0443\u043C ${MIN_PASSWORD_LENGTH} \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432` });
      return;
    }
    try {
      setAdminPassword(next);
    } catch (error) {
      console.error("[auth/password]", error);
      res.status(500).json({ error: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043F\u0430\u0440\u043E\u043B\u044C \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0435" });
      return;
    }
    setSessionCookie(req, res, createSession());
    res.json({ ok: true });
  });
  router.put("/content", requireAuth, async (req, res) => {
    try {
      const saved = await writeSiteContent(req.body);
      res.json(saved);
    } catch (error) {
      const message = error instanceof Error ? error.message : "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u043A\u043E\u043D\u0442\u0435\u043D\u0442\u0430";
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
        if (error instanceof import_multer.default.MulterError) {
          res.status(400).json({
            error: error.code === "LIMIT_FILE_SIZE" ? "\u0424\u0430\u0439\u043B \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439 (\u043C\u0430\u043A\u0441. 25 \u041C\u0411)" : "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430\u044F \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0430"
          });
          return;
        }
        if (error) {
          console.error("[upload]", error);
          res.status(500).json({ error: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0444\u0430\u0439\u043B \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0435" });
          return;
        }
        next();
      });
    },
    (req, res) => {
      if (!req.file) {
        res.status(400).json({ error: "\u0424\u0430\u0439\u043B \u043D\u0435 \u0432\u044B\u0431\u0440\u0430\u043D \u0438\u043B\u0438 \u0444\u043E\u0440\u043C\u0430\u0442 \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442\u0441\u044F (PNG, JPG, WebP, AVIF, GIF, MP4, WebM, PDF)" });
        return;
      }
      res.json({ url: `/media/uploads/${req.file.filename}` });
    }
  );
  return router;
};

// src/content/seo.ts
var LANGUAGES2 = ["ru", "uz", "en"];
var LANGUAGE_PATHS = {
  ru: "/",
  uz: "/uz/",
  en: "/en/"
};
var PRIVACY_PATHS = {
  ru: "/privacy/",
  uz: "/uz/privacy/",
  en: "/en/privacy/"
};
var DEFAULT_SEO = {
  ru: {
    title: "\u041F\u0438\u0442\u044C\u0435\u0432\u0430\u044F \u0432\u043E\u0434\u0430 MONTIS \u2014 \u0430\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u0430\u044F \u0432\u043E\u0434\u0430 210 \u043C | \u0422\u0430\u0448\u043A\u0435\u043D\u0442",
    description: "\u041F\u0438\u0442\u044C\u0435\u0432\u0430\u044F \u0432\u043E\u0434\u0430 MONTIS \u0438\u0437 \u0430\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u043E\u0439 \u0441\u043A\u0432\u0430\u0436\u0438\u043D\u044B 210 \u043C \u0432 \u043F\u043E\u0439\u043C\u0435 \u0427\u0438\u0440\u0447\u0438\u043A\u0430 (\u0422\u0430\u0448\u043A\u0435\u043D\u0442\u0441\u043A\u0430\u044F \u043E\u0431\u043B.). \u0411\u0435\u0437 \u0433\u0430\u0437\u0430 \u0438 \u0441 \u0433\u0430\u0437\u043E\u043C, 0,5 / 1 / 1,5 \u043B, \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F \u043C\u0435\u043D\u0435\u0435 90 \u043C\u0433/\u043B."
  },
  uz: {
    title: "MONTIS ichimlik suvi \u2014 210 m artezian suv | Toshkent",
    description: "MONTIS ichimlik suvi \u2014 Chirchiq qayiridagi 210 m artezian quduqdan (Toshkent vil.). Gazsiz va gazli, 0,5 / 1 / 1,5 l, minerallashuv 90 mg/l dan kam."
  },
  en: {
    title: "MONTIS Drinking Water \u2014 Artesian Water from 210 m | Tashkent",
    description: "MONTIS drinking water from a 210 m artesian well in the Chirchik River floodplain near Tashkent. Still and sparkling, 0.5 / 1 / 1.5 L, minerals under 90 mg/L."
  }
};
var getSeo = (content, lang) => {
  const custom = content.translations[lang]?.seo;
  return {
    title: custom?.title?.trim() || DEFAULT_SEO[lang].title,
    description: custom?.description?.trim() || DEFAULT_SEO[lang].description
  };
};

// src/content/ui.ts
var UI = {
  ru: {
    nav: {
      home: "\u0413\u043B\u0430\u0432\u043D\u0430\u044F",
      products: "\u041F\u0440\u043E\u0434\u0443\u043A\u0446\u0438\u044F",
      source: "\u0418\u0441\u0442\u043E\u0447\u043D\u0438\u043A",
      quality: "\u041A\u0430\u0447\u0435\u0441\u0442\u0432\u043E",
      where: "\u0413\u0434\u0435 \u043A\u0443\u043F\u0438\u0442\u044C",
      whereShort: "\u0413\u0434\u0435 \u043A\u0443\u043F\u0438\u0442\u044C",
      partners: "\u041F\u0430\u0440\u0442\u043D\u0451\u0440\u0430\u043C",
      faq: "\u0412\u043E\u043F\u0440\u043E\u0441\u044B",
      contacts: "\u041A\u043E\u043D\u0442\u0430\u043A\u0442\u044B",
      menu: "\u041C\u0435\u043D\u044E",
      close: "\u0417\u0430\u043A\u0440\u044B\u0442\u044C",
      call: "\u041F\u043E\u0437\u0432\u043E\u043D\u0438\u0442\u044C",
      telegram: "Telegram"
    },
    common: { more: "\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u0435\u0435", allProducts: "\u0412\u0441\u044F \u043F\u0440\u043E\u0434\u0443\u043A\u0446\u0438\u044F", skip: "\u041F\u0440\u043E\u043F\u0443\u0441\u0442\u0438\u0442\u044C", back: "\u041D\u0430\u0437\u0430\u0434", draft: "\u0427\u0435\u0440\u043D\u043E\u0432\u0438\u043A \u2014 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u0432\u0438\u0434\u043D\u0430 \u0442\u043E\u043B\u044C\u043A\u043E \u043F\u043E \u0441\u0441\u044B\u043B\u043A\u0435", demo: "\u0414\u0435\u043C\u043E: \u0432\u0438\u0434\u043D\u044B \u043D\u0435\u043E\u043F\u0443\u0431\u043B\u0438\u043A\u043E\u0432\u0430\u043D\u043D\u044B\u0435 \u043B\u0438\u043D\u0435\u0439\u043A\u0438", demoExit: "\u0412\u044B\u0439\u0442\u0438" },
    badges: { new: "\u041D\u043E\u0432\u0438\u043D\u043A\u0430", soon: "\u0421\u043A\u043E\u0440\u043E \u0432 \u043F\u0440\u043E\u0434\u0430\u0436\u0435", limited: "\u041B\u0438\u043C\u0438\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F \u0441\u0435\u0440\u0438\u044F" },
    catalog: {
      eyebrow: "\u2726 \u041F\u0440\u043E\u0434\u0443\u043A\u0446\u0438\u044F",
      title: "\u0412\u043E\u0434\u0430 \u0438 \u043D\u0430\u043F\u0438\u0442\u043A\u0438\nMONTIS",
      text: "\u0410\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u0430\u044F \u0432\u043E\u0434\u0430 \u0438\u0437 \u0441\u043A\u0432\u0430\u0436\u0438\u043D\u044B \u0433\u043B\u0443\u0431\u0438\u043D\u043E\u0439 \u0431\u043E\u043B\u0435\u0435 210 \u043C\u0435\u0442\u0440\u043E\u0432 \u0438 \u043D\u0430\u043F\u0438\u0442\u043A\u0438 \u043D\u0430 \u0435\u0451 \u043E\u0441\u043D\u043E\u0432\u0435 \u2014 \u0434\u043B\u044F \u0434\u043E\u043C\u0430, \u043E\u0444\u0438\u0441\u0430 \u0438 \u0434\u043E\u0440\u043E\u0433\u0438.",
      all: "\u0412\u0441\u0435",
      water: "\u0412\u043E\u0434\u0430",
      drinks: "\u041D\u0430\u043F\u0438\u0442\u043A\u0438",
      drinksTitle: "\u041D\u0435 \u0442\u043E\u043B\u044C\u043A\u043E \u0432\u043E\u0434\u0430",
      drinksText: "MONTIS \u2014 \u0431\u0440\u0435\u043D\u0434 \u043F\u0438\u0442\u044C\u0435\u0432\u043E\u0439 \u0432\u043E\u0434\u044B \u0438 \u0431\u0435\u0437\u0430\u043B\u043A\u043E\u0433\u043E\u043B\u044C\u043D\u044B\u0445 \u043D\u0430\u043F\u0438\u0442\u043A\u043E\u0432. \u041D\u0430\u043F\u0438\u0442\u043A\u0438 \u0433\u043E\u0442\u043E\u0432\u044F\u0442\u0441\u044F \u043D\u0430 \u043E\u0441\u043D\u043E\u0432\u0435 \u043D\u0430\u0442\u0443\u0440\u0430\u043B\u044C\u043D\u043E\u0433\u043E \u043A\u043E\u043C\u043F\u0430\u0443\u043D\u0434\u0430 \u0438 \u0441\u043E\u043A\u0430 \u0444\u0440\u0443\u043A\u0442\u043E\u0432."
    },
    product: {
      still: "\u0411\u0435\u0437 \u0433\u0430\u0437\u0430",
      sparkling: "\u0421 \u0433\u0430\u0437\u043E\u043C",
      volume: "\u041E\u0431\u044A\u0451\u043C",
      pack: (count) => `\u0431\u043B\u043E\u043A ${count} \u0448\u0442.`,
      ingredients: "\u0421\u043E\u0441\u0442\u0430\u0432",
      sugar: "\u0421\u0430\u0445\u0430\u0440 \u043D\u0430 100 \u043C\u043B",
      sugarFree: "\u0411\u0435\u0437 \u0438\u0441\u043A\u0443\u0441\u0441\u0442\u0432\u0435\u043D\u043D\u044B\u0445 \u043F\u043E\u0434\u0441\u043B\u0430\u0441\u0442\u0438\u0442\u0435\u043B\u0435\u0439",
      composition: "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u0438 \u0432\u043E\u0434\u044B",
      whereToBuy: "\u0413\u0434\u0435 \u043A\u0443\u043F\u0438\u0442\u044C",
      other: "\u0414\u0440\u0443\u0433\u0430\u044F \u043F\u0440\u043E\u0434\u0443\u043A\u0446\u0438\u044F",
      packaging: { pet: "\u041F\u042D\u0422-\u0431\u0443\u0442\u044B\u043B\u043A\u0430", can: "\u0411\u0430\u043D\u043A\u0430", glass: "\u0421\u0442\u0435\u043A\u043B\u043E" },
      prevFlavor: "\u041F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u0439 \u0432\u043A\u0443\u0441",
      nextFlavor: "\u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0438\u0439 \u0432\u043A\u0443\u0441",
      swipeHint: "\u041B\u0438\u0441\u0442\u0430\u0439\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u0441\u043C\u0435\u043D\u0438\u0442\u044C \u0432\u043A\u0443\u0441"
    },
    where: {
      eyebrow: "\u2726 \u0413\u0434\u0435 \u043A\u0443\u043F\u0438\u0442\u044C",
      title: "MONTIS \u0440\u044F\u0434\u043E\u043C\n\u0441 \u0432\u0430\u043C\u0438",
      text: "\u041C\u0430\u0433\u0430\u0437\u0438\u043D\u044B, \u0440\u0435\u0441\u0442\u043E\u0440\u0430\u043D\u044B \u0438 \u043A\u043E\u0444\u0435\u0439\u043D\u0438, \u0433\u0434\u0435 \u043C\u043E\u0436\u043D\u043E \u043A\u0443\u043F\u0438\u0442\u044C MONTIS, \u0430 \u0442\u0430\u043A\u0436\u0435 \u043E\u043D\u043B\u0430\u0439\u043D-\u043F\u043B\u043E\u0449\u0430\u0434\u043A\u0438 \u0441 \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u043E\u0439.",
      all: "\u0412\u0441\u0435",
      online: "\u041E\u043D\u043B\u0430\u0439\u043D",
      retail: "\u041C\u0430\u0433\u0430\u0437\u0438\u043D\u044B",
      horeca: "HoReCa",
      map: "\u041A\u0430\u0440\u0442\u0430 \u0442\u043E\u0447\u0435\u043A \u043F\u0440\u043E\u0434\u0430\u0436",
      open: "\u041F\u0435\u0440\u0435\u0439\u0442\u0438",
      empty: "\u0421\u043A\u043E\u0440\u043E \u0437\u0434\u0435\u0441\u044C \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u0441\u043F\u0438\u0441\u043E\u043A \u0442\u043E\u0447\u0435\u043A \u043F\u0440\u043E\u0434\u0430\u0436.",
      partnersCta: "\u0425\u043E\u0442\u0438\u0442\u0435 \u043F\u0440\u043E\u0434\u0430\u0432\u0430\u0442\u044C MONTIS?"
    },
    quality: {
      eyebrow: "\u2726 \u041A\u0430\u0447\u0435\u0441\u0442\u0432\u043E",
      title: "\u041A\u0430\u0447\u0435\u0441\u0442\u0432\u043E\n\u043D\u0430 \u043A\u0430\u0436\u0434\u043E\u043C \u044D\u0442\u0430\u043F\u0435",
      text: "\u041E\u0442 \u0441\u043A\u0432\u0430\u0436\u0438\u043D\u044B \u043D\u0430 \u0442\u0435\u0440\u0440\u0438\u0442\u043E\u0440\u0438\u0438 \u0437\u0430\u0432\u043E\u0434\u0430 \u0434\u043E \u0433\u043E\u0442\u043E\u0432\u043E\u0439 \u0431\u0443\u0442\u044B\u043B\u043A\u0438 \u2014 \u043A\u0430\u0436\u0434\u044B\u0439 \u044D\u0442\u0430\u043F \u043F\u043E\u0434 \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u0435\u043C \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u043E\u0439 \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u0438.",
      sourceTitle: "\u0418\u0441\u0442\u043E\u0447\u043D\u0438\u043A",
      plantTitle: "\u0417\u0430\u0432\u043E\u0434 \u0438 \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F",
      plantText: "\u0417\u0430\u0432\u043E\u0434 \u0437\u0430\u043F\u0443\u0449\u0435\u043D \u0432 2025 \u0433\u043E\u0434\u0443 \u0438 \u043E\u0441\u043D\u0430\u0449\u0451\u043D \u0432\u044B\u0441\u043E\u043A\u043E\u0442\u0435\u0445\u043D\u043E\u043B\u043E\u0433\u0438\u0447\u043D\u044B\u043C \u0435\u0432\u0440\u043E\u043F\u0435\u0439\u0441\u043A\u0438\u043C \u043E\u0431\u043E\u0440\u0443\u0434\u043E\u0432\u0430\u043D\u0438\u0435\u043C. \u041D\u0430 \u043A\u043E\u043C\u043F\u043B\u0435\u043A\u0441\u0435 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442 \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u044F \u043A\u0430\u0447\u0435\u0441\u0442\u0432\u0430 \u0438 \u043C\u0438\u043A\u0440\u043E\u0431\u0438\u043E\u043B\u043E\u0433\u0438\u0438 (\u041E\u0422\u041A), \u043A\u043E\u0442\u043E\u0440\u0430\u044F \u043F\u0440\u043E\u0432\u0435\u0440\u044F\u0435\u0442 \u043F\u0440\u043E\u0434\u0443\u043A\u0442 \u043D\u0430 \u0432\u0441\u0435\u0445 \u0446\u0438\u043A\u043B\u0430\u0445 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u0430.",
      purificationTitle: "4 \u0441\u0442\u0443\u043F\u0435\u043D\u0438 \u043E\u0447\u0438\u0441\u0442\u043A\u0438",
      compositionTitle: "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u0438 \u0432\u043E\u0434\u044B",
      standardsTitle: "\u0421\u0442\u0430\u043D\u0434\u0430\u0440\u0442\u044B",
      standardsText: "\u041F\u0440\u043E\u0434\u0443\u043A\u0446\u0438\u044F \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0442\u0440\u0435\u0431\u043E\u0432\u0430\u043D\u0438\u044F\u043C UzTR:861-032:2019 \u0438 O\u2018zDST 950:2011 \u0438 \u0438\u043C\u0435\u0435\u0442 \u043F\u043E\u043B\u043D\u044B\u0439 \u043F\u0430\u043A\u0435\u0442 \u0440\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0439 \u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u0430\u0446\u0438\u0438.",
      storageTitle: "\u0425\u0440\u0430\u043D\u0435\u043D\u0438\u0435",
      storageText: "\u0425\u0440\u0430\u043D\u0438\u0442\u044C \u0432\u0434\u0430\u043B\u0438 \u043E\u0442 \u0441\u043E\u043B\u043D\u0435\u0447\u043D\u044B\u0445 \u043B\u0443\u0447\u0435\u0439 \u0438 \u0432\u043B\u0430\u0433\u0438 \u043F\u0440\u0438 \u0442\u0435\u043C\u043F\u0435\u0440\u0430\u0442\u0443\u0440\u0435 \u043E\u0442 +1 \u0434\u043E +25 \xB0C.",
      documentsTitle: "\u0421\u0435\u0440\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u044B \u0438 \u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u044B",
      openDocument: "\u041E\u0442\u043A\u0440\u044B\u0442\u044C"
    },
    partners: {
      eyebrow: "\u2726 \u041F\u0430\u0440\u0442\u043D\u0451\u0440\u0430\u043C",
      title: "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u0447\u0435\u0441\u0442\u0432\u043E\n\u0441 MONTIS",
      text: "\u041F\u0440\u0435\u0434\u043B\u0430\u0433\u0430\u0435\u043C \u043F\u043E\u0441\u0442\u0430\u0432\u043A\u0438 \u043A\u0430\u0447\u0435\u0441\u0442\u0432\u0435\u043D\u043D\u043E\u0439 \u0432\u043E\u0434\u044B \u0438 \u043D\u0430\u043F\u0438\u0442\u043A\u043E\u0432 \u0434\u043B\u044F \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u043E\u0432, \u043E\u0444\u0438\u0441\u043E\u0432, HoReCa, \u0434\u0438\u0441\u0442\u0440\u0438\u0431\u044C\u044E\u0442\u043E\u0440\u043E\u0432 \u0438 \u0434\u0440\u0443\u0433\u0438\u0445 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0439.",
      advantagesTitle: "\u041F\u0440\u0435\u0438\u043C\u0443\u0449\u0435\u0441\u0442\u0432\u0430 \u0440\u0430\u0431\u043E\u0442\u044B \u0441 \u043D\u0430\u043C\u0438",
      advantages: [
        "\u0421\u0442\u0430\u0431\u0438\u043B\u044C\u043D\u043E\u0435 \u043A\u0430\u0447\u0435\u0441\u0442\u0432\u043E \u043F\u0440\u043E\u0434\u0443\u043A\u0446\u0438\u0438",
        "\u0423\u0434\u043E\u0431\u043D\u044B\u0435 \u0444\u043E\u0440\u043C\u0430\u0442\u044B \u0443\u043F\u0430\u043A\u043E\u0432\u043A\u0438",
        "\u0421\u0438\u0441\u0442\u0435\u043C\u0430 \u0441\u043A\u0438\u0434\u043E\u043A \u0438 \u0431\u043E\u043D\u0443\u0441\u043E\u0432 \u0434\u043B\u044F \u0434\u0438\u0441\u0442\u0440\u0438\u0431\u044C\u044E\u0442\u043E\u0440\u043E\u0432",
        "\u041C\u0430\u0440\u043A\u0435\u0442\u0438\u043D\u0433\u043E\u0432\u0430\u044F \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0430",
        "\u0421\u0442\u0430\u0431\u0438\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u043F\u043E\u0441\u0442\u0430\u0432\u043E\u043A",
        "\u0420\u0430\u0431\u043E\u0442\u0430 \u043F\u043E \u0421\u0422\u041C \u0438 \u0441\u043F\u0435\u0446\u0438\u0430\u043B\u044C\u043D\u044B\u043C \u0437\u0430\u043A\u0430\u0437\u0430\u043C"
      ],
      capacityTitle: "\u0412\u043E\u0437\u043C\u043E\u0436\u043D\u043E\u0441\u0442\u0438 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u0430",
      capacity: [
        { label: "\u041F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C, \u0431\u0443\u0442\u044B\u043B\u043E\u043A \u0432 \u0447\u0430\u0441", value: "3 000" },
        { label: "\u041F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C, \u0431\u0430\u043D\u043E\u043A \u0432 \u0447\u0430\u0441", value: "2 000 \u2013 4 000" },
        { label: "\u0415\u0436\u0435\u043C\u0435\u0441\u044F\u0447\u043D\u044B\u0439 \u043E\u0431\u044A\u0451\u043C", value: "\u0434\u043E 1 \u043C\u043B\u043D \u0435\u0434\u0438\u043D\u0438\u0446" }
      ],
      formatsTitle: "\u0424\u043E\u0440\u043C\u0430\u0442\u044B \u0438 \u0443\u043F\u0430\u043A\u043E\u0432\u043A\u0430",
      contactTitle: "\u041E\u0431\u0441\u0443\u0434\u0438\u043C \u043F\u043E\u0441\u0442\u0430\u0432\u043A\u0438",
      contactText: "\u041F\u043E\u0437\u0432\u043E\u043D\u0438\u0442\u0435 \u0438\u043B\u0438 \u043D\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u043D\u0430\u043C \u0432 Telegram \u2014 \u043F\u043E\u0434\u0431\u0435\u0440\u0451\u043C \u0444\u043E\u0440\u043C\u0430\u0442 \u0438 \u0443\u0441\u043B\u043E\u0432\u0438\u044F."
    },
    faq: {
      eyebrow: "\u2726 \u0412\u043E\u043F\u0440\u043E\u0441\u044B",
      title: "\u0427\u0430\u0441\u0442\u044B\u0435\n\u0432\u043E\u043F\u0440\u043E\u0441\u044B",
      text: "\u041A\u043E\u0440\u043E\u0442\u043A\u043E \u043E \u0432\u043E\u0434\u0435 MONTIS: \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A, \u043E\u0447\u0438\u0441\u0442\u043A\u0430, \u0441\u043E\u0441\u0442\u0430\u0432, \u0444\u043E\u0440\u043C\u0430\u0442\u044B \u0438 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u0447\u0435\u0441\u0442\u0432\u043E."
    },
    seo: {
      catalog: {
        title: "\u0412\u043E\u0434\u0430 MONTIS 0,5, 1 \u0438 1,5 \u043B \u2014 \u0431\u0435\u0437 \u0433\u0430\u0437\u0430 \u0438 \u0441 \u0433\u0430\u0437\u043E\u043C | \u041F\u0440\u043E\u0434\u0443\u043A\u0446\u0438\u044F",
        description: "\u0412\u043E\u0434\u0430 MONTIS \u0431\u0435\u0437 \u0433\u0430\u0437\u0430 \u0438 \u0441 \u0433\u0430\u0437\u043E\u043C \u0432 \u0444\u043E\u0440\u043C\u0430\u0442\u0430\u0445 0,5 / 1 / 1,5 \u043B \u0438 \u043D\u0430\u043F\u0438\u0442\u043A\u0438 \u043D\u0430 \u0435\u0451 \u043E\u0441\u043D\u043E\u0432\u0435. \u0421\u043E\u0441\u0442\u0430\u0432, \u0444\u043E\u0440\u043C\u0430\u0442\u044B \u0443\u043F\u0430\u043A\u043E\u0432\u043A\u0438 \u0438 \u0433\u0434\u0435 \u043A\u0443\u043F\u0438\u0442\u044C."
      },
      where: {
        title: "\u0413\u0434\u0435 \u043A\u0443\u043F\u0438\u0442\u044C \u0432\u043E\u0434\u0443 MONTIS \u0432 \u0422\u0430\u0448\u043A\u0435\u043D\u0442\u0435 \u2014 \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u044B \u0438 \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u0430",
        description: "\u0421\u0443\u043F\u0435\u0440\u043C\u0430\u0440\u043A\u0435\u0442\u044B, \u0440\u0435\u0441\u0442\u043E\u0440\u0430\u043D\u044B, \u043A\u043E\u0444\u0435\u0439\u043D\u0438 \u0438 \u043E\u043D\u043B\u0430\u0439\u043D-\u043F\u043B\u043E\u0449\u0430\u0434\u043A\u0438, \u0433\u0434\u0435 \u043C\u043E\u0436\u043D\u043E \u043A\u0443\u043F\u0438\u0442\u044C \u0432\u043E\u0434\u0443 MONTIS \u0432 \u0423\u0437\u0431\u0435\u043A\u0438\u0441\u0442\u0430\u043D\u0435."
      },
      quality: {
        title: "\u041A\u0430\u0447\u0435\u0441\u0442\u0432\u043E MONTIS \u2014 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A 210 \u043C, \u043E\u0447\u0438\u0441\u0442\u043A\u0430, \u0441\u0435\u0440\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u044B",
        description: "\u0410\u0440\u0442\u0435\u0437\u0438\u0430\u043D\u0441\u043A\u0430\u044F \u0441\u043A\u0432\u0430\u0436\u0438\u043D\u0430 \u0433\u043B\u0443\u0431\u0438\u043D\u043E\u0439 \u0431\u043E\u043B\u0435\u0435 210 \u043C, 4 \u0441\u0442\u0443\u043F\u0435\u043D\u0438 \u043E\u0447\u0438\u0441\u0442\u043A\u0438, \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F, \u0441\u0435\u0440\u0442\u0438\u0444\u0438\u043A\u0430\u0442 HALAL \u0438 \u0441\u0430\u043D\u0438\u0442\u0430\u0440\u043D\u043E\u0435 \u0437\u0430\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435."
      },
      partners: {
        title: "\u0412\u043E\u0434\u0430 \u043E\u043F\u0442\u043E\u043C \u0434\u043B\u044F \u0431\u0438\u0437\u043D\u0435\u0441\u0430 \u0438 HoReCa \u2014 \u043F\u043E\u0441\u0442\u0430\u0432\u043A\u0438 MONTIS | \u0422\u0430\u0448\u043A\u0435\u043D\u0442",
        description: "\u041F\u0438\u0442\u044C\u0435\u0432\u0430\u044F \u0432\u043E\u0434\u0430 MONTIS \u043E\u043F\u0442\u043E\u043C: \u043F\u043E\u0441\u0442\u0430\u0432\u043A\u0438 \u0434\u043B\u044F \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u043E\u0432, \u043E\u0444\u0438\u0441\u043E\u0432, HoReCa \u0438 \u0434\u0438\u0441\u0442\u0440\u0438\u0431\u044C\u044E\u0442\u043E\u0440\u043E\u0432 \u0432 \u0422\u0430\u0448\u043A\u0435\u043D\u0442\u0435 \u0438 \u0423\u0437\u0431\u0435\u043A\u0438\u0441\u0442\u0430\u043D\u0435. \u0414\u043E 1 \u043C\u043B\u043D \u0435\u0434\u0438\u043D\u0438\u0446 \u0432 \u043C\u0435\u0441\u044F\u0446, \u0440\u0430\u0431\u043E\u0442\u0430 \u043F\u043E \u0421\u0422\u041C."
      },
      faq: {
        title: "\u0412\u043E\u043F\u0440\u043E\u0441\u044B \u043E \u0432\u043E\u0434\u0435 MONTIS \u2014 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A, \u0441\u043E\u0441\u0442\u0430\u0432, \u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435",
        description: "\u041E\u0442\u0432\u0435\u0442\u044B \u043D\u0430 \u0447\u0430\u0441\u0442\u044B\u0435 \u0432\u043E\u043F\u0440\u043E\u0441\u044B \u043E \u0432\u043E\u0434\u0435 MONTIS: \u043E\u0442\u043A\u0443\u0434\u0430 \u0432\u043E\u0434\u0430, \u043A\u0430\u043A \u043E\u0447\u0438\u0449\u0430\u0435\u0442\u0441\u044F, \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F, \u0444\u043E\u0440\u043C\u0430\u0442\u044B, \u0441\u0435\u0440\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u044B \u0438 \u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435."
      }
    }
  },
  uz: {
    nav: {
      home: "Bosh sahifa",
      products: "Mahsulotlar",
      source: "Manba",
      quality: "Sifat",
      where: "Qayerdan sotib olish",
      whereShort: "Sotib olish",
      partners: "Hamkorlarga",
      faq: "Savollar",
      contacts: "Kontaktlar",
      menu: "Menyu",
      close: "Yopish",
      call: "Qo\u2018ng\u2018iroq",
      telegram: "Telegram"
    },
    common: { more: "Batafsil", allProducts: "Barcha mahsulotlar", skip: "O\u2018tkazib yuborish", back: "Orqaga", draft: "Qoralama \u2014 sahifa faqat havola orqali ko\u2018rinadi", demo: "Demo: e\u2019lon qilinmagan liniyalar ko\u2018rinadi", demoExit: "Chiqish" },
    badges: { new: "Yangi", soon: "Tez orada sotuvda", limited: "Cheklangan seriya" },
    catalog: {
      eyebrow: "\u2726 Mahsulotlar",
      title: "MONTIS suvi\nva ichimliklari",
      text: "210 metrdan chuqur quduqdan olingan artezian suvi va uning asosidagi ichimliklar \u2014 uy, ofis va yo\u2018l uchun.",
      all: "Barchasi",
      water: "Suv",
      drinks: "Ichimliklar",
      drinksTitle: "Nafaqat suv",
      drinksText: "MONTIS \u2014 ichimlik suvi va alkogolsiz ichimliklar brendi. Ichimliklar tabiiy kompaund va meva sharbati asosida tayyorlanadi."
    },
    product: {
      still: "Gazsiz",
      sparkling: "Gazli",
      volume: "Hajm",
      pack: (count) => `blokda ${count} dona`,
      ingredients: "Tarkibi",
      sugar: "100 ml dagi shakar",
      sugarFree: "Sun\u2019iy shirinlashtiruvchilarsiz",
      composition: "Suv ko\u2018rsatkichlari",
      whereToBuy: "Qayerdan sotib olish",
      other: "Boshqa mahsulotlar",
      packaging: { pet: "PET idish", can: "Banka", glass: "Shisha" },
      prevFlavor: "Oldingi ta\u2019m",
      nextFlavor: "Keyingi ta\u2019m",
      swipeHint: "Ta\u2019mni almashtirish uchun suring"
    },
    where: {
      eyebrow: "\u2726 Qayerdan sotib olish",
      title: "MONTIS\nyoningizda",
      text: "MONTIS sotiladigan do\u2018konlar, restoranlar va kafelar, shuningdek yetkazib berish platformalari.",
      all: "Barchasi",
      online: "Onlayn",
      retail: "Do\u2018konlar",
      horeca: "HoReCa",
      map: "Sotuv nuqtalari xaritasi",
      open: "O\u2018tish",
      empty: "Tez orada bu yerda sotuv nuqtalari ro\u2018yxati paydo bo\u2018ladi.",
      partnersCta: "MONTIS sotmoqchimisiz?"
    },
    quality: {
      eyebrow: "\u2726 Sifat",
      title: "Har bosqichda\nsifat",
      text: "Zavod hududidagi quduqdan tayyor idishgacha \u2014 har bir bosqich o\u2018z laboratoriyamiz nazoratida.",
      sourceTitle: "Manba",
      plantTitle: "Zavod va laboratoriya",
      plantText: "Zavod 2025-yilda ishga tushirilgan va yuqori texnologiyali Yevropa uskunalari bilan jihozlangan. Majmuada sifat va mikrobiologiya nazorati laboratoriyasi ishlaydi va mahsulotni ishlab chiqarishning barcha bosqichlarida tekshiradi.",
      purificationTitle: "4 bosqichli tozalash",
      compositionTitle: "Suv ko\u2018rsatkichlari",
      standardsTitle: "Standartlar",
      standardsText: "Mahsulot UzTR:861-032:2019 va O\u2018zDST 950:2011 talablariga javob beradi va ruxsat beruvchi hujjatlarning to\u2018liq to\u2018plamiga ega.",
      storageTitle: "Saqlash",
      storageText: "Quyosh nuri va namlikdan uzoqda, +1 dan +25 \xB0C gacha haroratda saqlang.",
      documentsTitle: "Sertifikatlar va hujjatlar",
      openDocument: "Ochish"
    },
    partners: {
      eyebrow: "\u2726 Hamkorlarga",
      title: "MONTIS bilan\nhamkorlik",
      text: "Do\u2018konlar, ofislar, HoReCa, distribyutorlar va boshqa tashkilotlar uchun sifatli suv va ichimliklar yetkazib beramiz.",
      advantagesTitle: "Biz bilan ishlash afzalliklari",
      advantages: [
        "Barqaror mahsulot sifati",
        "Qulay qadoqlash formatlari",
        "Distribyutorlar uchun chegirma va bonuslar tizimi",
        "Marketing yordami",
        "Barqaror yetkazib berish",
        "STM va maxsus buyurtmalar bo\u2018yicha ishlash"
      ],
      capacityTitle: "Ishlab chiqarish imkoniyatlari",
      capacity: [
        { label: "Unumdorlik, soatiga idish", value: "3 000" },
        { label: "Unumdorlik, soatiga banka", value: "2 000 \u2013 4 000" },
        { label: "Oylik hajm", value: "1 mln donagacha" }
      ],
      formatsTitle: "Formatlar va qadoqlash",
      contactTitle: "Yetkazib berishni muhokama qilaylik",
      contactText: "Qo\u2018ng\u2018iroq qiling yoki Telegram\u2019da yozing \u2014 format va shartlarni tanlaymiz."
    },
    faq: {
      eyebrow: "\u2726 Savollar",
      title: "Ko\u2018p beriladigan\nsavollar",
      text: "MONTIS suvi haqida qisqacha: manba, tozalash, tarkib, formatlar va hamkorlik."
    },
    seo: {
      catalog: {
        title: "MONTIS suvi 0,5, 1 va 1,5 l \u2014 gazsiz va gazli | Mahsulotlar",
        description: "Gazsiz va gazli MONTIS suvi 0,5 / 1 / 1,5 l formatlarda va uning asosidagi ichimliklar. Tarkibi, qadoqlash va qayerdan sotib olish."
      },
      where: {
        title: "MONTIS suvini Toshkentda qayerdan sotib olish \u2014 do\u2018konlar",
        description: "O\u2018zbekistonda MONTIS suvini sotib olish mumkin bo\u2018lgan supermarketlar, restoranlar, kafelar va onlayn platformalar."
      },
      quality: {
        title: "MONTIS sifati \u2014 210 m manba, tozalash, sertifikatlar",
        description: "210 metrdan chuqur artezian quduq, 4 bosqichli tozalash, o\u2018z laboratoriyamiz, HALAL sertifikati va sanitariya xulosasi."
      },
      partners: {
        title: "Ulgurji ichimlik suvi biznes va HoReCa uchun \u2014 MONTIS",
        description: "Do\u2018konlar, ofislar, HoReCa va distribyutorlar uchun MONTIS suvi va ichimliklari. Oyiga 1 mln donagacha ishlab chiqarish, STM."
      },
      faq: {
        title: "MONTIS suvi haqida savollar \u2014 manba, tarkib, saqlash",
        description: "MONTIS suvi haqida ko\u2018p beriladigan savollarga javoblar: suv qayerdan, qanday tozalanadi, minerallashuv, formatlar va saqlash."
      }
    }
  },
  en: {
    nav: {
      home: "Home",
      products: "Products",
      source: "Source",
      quality: "Quality",
      where: "Where to buy",
      whereShort: "Where to buy",
      partners: "For partners",
      faq: "FAQ",
      contacts: "Contacts",
      menu: "Menu",
      close: "Close",
      call: "Call",
      telegram: "Telegram"
    },
    common: { more: "Learn more", allProducts: "All products", skip: "Skip", back: "Back", draft: "Draft \u2014 this page is only visible via the link", demo: "Demo: unpublished lines are visible", demoExit: "Exit" },
    badges: { new: "New", soon: "Coming soon", limited: "Limited edition" },
    catalog: {
      eyebrow: "\u2726 Products",
      title: "MONTIS water\nand drinks",
      text: "Artesian water from a well over 210 metres deep and drinks made with it \u2014 for home, office and on the go.",
      all: "All",
      water: "Water",
      drinks: "Drinks",
      drinksTitle: "More than water",
      drinksText: "MONTIS is a brand of drinking water and soft drinks. The drinks are made with a natural compound and fruit juice."
    },
    product: {
      still: "Still",
      sparkling: "Sparkling",
      volume: "Size",
      pack: (count) => `pack of ${count}`,
      ingredients: "Ingredients",
      sugar: "Sugar per 100 ml",
      sugarFree: "No artificial sweeteners",
      composition: "Water profile",
      whereToBuy: "Where to buy",
      other: "Other products",
      packaging: { pet: "PET bottle", can: "Can", glass: "Glass" },
      prevFlavor: "Previous flavour",
      nextFlavor: "Next flavour",
      swipeHint: "Swipe to change flavour"
    },
    where: {
      eyebrow: "\u2726 Where to buy",
      title: "MONTIS close\nto you",
      text: "Shops, restaurants and caf\xE9s that sell MONTIS, plus online platforms with delivery.",
      all: "All",
      online: "Online",
      retail: "Shops",
      horeca: "HoReCa",
      map: "Store map",
      open: "Open",
      empty: "The list of stores will appear here soon.",
      partnersCta: "Want to sell MONTIS?"
    },
    quality: {
      eyebrow: "\u2726 Quality",
      title: "Quality\nat every stage",
      text: "From the well on the plant\u2019s grounds to the finished bottle \u2014 every stage is checked by our in-house laboratory.",
      sourceTitle: "Source",
      plantTitle: "Plant and laboratory",
      plantText: "The plant was launched in 2025 and is equipped with high-tech European machinery. An on-site quality and microbiology laboratory checks the product at every production cycle.",
      purificationTitle: "4-stage purification",
      compositionTitle: "Water profile",
      standardsTitle: "Standards",
      standardsText: "Products comply with UzTR:861-032:2019 and O\u2018zDST 950:2011 and have a full set of permits.",
      storageTitle: "Storage",
      storageText: "Store away from direct sunlight and moisture at +1 to +25 \xB0C.",
      documentsTitle: "Certificates and documents",
      openDocument: "Open"
    },
    partners: {
      eyebrow: "\u2726 For partners",
      title: "Partner\nwith MONTIS",
      text: "We supply quality water and drinks to shops, offices, HoReCa, distributors and other organisations.",
      advantagesTitle: "Why work with us",
      advantages: [
        "Consistent product quality",
        "Convenient pack formats",
        "Discounts and bonuses for distributors",
        "Marketing support",
        "Reliable supply",
        "Private label (STM) and special orders"
      ],
      capacityTitle: "Production capacity",
      capacity: [
        { label: "Bottles per hour", value: "3,000" },
        { label: "Cans per hour", value: "2,000 \u2013 4,000" },
        { label: "Monthly volume", value: "up to 1 million units" }
      ],
      formatsTitle: "Formats and packs",
      contactTitle: "Let\u2019s talk supply",
      contactText: "Call us or message us on Telegram \u2014 we\u2019ll find the right format and terms."
    },
    faq: {
      eyebrow: "\u2726 FAQ",
      title: "Frequently asked\nquestions",
      text: "MONTIS water in brief: source, purification, profile, formats and partnership."
    },
    seo: {
      catalog: {
        title: "MONTIS Water 0.5, 1 & 1.5 L \u2014 Still and Sparkling | Products",
        description: "MONTIS still and sparkling water in 0.5 / 1 / 1.5 L and drinks made with it. Ingredients, packs and where to buy."
      },
      where: {
        title: "Where to Buy MONTIS Water in Tashkent \u2014 Shops and Delivery",
        description: "Supermarkets, restaurants, caf\xE9s and online platforms selling MONTIS water in Uzbekistan."
      },
      quality: {
        title: "MONTIS quality \u2014 210 m source, purification, certificates",
        description: "An artesian well over 210 m deep, 4-stage purification, an in-house laboratory, HALAL certificate and sanitary conclusion."
      },
      partners: {
        title: "Wholesale Bottled Water for Business & HoReCa \u2014 MONTIS",
        description: "MONTIS water and drinks for shops, offices, HoReCa and distributors. Up to 1 million units a month, private label available."
      },
      faq: {
        title: "MONTIS water FAQ \u2014 source, profile, storage",
        description: "Answers to common questions about MONTIS water: where it comes from, purification, mineralization, formats, certificates and storage."
      }
    }
  }
};

// src/content/pageSeo.ts
var clip = (text, max = 165) => {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/\s+\S*$/, "")}\u2026`;
};
var findLine = (content, slug) => content.catalog.find((line) => line.slug === slug);
var getPageSeo = (content, route) => {
  if (route.page === "home") return getSeo(content, route.lang);
  if (route.page === "product") {
    const line = findLine(content, route.slug);
    if (line) {
      const text = line.text[route.lang];
      const brand = /montis/i.test(text.name) ? "" : " | MONTIS";
      return { title: `${text.name} \u2014 ${text.tagline}${brand}`, description: clip(text.description) };
    }
    return UI[route.lang].seo.catalog;
  }
  return UI[route.lang].seo[route.page];
};

// src/lib/routes.ts
var PAGE_SEGMENTS = {
  catalog: "products",
  where: "where-to-buy",
  quality: "quality",
  partners: "partners",
  faq: "faq"
};
var SEGMENT_TO_PAGE = Object.fromEntries(Object.entries(PAGE_SEGMENTS).map(([page, segment]) => [segment, page]));
var parseRoute = (pathname) => {
  const parts = pathname.split("/").filter(Boolean);
  let lang = "ru";
  if (parts[0] === "uz" || parts[0] === "en" || parts[0] === "ru") {
    lang = parts.shift();
  }
  if (parts.length === 0) return { lang, page: "home" };
  const page = SEGMENT_TO_PAGE[parts[0]];
  if (!page) return null;
  if (page === "catalog" && parts.length === 2 && /^[a-z0-9-]+$/.test(parts[1])) {
    return { lang, page: "product", slug: parts[1] };
  }
  if (parts.length === 1) return { lang, page };
  return null;
};
var routePath = (route) => {
  const base = LANGUAGE_PATHS[route.lang];
  if (route.page === "home") return base;
  if (route.page === "product") return `${base}${PAGE_SEGMENTS.catalog}/${route.slug}/`;
  return `${base}${PAGE_SEGMENTS[route.page]}/`;
};
var pagePath = (lang, page, slug) => routePath({ lang, page, slug });

// server/seo.ts
var OG_LOCALES = {
  ru: "ru_RU",
  uz: "uz_UZ",
  en: "en_US"
};
var SEO_BLOCK = /<!--\s*seo:start[\s\S]*?-->[\s\S]*?<!--\s*seo:end\s*-->/;
var OG_IMAGE_PATH = "/media/og-image.jpg";
var DEFAULT_SEO_LINE = DEFAULT_SEO.ru.description;
var escapeHtml = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
var safeJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
var oneLine = (value) => value.replace(/\s*\n\s*/g, " ").trim();
var stripStar = (value) => value.replace(/^✦\s*/, "");
var telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, "")}`;
var absolute = (siteUrl, pathOrUrl) => /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : `${siteUrl}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
var buildHead = (content, route, siteUrl, noindex) => {
  const lang = route.lang;
  const { title, description } = getPageSeo(content, route);
  const canonical = `${siteUrl}${routePath(route)}`;
  const productLine = route.page === "product" ? findLine(content, route.slug) : void 0;
  const ogImage = absolute(siteUrl, productLine?.cover || OG_IMAGE_PATH);
  const settings = content.settings;
  const sameAs = [settings.instagramUrl, settings.telegramUrl].filter(Boolean);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "MONTIS",
      url: `${siteUrl}/`,
      logo: absolute(siteUrl, content.media.logo),
      image: ogImage,
      description,
      ...settings.phones.length ? {
        telephone: settings.phones[0],
        contactPoint: settings.phones.map((phone) => ({
          "@type": "ContactPoint",
          telephone: phone.replace(/[^\d+]/g, ""),
          contactType: "customer service",
          areaServed: "UZ",
          availableLanguage: ["Russian", "Uzbek", "English"]
        }))
      } : {},
      alternateName: ["\u041C\u043E\u043D\u0442\u0438\u0441", "Montis", "MONTIS water", "MONTIS suv"],
      foundingDate: "2025",
      slogan: stripStar(content.translations[lang].hero.subtitle ?? ""),
      brand: { "@type": "Brand", name: "MONTIS", logo: absolute(siteUrl, content.media.logo) },
      knowsAbout: ["artesian water", "drinking water", "bottled water", "sparkling water", "lemonade"],
      areaServed: { "@type": "Country", name: "Uzbekistan" },
      address: {
        "@type": "PostalAddress",
        streetAddress: "\u041C\u0421\u0413 \u041C\u0438\u0440\u0430\u0431\u0430\u0434, 27",
        addressLocality: "\u043F\u043E\u0441. \u0411\u043E\u0440\u0434\u043E\u043D\u043A\u0443\u043B\u044C",
        addressRegion: "\u0422\u0430\u0448\u043A\u0435\u043D\u0442\u0441\u043A\u0430\u044F \u043E\u0431\u043B\u0430\u0441\u0442\u044C, \u042E\u043A\u043E\u0440\u0438\u0447\u0438\u0440\u0447\u0438\u043A\u0441\u043A\u0438\u0439 \u0440\u0430\u0439\u043E\u043D",
        addressCountry: "UZ"
      },
      ...sameAs.length ? { sameAs } : {}
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: `${siteUrl}/`,
      name: "MONTIS",
      inLanguage: LANGUAGES2,
      publisher: { "@id": `${siteUrl}/#organization` }
    }
  ];
  const ui = UI[lang];
  if (route.page !== "home") {
    const crumbs = [{ name: ui.nav.home, path: LANGUAGE_PATHS[lang] }];
    if (route.page === "product") crumbs.push({ name: ui.nav.products, path: pagePath(lang, "catalog") });
    crumbs.push({ name: title.split(" \u2014 ")[0].split(" | ")[0], path: routePath(route) });
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: `${siteUrl}${crumb.path}`
      }))
    });
  }
  if (route.page === "faq") {
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: content.faq.filter((item) => item.text[lang].q.trim()).map((item) => ({
        "@type": "Question",
        name: item.text[lang].q,
        acceptedAnswer: { "@type": "Answer", text: item.text[lang].a }
      }))
    });
  }
  const alternates = LANGUAGES2.map(
    (code) => `<link rel="alternate" hreflang="${code}" href="${siteUrl}${routePath({ ...route, lang: code })}" />`
  ).join("\n    ");
  const ogAlternates = LANGUAGES2.filter((code) => code !== lang).map((code) => `<meta property="og:locale:alternate" content="${OG_LOCALES[code]}" />`).join("\n    ");
  const verification = [
    settings.googleVerification && `<meta name="google-site-verification" content="${escapeHtml(settings.googleVerification)}" />`,
    settings.yandexVerification && `<meta name="yandex-verification" content="${escapeHtml(settings.yandexVerification)}" />`,
    settings.bingVerification && `<meta name="msvalidate.01" content="${escapeHtml(settings.bingVerification)}" />`
  ].filter(Boolean).join("\n    ");
  return `<title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    ${verification}
    ${noindex ? '<meta name="robots" content="noindex, follow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />'}
    <link rel="canonical" href="${canonical}" />
    ${alternates}
    <link rel="alternate" hreflang="x-default" href="${siteUrl}${routePath({ ...route, lang: "ru" })}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="MONTIS" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${ogImage}" />
    ${productLine ? "" : '<meta property="og:image:width" content="1200" />\n    <meta property="og:image:height" content="630" />'}
    <meta property="og:image:alt" content="MONTIS" />
    <meta property="og:locale" content="${OG_LOCALES[lang]}" />
    ${ogAlternates}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${ogImage}" />
    <script type="application/ld+json">${safeJson(jsonLd)}</script>`;
};
var buildSnapshot = (content, route) => {
  const lang = route.lang;
  const t = content.translations[lang];
  const s = content.settings;
  const ui = UI[lang];
  const e = (value) => escapeHtml(oneLine(value));
  const profile = t.composition.list?.length ? t.composition.list : Object.values(t.composition.items);
  const lines = content.catalog.filter((line) => line.published);
  const header = `<header>
        <a href="${LANGUAGE_PATHS[lang]}">MONTIS</a>
        <nav>
          <a href="${pagePath(lang, "catalog")}">${e(ui.nav.products)}</a>
          <a href="${pagePath(lang, "quality")}">${e(ui.nav.quality)}</a>
          <a href="${pagePath(lang, "where")}">${e(ui.nav.where)}</a>
          <a href="${pagePath(lang, "partners")}">${e(ui.nav.partners)}</a>
          <a href="${pagePath(lang, "faq")}">${e(ui.nav.faq)}</a>
        </nav>
        <nav>${LANGUAGES2.map((code) => `<a href="${routePath({ ...route, lang: code })}" hreflang="${code}">${code.toUpperCase()}</a>`).join(" ")}</nav>
      </header>`;
  const footer = `<footer id="contact">
        <p>${e(t.footer.desc)}</p>
        <h2>${e(t.footer.contacts)}</h2>
        <ul>
          ${s.phones.filter(Boolean).map((phone) => `<li><a href="${telHref(phone)}">${e(phone)}</a></li>`).join("")}
          <li>${e(s.address)}</li>
        </ul>
        <a href="${PRIVACY_PATHS[lang]}">${e(t.footer.privacy)}</a>
      </footer>`;
  const lineList = (items) => `<ul>${items.map((line) => `<li><a href="${pagePath(lang, "product", line.slug)}">${e(line.text[lang].name)}</a> \u2014 ${e(line.text[lang].tagline)}</li>`).join("")}</ul>`;
  let main = "";
  switch (route.page) {
    case "catalog":
      main = `<h1>${e(ui.catalog.title)}</h1><p>${e(ui.catalog.text)}</p>${lineList(lines)}`;
      break;
    case "product": {
      const line = findLine(content, route.slug);
      if (line) {
        const text = line.text[lang];
        main = `<h1>${e(text.name)}</h1><p>${e(text.tagline)}</p><p>${e(text.description)}</p>
          <ul>${line.items.map((item) => {
          const vols = item.variants.map((v) => v.volume).filter(Boolean).join(", ");
          return `<li><strong>${e(item.text[lang].name)}</strong> \u2014 ${e(item.text[lang].description)} ${e(item.text[lang].ingredients)}${vols ? ` (${e(vols)})` : ""}${item.sugar ? `. ${e(ui.product.sugar)}: ${e(item.sugar)}` : ""}</li>`;
        }).join("")}</ul>
          ${line.category === "water" ? `<h2>${e(ui.product.composition)}</h2><ul>${profile.map((m) => `<li>${e(m.desc)}: ${e(m.value)}</li>`).join("")}</ul>` : ""}
          <a href="${pagePath(lang, "where")}">${e(ui.product.whereToBuy)}</a>`;
      }
      break;
    }
    case "where":
      main = `<h1>${e(ui.where.title)}</h1><p>${e(ui.where.text)}</p>
        <ul>${content.stores.filter((st) => st.name).map((st) => `<li>${e(st.name)} \u2014 ${e(ui.where[st.type])}${st.address ? `, ${e(st.address)}` : ""}</li>`).join("")}</ul>`;
      break;
    case "quality":
      main = `<h1>${e(ui.quality.title)}</h1><p>${e(ui.quality.text)}</p>
        <h2>${e(ui.quality.sourceTitle)}</h2><p>${e(t.source.text)}</p>
        <h2>${e(ui.quality.plantTitle)}</h2><p>${e(ui.quality.plantText)}</p>
        <h2>${e(ui.quality.purificationTitle)}</h2><ol>${t.purification.steps.map((step) => `<li><strong>${e(step.title)}</strong> \u2014 ${e(step.desc)}</li>`).join("")}</ol>
        <h2>${e(ui.quality.compositionTitle)}</h2><ul>${profile.map((m) => `<li>${e(m.desc)}: ${e(m.value)}</li>`).join("")}</ul>
        <h2>${e(ui.quality.standardsTitle)}</h2><p>${e(ui.quality.standardsText)}</p>
        <h2>${e(ui.quality.documentsTitle)}</h2><ul>${content.documents.map((doc) => `<li>${e(doc.text[lang].title)} \u2014 ${e(doc.text[lang].note)}</li>`).join("")}</ul>`;
      break;
    case "partners":
      main = `<h1>${e(ui.partners.title)}</h1><p>${e(ui.partners.text)}</p>
        <h2>${e(ui.partners.advantagesTitle)}</h2><ol>${ui.partners.advantages.map((a) => `<li>${e(a)}</li>`).join("")}</ol>
        <h2>${e(ui.partners.capacityTitle)}</h2><ul>${ui.partners.capacity.map((row) => `<li>${e(row.label)}: ${e(row.value)}</li>`).join("")}</ul>`;
      break;
    case "faq":
      main = `<h1>${e(ui.faq.title)}</h1>${content.faq.filter((item) => item.text[lang].q).map((item) => `<h2>${e(item.text[lang].q)}</h2><p>${e(item.text[lang].a)}</p>`).join("")}`;
      break;
    default:
      main = `<section>
          <p>${e(stripStar(t.hero.eyebrow))}</p>
          <h1>${e(t.hero.title)}</h1>
          <p>${e(t.hero.subtitle)}</p>
        </section>
        <section id="video">
          <h2>${e(t.source.title)}</h2>
          <p>${e(t.source.text)}</p>
          <p>${e(t.source.depthLabel)}: ${t.source.depthMax} ${e(t.source.depthUnit)}</p>
          <ul>${t.source.advantages.map((a) => `<li><strong>${e(a.title)}</strong> \u2014 ${e(a.text)}</li>`).join("")}</ul>
        </section>
        <section id="composition">
          <h2>${e(t.composition.title)}</h2>
          <p>${e(t.composition.text)}</p>
          <ul>${profile.map((m) => `<li>${e(m.desc)}: ${e(m.value)}</li>`).join("")}</ul>
        </section>
        <section id="purification">
          <h2>${e(t.purification.title)}</h2>
          <p>${e(t.purification.text)}</p>
          <ol>${t.purification.steps.map((step) => `<li><strong>${e(step.title)}</strong> \u2014 ${e(step.desc)}</li>`).join("")}</ol>
        </section>
        <section id="formats">
          <h2>${e(t.formats.title)}</h2>
          <p>${e(t.formats.text)}</p>
          ${lineList(lines)}
        </section>
        <section id="distributors">
          <h2>${e(t.distributors.title)}</h2>
          <p>${e(t.distributors.text)}</p>
          <a href="${pagePath(lang, "where")}">${e(ui.nav.where)}</a>
        </section>`;
  }
  return `<div class="seo-snapshot">
      ${header}
      <main>${main}</main>
      ${footer}
    </div>`;
};
var renderPage = ({ template, content, route, siteUrl, noindex = false }) => {
  const lang = route.lang;
  const head = buildHead(content, route, siteUrl, noindex);
  const contentScript = `<script>window.__MONTIS_CONTENT__=${safeJson(content)};window.__MONTIS_LANG__=${safeJson(lang)};</script>`;
  let html = template.replace(/<html([^>]*)\slang="[^"]*"/i, `<html$1 lang="${lang}"`);
  if (SEO_BLOCK.test(html)) {
    html = html.replace(SEO_BLOCK, () => head);
  } else {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, "").replace(/<meta\s+name="description"[^>]*>/i, "").replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, "").replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, "").replace(/<link\s+rel="canonical"[^>]*>/gi, "").replace(/<\/head>/i, () => `${head}
  </head>`);
  }
  html = html.replace(/<\/head>/i, () => `  ${contentScript}
  </head>`);
  if (route.page !== "home") html = html.replace(/<div class="boot"[^>]*>[\s\S]*?<\/div>/, "");
  const snapshot = buildSnapshot(content, route);
  html = html.includes("<!--app-snapshot-->") ? html.replace("<!--app-snapshot-->", () => snapshot) : html.replace(/<div id="root">/i, () => `<div id="root">${snapshot}`);
  return html;
};
var AI_CRAWLERS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Google-Extended",
  "Applebot-Extended",
  "YandexAdditional",
  "Bingbot"
];
var renderRobots = (siteUrl) => [
  "User-agent: *",
  "Allow: /",
  "Disallow: /admin",
  "Disallow: /api/",
  "",
  ...AI_CRAWLERS.flatMap((bot) => [`User-agent: ${bot}`, "Allow: /", "Disallow: /admin", "Disallow: /api/", ""]),
  `Sitemap: ${siteUrl}/sitemap.xml`,
  `# \u041A\u0440\u0430\u0442\u043A\u043E \u043E \u0431\u0440\u0435\u043D\u0434\u0435 \u0434\u043B\u044F \u0418\u0418-\u0430\u0441\u0441\u0438\u0441\u0442\u0435\u043D\u0442\u043E\u0432: ${siteUrl}/llms.txt`,
  ""
].join("\n");
var renderLlms = (content, siteUrl) => {
  const ru = content.translations.ru;
  const ui = UI.ru;
  const s = content.settings;
  const profile = ru.composition.list?.length ? ru.composition.list : [];
  const published = content.catalog.filter((line) => line.published);
  const abs = (p) => `${siteUrl}${p}`;
  const lines = [
    "# MONTIS",
    "",
    `> ${DEFAULT_SEO_LINE}`,
    "",
    "MONTIS (\u041C\u043E\u043D\u0442\u0438\u0441) \u2014 \u0431\u0440\u0435\u043D\u0434 \u043F\u0438\u0442\u044C\u0435\u0432\u043E\u0439 \u0432\u043E\u0434\u044B \u0438 \u0431\u0435\u0437\u0430\u043B\u043A\u043E\u0433\u043E\u043B\u044C\u043D\u044B\u0445 \u043D\u0430\u043F\u0438\u0442\u043A\u043E\u0432 \u0438\u0437 \u0423\u0437\u0431\u0435\u043A\u0438\u0441\u0442\u0430\u043D\u0430. \u0421\u0430\u0439\u0442 \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u043E\u043C, \u0443\u0437\u0431\u0435\u043A\u0441\u043A\u043E\u043C \u0438 \u0430\u043D\u0433\u043B\u0438\u0439\u0441\u043A\u043E\u043C.",
    "",
    "## \u0424\u0430\u043A\u0442\u044B",
    `- ${oneLine(ru.source.text)}`,
    `- ${oneLine(ru.composition.text)}`,
    ...profile.map((row) => `- ${oneLine(row.desc || row.label)}: ${oneLine(row.value)}`),
    "- \u041E\u0447\u0438\u0441\u0442\u043A\u0430: 4 \u0441\u0442\u0443\u043F\u0435\u043D\u0438 \u2014 \u0444\u0438\u043B\u044C\u0442\u0440\u0430\u0446\u0438\u044F, \u0423\u0424-\u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0430, \u043E\u0437\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435, \u043E\u0431\u0440\u0430\u0442\u043D\u044B\u0439 \u043E\u0441\u043C\u043E\u0441.",
    "- \u0417\u0430\u0432\u043E\u0434 \u0437\u0430\u043F\u0443\u0449\u0435\u043D \u0432 2025 \u0433\u043E\u0434\u0443, \u0435\u0432\u0440\u043E\u043F\u0435\u0439\u0441\u043A\u043E\u0435 \u043E\u0431\u043E\u0440\u0443\u0434\u043E\u0432\u0430\u043D\u0438\u0435, \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F (\u041E\u0422\u041A).",
    ...published.flatMap(
      (line) => line.items.map((item) => {
        const volumes = item.variants.map((variant) => variant.volume).filter(Boolean).join(", ");
        return `- ${line.text.ru.name} \u2014 ${item.text.ru.name}${volumes ? ` (${volumes})` : ""}: ${oneLine(item.text.ru.description)}`;
      })
    ),
    "",
    "## \u0421\u0442\u0440\u0430\u043D\u0438\u0446\u044B",
    `- [\u0413\u043B\u0430\u0432\u043D\u0430\u044F](${abs("/")}): \u043E \u0432\u043E\u0434\u0435 MONTIS, \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A, \u0441\u043E\u0441\u0442\u0430\u0432, \u043E\u0447\u0438\u0441\u0442\u043A\u0430, \u0444\u043E\u0440\u043C\u0430\u0442\u044B`,
    `- [${ui.nav.products}](${abs(pagePath("ru", "catalog"))}): \u0432\u0441\u044F \u043F\u0440\u043E\u0434\u0443\u043A\u0446\u0438\u044F`,
    ...published.map((line) => `- [${line.text.ru.name}](${abs(pagePath("ru", "product", line.slug))}): ${oneLine(line.text.ru.tagline)}`),
    `- [${ui.nav.where}](${abs(pagePath("ru", "where"))}): \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u044B, HoReCa \u0438 \u043E\u043D\u043B\u0430\u0439\u043D-\u043F\u043B\u043E\u0449\u0430\u0434\u043A\u0438`,
    `- [${ui.nav.quality}](${abs(pagePath("ru", "quality"))}): \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A, \u043E\u0447\u0438\u0441\u0442\u043A\u0430, \u0441\u0435\u0440\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u044B`,
    `- [${ui.nav.partners}](${abs(pagePath("ru", "partners"))}): \u043F\u043E\u0441\u0442\u0430\u0432\u043A\u0438 \u0434\u043B\u044F \u0431\u0438\u0437\u043D\u0435\u0441\u0430 \u0438 \u0434\u0438\u0441\u0442\u0440\u0438\u0431\u044C\u044E\u0442\u043E\u0440\u043E\u0432`,
    `- [${ui.nav.faq}](${abs(pagePath("ru", "faq"))}): \u0447\u0430\u0441\u0442\u044B\u0435 \u0432\u043E\u043F\u0440\u043E\u0441\u044B`,
    `- [English version](${abs("/en/")}) \xB7 [O\u2018zbekcha](${abs("/uz/")})`,
    "",
    "## \u041A\u043E\u043D\u0442\u0430\u043A\u0442\u044B",
    ...s.phones.filter(Boolean).map((phone) => `- \u0422\u0435\u043B\u0435\u0444\u043E\u043D: ${phone}`),
    ...s.address ? [`- \u0410\u0434\u0440\u0435\u0441: ${oneLine(s.address)}`] : [],
    ...s.telegramUrl ? [`- Telegram: ${s.telegramUrl}`] : [],
    ...s.instagramUrl ? [`- Instagram: ${s.instagramUrl}`] : [],
    ""
  ];
  return lines.join("\n");
};
var renderSitemap = (content, siteUrl) => {
  const lastmod = (content.meta?.updatedAt ?? (/* @__PURE__ */ new Date()).toISOString()).slice(0, 10);
  const routes = [
    { route: { page: "home" }, priority: "1.0", freq: "monthly" },
    { route: { page: "catalog" }, priority: "0.9", freq: "monthly" },
    ...content.catalog.filter((line) => line.published).map((line) => ({ route: { page: "product", slug: line.slug }, priority: "0.9", freq: "monthly" })),
    { route: { page: "where" }, priority: "0.8", freq: "weekly" },
    { route: { page: "quality" }, priority: "0.7", freq: "monthly" },
    { route: { page: "partners" }, priority: "0.7", freq: "monthly" },
    { route: { page: "faq" }, priority: "0.6", freq: "monthly" }
  ];
  const urls = routes.flatMap(
    ({ route, priority, freq }) => LANGUAGES2.map((lang) => {
      const alternates = LANGUAGES2.map(
        (code) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${siteUrl}${routePath({ ...route, lang: code })}"/>`
      ).join("\n");
      return `  <url>
    <loc>${siteUrl}${routePath({ ...route, lang })}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${lang === "ru" ? priority : (Number(priority) - 0.1).toFixed(1)}</priority>
${alternates}
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}${routePath({ ...route, lang: "ru" })}"/>
  </url>`;
    })
  ).join("\n");
  const privacyUrls = LANGUAGES2.map(
    (code) => `  <url>
    <loc>${siteUrl}${PRIVACY_PATHS[code]}</loc>
    <changefreq>yearly</changefreq>
    <priority>0.2</priority>
  </url>`
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
${privacyUrls}
</urlset>
`;
};

// server/indexNow.ts
var import_node_crypto2 = __toESM(require("node:crypto"), 1);
var import_promises2 = __toESM(require("node:fs/promises"), 1);
var import_node_path4 = __toESM(require("node:path"), 1);
var CONTENT_DIR = import_node_path4.default.join(process.cwd(), "content");
var KEY_FILE = import_node_path4.default.join(CONTENT_DIR, "indexnow-key.txt");
var SENT_FILE = import_node_path4.default.join(CONTENT_DIR, "indexnow-sent.txt");
var REVISION_FILE = import_node_path4.default.join(process.cwd(), "REVISION");
var ENDPOINT = "https://api.indexnow.org/indexnow";
var cachedKey = null;
var getIndexNowKey = async () => {
  if (cachedKey) return cachedKey;
  try {
    const stored = (await import_promises2.default.readFile(KEY_FILE, "utf8")).trim();
    if (/^[a-f0-9]{32}$/.test(stored)) return cachedKey = stored;
  } catch {
  }
  const key = import_node_crypto2.default.randomBytes(16).toString("hex");
  await import_promises2.default.mkdir(CONTENT_DIR, { recursive: true });
  await import_promises2.default.writeFile(KEY_FILE, `${key}
`, { encoding: "utf8", mode: 420 });
  return cachedKey = key;
};
var urlsFromSitemap = (sitemapXml) => [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
var notifyIndexNowOnNewRevision = async (siteUrl, getSitemap) => {
  if (process.env.NODE_ENV !== "production" || process.env.INDEXNOW_DISABLED === "1") return;
  if (!/^https:\/\/(?!localhost|127\.)/i.test(siteUrl)) return;
  let revision = "";
  try {
    revision = (await import_promises2.default.readFile(REVISION_FILE, "utf8")).trim();
  } catch {
    return;
  }
  const sent = await import_promises2.default.readFile(SENT_FILE, "utf8").catch(() => "");
  if (sent.trim() === revision) return;
  await import_promises2.default.writeFile(SENT_FILE, `${revision}
`, "utf8");
  const key = await getIndexNowKey();
  const host = new URL(siteUrl).host;
  const urlList = urlsFromSitemap(await getSitemap()).filter((url) => new URL(url).host === host);
  if (!urlList.length) return;
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key, keyLocation: `${siteUrl}/${key}.txt`, urlList }),
      signal: AbortSignal.timeout(15e3)
    });
    console.log(`[indexnow] ${urlList.length} \u0441\u0442\u0440\u0430\u043D\u0438\u0446 \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u043E, \u043E\u0442\u0432\u0435\u0442 ${response.status}`);
  } catch (error) {
    console.error("[indexnow] \u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C:", error.message);
  }
};

// server/privacy.ts
var OPERATOR = {
  ru: {
    name: "\u0418\u043D\u043E\u0441\u0442\u0440\u0430\u043D\u043D\u043E\u0435 \u043F\u0440\u0435\u0434\u043F\u0440\u0438\u044F\u0442\u0438\u0435 \u041E\u041E\u041E \xABSteinbrau\xBB",
    address: "\u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0438\u043A\u0430 \u0423\u0437\u0431\u0435\u043A\u0438\u0441\u0442\u0430\u043D, \u0422\u0430\u0448\u043A\u0435\u043D\u0442\u0441\u043A\u0430\u044F \u043E\u0431\u043B\u0430\u0441\u0442\u044C, \u042E\u043A\u043E\u0440\u0438\u0447\u0438\u0440\u0447\u0438\u043A\u0441\u043A\u0438\u0439 \u0440\u0430\u0439\u043E\u043D, \u043F\u043E\u0441. \u0411\u043E\u0440\u0434\u043E\u043D\u043A\u0443\u043B\u044C, \u041C\u0421\u0413 \u041C\u0438\u0440\u0430\u0431\u0430\u0434, 27"
  },
  uz: {
    name: "\xABSteinbrau\xBB MChJ xorijiy korxonasi",
    address: "O\u2018zbekiston Respublikasi, Toshkent viloyati, Yuqorichirchiq tumani, Bordonko\u2018l QFY, Mirobod MFY, 27"
  },
  en: {
    name: "Foreign Enterprise Steinbrau LLC",
    address: "27 Mirobod, Bordonkul, Yukorichirchik District, Tashkent Region, Republic of Uzbekistan"
  }
};
var INN = "311001070";
var UPDATED = "07.12.2026";
var TEXT = {
  ru: {
    title: "\u041F\u043E\u043B\u0438\u0442\u0438\u043A\u0430 \u043A\u043E\u043D\u0444\u0438\u0434\u0435\u043D\u0446\u0438\u0430\u043B\u044C\u043D\u043E\u0441\u0442\u0438",
    back: "\u2190 \u041D\u0430 \u0433\u043B\u0430\u0432\u043D\u0443\u044E",
    intro: "\u041D\u0430\u0441\u0442\u043E\u044F\u0449\u0430\u044F \u043F\u043E\u043B\u0438\u0442\u0438\u043A\u0430 \u043E\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442, \u043A\u0430\u043A\u0438\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u043E\u0431\u0440\u0430\u0431\u0430\u0442\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u043F\u0440\u0438 \u043F\u043E\u0441\u0435\u0449\u0435\u043D\u0438\u0438 \u0441\u0430\u0439\u0442\u0430 montis-beverages.uz \u0438 \u043A\u0430\u043A \u043E\u043D\u0438 \u0437\u0430\u0449\u0438\u0449\u0430\u044E\u0442\u0441\u044F. \u041F\u043E\u043B\u0438\u0442\u0438\u043A\u0430 \u0441\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u0430 \u0432 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0438\u0438 \u0441 \u0417\u0430\u043A\u043E\u043D\u043E\u043C \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0438\u043A\u0438 \u0423\u0437\u0431\u0435\u043A\u0438\u0441\u0442\u0430\u043D \u043E\u0442 2 \u0438\u044E\u043B\u044F 2019 \u0433\u043E\u0434\u0430 \u2116 \u0417\u0420\u0423-547 \xAB\u041E \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445\xBB.",
    sections: [
      { h: "1. \u041E\u043F\u0435\u0440\u0430\u0442\u043E\u0440", p: ["\u041E\u043F\u0435\u0440\u0430\u0442\u043E\u0440\u043E\u043C \u0434\u0430\u043D\u043D\u044B\u0445 \u044F\u0432\u043B\u044F\u0435\u0442\u0441\u044F {name}, \u0418\u041D\u041D {inn}, \u0430\u0434\u0440\u0435\u0441: {address}."] },
      {
        h: "2. \u041A\u0430\u043A\u0438\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u043C\u044B \u043F\u043E\u043B\u0443\u0447\u0430\u0435\u043C",
        p: [
          "\u041D\u0430 \u0441\u0430\u0439\u0442\u0435 \u043D\u0435\u0442 \u0444\u043E\u0440\u043C \u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0430\u0446\u0438\u0438 \u0438 \u0437\u0430\u043A\u0430\u0437\u043E\u0432 \u2014 \u043C\u044B \u043D\u0435 \u043F\u0440\u043E\u0441\u0438\u043C \u0432\u0432\u043E\u0434\u0438\u0442\u044C \u0438\u043C\u044F, \u0442\u0435\u043B\u0435\u0444\u043E\u043D \u0438\u043B\u0438 e-mail.",
          "\u041F\u0440\u0438 \u043F\u043E\u0441\u0435\u0449\u0435\u043D\u0438\u0438 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438 \u043E\u0431\u0440\u0430\u0431\u0430\u0442\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u0442\u0435\u0445\u043D\u0438\u0447\u0435\u0441\u043A\u0438\u0435 \u0434\u0430\u043D\u043D\u044B\u0435: IP-\u0430\u0434\u0440\u0435\u0441, \u0442\u0438\u043F \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0430 \u0438 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430, \u0430\u0434\u0440\u0435\u0441\u0430 \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0435\u043D\u043D\u044B\u0445 \u0441\u0442\u0440\u0430\u043D\u0438\u0446, \u0434\u0430\u0442\u0430 \u0438 \u0432\u0440\u0435\u043C\u044F \u0432\u0438\u0437\u0438\u0442\u0430. \u041E\u043D\u0438 \u0437\u0430\u043F\u0438\u0441\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u0432 \u0436\u0443\u0440\u043D\u0430\u043B\u044B \u0441\u0435\u0440\u0432\u0435\u0440\u0430 \u0445\u043E\u0441\u0442\u0438\u043D\u0433\u0430.",
          "\u0415\u0441\u043B\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0435 \u0432\u043A\u043B\u044E\u0447\u0435\u043D\u044B \u0441\u0435\u0440\u0432\u0438\u0441\u044B \u0432\u0435\u0431-\u0430\u043D\u0430\u043B\u0438\u0442\u0438\u043A\u0438 (\u042F\u043D\u0434\u0435\u043A\u0441.\u041C\u0435\u0442\u0440\u0438\u043A\u0430, Google Analytics), \u043E\u043D\u0438 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u044E\u0442 \u0444\u0430\u0439\u043B\u044B cookie \u0438 \u0441\u043E\u0431\u0438\u0440\u0430\u044E\u0442 \u043E\u0431\u0435\u0437\u043B\u0438\u0447\u0435\u043D\u043D\u0443\u044E \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0443 \u043F\u043E\u0441\u0435\u0449\u0435\u043D\u0438\u0439: \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u0438 \u043F\u0435\u0440\u0435\u0445\u043E\u0434\u043E\u0432, \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0435\u043D\u043D\u044B\u0435 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B, \u043A\u043B\u0438\u043A\u0438 \u043F\u043E \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0443 \u0438 \u0441\u0441\u044B\u043B\u043A\u0430\u043C.",
          "\u041A\u043E\u0433\u0434\u0430 \u0432\u044B \u0437\u0432\u043E\u043D\u0438\u0442\u0435 \u043F\u043E \u043D\u043E\u043C\u0435\u0440\u0443 \u0441 \u0441\u0430\u0439\u0442\u0430 \u0438\u043B\u0438 \u043F\u0438\u0448\u0435\u0442\u0435 \u043D\u0430\u043C \u0432 \u043C\u0435\u0441\u0441\u0435\u043D\u0434\u0436\u0435\u0440, \u0434\u0430\u043D\u043D\u044B\u0435 \u043E\u0431\u0440\u0430\u0431\u0430\u0442\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u043F\u043E \u043F\u0440\u0430\u0432\u0438\u043B\u0430\u043C \u043E\u043F\u0435\u0440\u0430\u0442\u043E\u0440\u0430 \u0441\u0432\u044F\u0437\u0438 \u0438 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u044E\u0449\u0435\u0433\u043E \u0441\u0435\u0440\u0432\u0438\u0441\u0430."
        ]
      },
      {
        h: "3. \u0417\u0430\u0447\u0435\u043C",
        p: [
          "\u0427\u0442\u043E\u0431\u044B \u0441\u0430\u0439\u0442 \u0440\u0430\u0431\u043E\u0442\u0430\u043B \u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u043E \u0438 \u0431\u0435\u0437\u043E\u043F\u0430\u0441\u043D\u043E (\u0437\u0430\u0449\u0438\u0442\u0430 \u043E\u0442 \u0430\u0442\u0430\u043A, \u0434\u0438\u0430\u0433\u043D\u043E\u0441\u0442\u0438\u043A\u0430 \u043E\u0448\u0438\u0431\u043E\u043A).",
          "\u0427\u0442\u043E\u0431\u044B \u043F\u043E\u043D\u0438\u043C\u0430\u0442\u044C, \u043A\u0430\u043A\u0438\u0435 \u0440\u0430\u0437\u0434\u0435\u043B\u044B \u043F\u043E\u043B\u0435\u0437\u043D\u044B \u043F\u043E\u0441\u0435\u0442\u0438\u0442\u0435\u043B\u044F\u043C, \u0438 \u0443\u043B\u0443\u0447\u0448\u0430\u0442\u044C \u0441\u0430\u0439\u0442."
        ]
      },
      {
        h: "4. Cookie",
        p: [
          "\u0421\u0430\u0439\u0442 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u0442 \u0442\u0435\u0445\u043D\u0438\u0447\u0435\u0441\u043A\u0438\u0435 cookie \u0438 \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E\u0435 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0430 (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, \u0447\u0442\u043E\u0431\u044B \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C \u0437\u0430\u0441\u0442\u0430\u0432\u043A\u0443 \u043F\u043E\u0432\u0442\u043E\u0440\u043D\u043E) \u0438, \u0435\u0441\u043B\u0438 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u044B, cookie \u0441\u0435\u0440\u0432\u0438\u0441\u043E\u0432 \u0430\u043D\u0430\u043B\u0438\u0442\u0438\u043A\u0438. \u041E\u0442\u043A\u043B\u044E\u0447\u0438\u0442\u044C cookie \u043C\u043E\u0436\u043D\u043E \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0430 \u2014 \u043E\u0441\u043D\u043E\u0432\u043D\u044B\u0435 \u0444\u0443\u043D\u043A\u0446\u0438\u0438 \u0441\u0430\u0439\u0442\u0430 \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0442 \u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C."
        ]
      },
      {
        h: "5. \u041F\u0435\u0440\u0435\u0434\u0430\u0447\u0430 \u0442\u0440\u0435\u0442\u044C\u0438\u043C \u043B\u0438\u0446\u0430\u043C",
        p: [
          "\u041C\u044B \u043D\u0435 \u043F\u0440\u043E\u0434\u0430\u0451\u043C \u0438 \u043D\u0435 \u043F\u0435\u0440\u0435\u0434\u0430\u0451\u043C \u0434\u0430\u043D\u043D\u044B\u0435 \u0442\u0440\u0435\u0442\u044C\u0438\u043C \u043B\u0438\u0446\u0430\u043C, \u043A\u0440\u043E\u043C\u0435 \u0441\u043B\u0443\u0447\u0430\u0435\u0432, \u043F\u0440\u0435\u0434\u0443\u0441\u043C\u043E\u0442\u0440\u0435\u043D\u043D\u044B\u0445 \u0437\u0430\u043A\u043E\u043D\u043E\u0434\u0430\u0442\u0435\u043B\u044C\u0441\u0442\u0432\u043E\u043C, \u0430 \u0442\u0430\u043A\u0436\u0435 \u043F\u043E\u0441\u0442\u0430\u0432\u0449\u0438\u043A\u043E\u0432, \u043A\u043E\u0442\u043E\u0440\u044B\u0435 \u043E\u0431\u0435\u0441\u043F\u0435\u0447\u0438\u0432\u0430\u044E\u0442 \u0440\u0430\u0431\u043E\u0442\u0443 \u0441\u0430\u0439\u0442\u0430: \u0445\u043E\u0441\u0442\u0438\u043D\u0433-\u043F\u0440\u043E\u0432\u0430\u0439\u0434\u0435\u0440\u0430, \u0441\u0435\u0440\u0432\u0438\u0441\u043E\u0432 \u0432\u0435\u0431-\u0430\u043D\u0430\u043B\u0438\u0442\u0438\u043A\u0438 \u0438 \u043A\u0430\u0440\u0442. \u042D\u0442\u0438 \u0441\u0435\u0440\u0432\u0438\u0441\u044B \u043E\u0431\u0440\u0430\u0431\u0430\u0442\u044B\u0432\u0430\u044E\u0442 \u0434\u0430\u043D\u043D\u044B\u0435 \u043F\u043E \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u044B\u043C \u043F\u043E\u043B\u0438\u0442\u0438\u043A\u0430\u043C \u043A\u043E\u043D\u0444\u0438\u0434\u0435\u043D\u0446\u0438\u0430\u043B\u044C\u043D\u043E\u0441\u0442\u0438."
        ]
      },
      {
        h: "6. \u0425\u0440\u0430\u043D\u0435\u043D\u0438\u0435 \u0438 \u0437\u0430\u0449\u0438\u0442\u0430",
        p: [
          "\u0421\u0430\u0439\u0442 \u0440\u0430\u0437\u043C\u0435\u0449\u0451\u043D \u0443 \u0445\u043E\u0441\u0442\u0438\u043D\u0433-\u043F\u0440\u043E\u0432\u0430\u0439\u0434\u0435\u0440\u0430 \u0432 \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0438\u043A\u0435 \u0423\u0437\u0431\u0435\u043A\u0438\u0441\u0442\u0430\u043D. \u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435 \u0437\u0430\u0449\u0438\u0449\u0435\u043D\u043E \u043F\u0440\u043E\u0442\u043E\u043A\u043E\u043B\u043E\u043C HTTPS, \u0434\u043E\u0441\u0442\u0443\u043F \u043A \u0443\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u044E \u0441\u0430\u0439\u0442\u043E\u043C \u043E\u0433\u0440\u0430\u043D\u0438\u0447\u0435\u043D \u043F\u0430\u0440\u043E\u043B\u0435\u043C. \u0416\u0443\u0440\u043D\u0430\u043B\u044B \u0441\u0435\u0440\u0432\u0435\u0440\u0430 \u0445\u0440\u0430\u043D\u044F\u0442\u0441\u044F \u043D\u0435 \u0434\u043E\u043B\u044C\u0448\u0435, \u0447\u0435\u043C \u044D\u0442\u043E \u043D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E \u0434\u043B\u044F \u0446\u0435\u043B\u0435\u0439, \u0443\u043A\u0430\u0437\u0430\u043D\u043D\u044B\u0445 \u0432\u044B\u0448\u0435."
        ]
      },
      {
        h: "7. \u0412\u0430\u0448\u0438 \u043F\u0440\u0430\u0432\u0430",
        p: [
          "\u0412\u044B \u0432\u043F\u0440\u0430\u0432\u0435 \u043F\u043E\u043B\u0443\u0447\u0438\u0442\u044C \u0441\u0432\u0435\u0434\u0435\u043D\u0438\u044F \u043E\u0431 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0435 \u0432\u0430\u0448\u0438\u0445 \u0434\u0430\u043D\u043D\u044B\u0445, \u043F\u043E\u0442\u0440\u0435\u0431\u043E\u0432\u0430\u0442\u044C \u0438\u0445 \u0443\u0442\u043E\u0447\u043D\u0435\u043D\u0438\u044F \u0438\u043B\u0438 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0438 \u043E\u0442\u043E\u0437\u0432\u0430\u0442\u044C \u0441\u043E\u0433\u043B\u0430\u0441\u0438\u0435 \u043D\u0430 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0443, \u043E\u0431\u0440\u0430\u0442\u0438\u0432\u0448\u0438\u0441\u044C \u043A \u043D\u0430\u043C \u043F\u043E \u043A\u043E\u043D\u0442\u0430\u043A\u0442\u0430\u043C \u043D\u0438\u0436\u0435."
        ]
      },
      { h: "8. \u0418\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F", p: ["\u041C\u044B \u043C\u043E\u0436\u0435\u043C \u043E\u0431\u043D\u043E\u0432\u043B\u044F\u0442\u044C \u044D\u0442\u0443 \u043F\u043E\u043B\u0438\u0442\u0438\u043A\u0443. \u0410\u043A\u0442\u0443\u0430\u043B\u044C\u043D\u0430\u044F \u0432\u0435\u0440\u0441\u0438\u044F \u0432\u0441\u0435\u0433\u0434\u0430 \u043E\u043F\u0443\u0431\u043B\u0438\u043A\u043E\u0432\u0430\u043D\u0430 \u043D\u0430 \u044D\u0442\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435."] }
    ],
    contacts: "\u041A\u043E\u043D\u0442\u0430\u043A\u0442\u044B",
    inn: "\u0418\u041D\u041D",
    updated: "\u0420\u0435\u0434\u0430\u043A\u0446\u0438\u044F \u043E\u0442"
  },
  uz: {
    title: "Maxfiylik siyosati",
    back: "\u2190 Bosh sahifa",
    intro: "Ushbu siyosat montis-beverages.uz saytiga tashrif buyurilganda qanday ma\u2019lumotlar qayta ishlanishi va ular qanday himoyalanishini tavsiflaydi. Siyosat O\u2018zbekiston Respublikasining 2019-yil 2-iyuldagi O\u2018RQ-547-son \xABShaxsga doir ma\u2019lumotlar to\u2018g\u2018risida\xBBgi Qonuniga muvofiq tuzilgan.",
    sections: [
      { h: "1. Operator", p: ["Ma\u2019lumotlar operatori \u2014 {name}, STIR {inn}, manzil: {address}."] },
      {
        h: "2. Qanday ma\u2019lumotlar olinadi",
        p: [
          "Saytda ro\u2018yxatdan o\u2018tish va buyurtma shakllari yo\u2018q \u2014 biz ism, telefon yoki e-mail kiritishni so\u2018ramaymiz.",
          "Tashrif vaqtida texnik ma\u2019lumotlar avtomatik qayta ishlanadi: IP-manzil, brauzer va qurilma turi, ko\u2018rilgan sahifalar, tashrif sanasi va vaqti. Ular xosting serveri jurnallariga yoziladi.",
          "Agar saytda veb-analitika xizmatlari (Yandex.Metrika, Google Analytics) yoqilgan bo\u2018lsa, ular cookie fayllaridan foydalanadi va tashriflar bo\u2018yicha shaxsiylashtirilmagan statistika yig\u2018adi.",
          "Saytdagi raqamga qo\u2018ng\u2018iroq qilganingizda yoki messenjerda yozganingizda ma\u2019lumotlar aloqa operatori va tegishli xizmat qoidalariga ko\u2018ra qayta ishlanadi."
        ]
      },
      {
        h: "3. Nima uchun",
        p: [
          "Sayt to\u2018g\u2018ri va xavfsiz ishlashi uchun (hujumlardan himoya, xatolarni aniqlash).",
          "Qaysi bo\u2018limlar foydali ekanini tushunish va saytni yaxshilash uchun."
        ]
      },
      {
        h: "4. Cookie",
        p: [
          "Sayt texnik cookie va brauzerning lokal xotirasidan, shuningdek ulangan bo\u2018lsa, analitika xizmatlarining cookie fayllaridan foydalanadi. Cookie\u2019ni brauzer sozlamalarida o\u2018chirish mumkin \u2014 saytning asosiy funksiyalari ishlashda davom etadi."
        ]
      },
      {
        h: "5. Uchinchi shaxslarga berish",
        p: [
          "Biz ma\u2019lumotlarni sotmaymiz va uchinchi shaxslarga bermaymiz, qonunchilikda nazarda tutilgan hollar hamda sayt ishini ta\u2019minlovchi yetkazib beruvchilar (xosting, veb-analitika va xarita xizmatlari) bundan mustasno."
        ]
      },
      {
        h: "6. Saqlash va himoya",
        p: [
          "Sayt O\u2018zbekiston Respublikasidagi xosting provayderida joylashgan. Ulanish HTTPS orqali himoyalangan, saytni boshqarishga kirish parol bilan cheklangan."
        ]
      },
      {
        h: "7. Sizning huquqlaringiz",
        p: [
          "Siz ma\u2019lumotlaringiz qayta ishlanishi haqida ma\u2019lumot olish, ularni aniqlashtirish yoki o\u2018chirishni talab qilish va roziligingizni qaytarib olish huquqiga egasiz \u2014 quyidagi kontaktlar orqali murojaat qiling."
        ]
      },
      { h: "8. O\u2018zgarishlar", p: ["Biz ushbu siyosatni yangilashimiz mumkin. Amaldagi tahriri doimo shu sahifada e\u2019lon qilinadi."] }
    ],
    contacts: "Kontaktlar",
    inn: "STIR",
    updated: "Tahrir sanasi"
  },
  en: {
    title: "Privacy Policy",
    back: "\u2190 Home",
    intro: "This policy explains what data is processed when you visit montis-beverages.uz and how it is protected. It has been prepared in accordance with Law of the Republic of Uzbekistan No. ZRU-547 \u201COn Personal Data\u201D of 2 July 2019.",
    sections: [
      { h: "1. Data controller", p: ["The data controller is {name}, TIN {inn}, address: {address}."] },
      {
        h: "2. What data we receive",
        p: [
          "The website has no registration or order forms \u2014 we do not ask you to enter your name, phone number or e-mail.",
          "Technical data is processed automatically when you visit: IP address, browser and device type, pages viewed, date and time of the visit. It is recorded in the hosting server logs.",
          "If web analytics services (Yandex Metrica, Google Analytics) are enabled, they use cookies to collect anonymised visit statistics.",
          "When you call a number listed on the site or message us, the data is processed under the rules of your carrier and the respective service."
        ]
      },
      {
        h: "3. Why",
        p: ["To keep the website working correctly and securely.", "To understand which sections are useful and improve the website."]
      },
      {
        h: "4. Cookies",
        p: [
          "The website uses technical cookies and browser local storage and, if enabled, analytics cookies. You can disable cookies in your browser settings; the core features of the site will keep working."
        ]
      },
      {
        h: "5. Sharing",
        p: [
          "We do not sell or share data with third parties, except where required by law and with providers that keep the website running (hosting, web analytics and map services), which process data under their own privacy policies."
        ]
      },
      {
        h: "6. Storage and security",
        p: [
          "The website is hosted by a provider in the Republic of Uzbekistan. Connections are protected with HTTPS and access to site management is password-protected."
        ]
      },
      {
        h: "7. Your rights",
        p: [
          "You may request information about the processing of your data, ask for it to be corrected or deleted, and withdraw your consent by contacting us using the details below."
        ]
      },
      { h: "8. Changes", p: ["We may update this policy. The current version is always published on this page."] }
    ],
    contacts: "Contacts",
    inn: "TIN",
    updated: "Version of"
  }
};
var escapeHtml2 = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
var privacyLanguageFromPath = (pathname) => {
  const clean = pathname.replace(/\/+$/, "");
  if (clean === "/privacy") return "ru";
  if (clean === "/uz/privacy") return "uz";
  if (clean === "/en/privacy") return "en";
  return null;
};
var renderPrivacyPage = (content, lang, siteUrl) => {
  const t = TEXT[lang];
  const op = OPERATOR[lang];
  const fill = (text) => escapeHtml2(text).replace("{name}", escapeHtml2(op.name)).replace("{inn}", INN).replace("{address}", escapeHtml2(op.address));
  const phones = content.settings.phones.filter(Boolean);
  const alternates = LANGUAGES2.map(
    (code) => `<link rel="alternate" hreflang="${code}" href="${siteUrl}${PRIVACY_PATHS[code]}" />`
  ).join("\n    ");
  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml2(t.title)} \u2014 MONTIS</title>
    <meta name="description" content="${escapeHtml2(t.title)} MONTIS \u2014 ${escapeHtml2(op.name)}" />
    <link rel="canonical" href="${siteUrl}${PRIVACY_PATHS[lang]}" />
    ${alternates}
    <link rel="icon" type="image/png" href="/media/logo-montis-icon.png" />
    <style>
      :root { color-scheme: light; }
      body { margin: 0; background: #f4f1ec; color: #213033; font: 16px/1.65 "Golos Text Variable", "Golos Text", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
      header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px clamp(16px, 4vw, 48px); border-bottom: 1px solid rgba(33,48,51,.1); }
      header img { height: 32px; width: auto; display: block; }
      nav a { color: #1A2B56; text-decoration: none; font-size: 12px; font-weight: 600; letter-spacing: .18em; text-transform: uppercase; margin-left: 14px; }
      nav a[aria-current="true"] { color: #2a9fc4; }
      main { max-width: 760px; margin: 0 auto; padding: clamp(32px, 6vw, 72px) clamp(16px, 4vw, 32px) 80px; }
      h1 { color: #1A2B56; font-size: clamp(32px, 5vw, 48px); line-height: 1.1; letter-spacing: -.02em; margin: 0 0 24px; font-weight: 500; }
      h2 { color: #1A2B56; font-size: 20px; margin: 36px 0 8px; font-weight: 600; }
      p { margin: 0 0 12px; }
      a { color: #1A2B56; }
      .back { display: inline-block; margin-bottom: 28px; font-size: 14px; text-decoration: none; }
      .card { margin-top: 40px; padding: 20px 24px; border-radius: 20px; background: #fff; border: 1px solid rgba(33,48,51,.08); }
      .muted { color: rgba(33,48,51,.6); font-size: 14px; }
    </style>
  </head>
  <body>
    <header>
      <a href="${LANGUAGE_PATHS[lang]}" aria-label="MONTIS"><img src="${escapeHtml2(content.media.logo)}" alt="MONTIS" /></a>
      <nav>${LANGUAGES2.map(
    (code) => `<a href="${PRIVACY_PATHS[code]}" hreflang="${code}"${code === lang ? ' aria-current="true"' : ""}>${code}</a>`
  ).join("")}</nav>
    </header>
    <main>
      <a class="back" href="${LANGUAGE_PATHS[lang]}">${escapeHtml2(t.back)}</a>
      <h1>${escapeHtml2(t.title)}</h1>
      <p>${fill(t.intro)}</p>
      ${t.sections.map((section) => `<h2>${escapeHtml2(section.h)}</h2>
      ${section.p.map((p) => `<p>${fill(p)}</p>`).join("\n      ")}`).join("\n      ")}
      <div class="card">
        <h2 style="margin-top:0">${escapeHtml2(t.contacts)}</h2>
        <p>${escapeHtml2(op.name)}<br />${escapeHtml2(t.inn)} ${INN}<br />${escapeHtml2(op.address)}</p>
        ${phones.length ? `<p>${phones.map((phone) => `<a href="tel:${phone.replace(/[^\d+]/g, "")}">${escapeHtml2(phone)}</a>`).join("<br />")}</p>` : ""}
        <p class="muted">${escapeHtml2(t.updated)} ${UPDATED}</p>
      </div>
    </main>
  </body>
</html>
`;
};

// server/index.ts
var ROOT2 = process.cwd();
var DIST = import_node_path5.default.join(ROOT2, "dist");
var PORT = Number(process.env.PORT ?? 3e3);
var YEAR = 60 * 60 * 24 * 365;
var WEEK = 60 * 60 * 24 * 7;
var assertProductionBuild = () => {
  const indexHtml = import_node_path5.default.join(DIST, "index.html");
  const assetsDir = import_node_path5.default.join(DIST, "assets");
  if (!import_node_fs2.default.existsSync(indexHtml) || !import_node_fs2.default.existsSync(assetsDir)) {
    throw new Error(
      "dist/ is missing or incomplete. On your computer run: npm run build\nThen upload dist/ (including dist/assets/) to the server."
    );
  }
};
var getSiteUrl = (req) => {
  const fromEnv = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  const proto = req.headers["x-forwarded-proto"]?.split(",")[0]?.trim() || req.protocol;
  return `${proto}://${(req.get("host") ?? "").replace(/^www\./i, "")}`;
};
var startServer = async () => {
  process.env.NODE_ENV ??= "production";
  const isProd = process.env.NODE_ENV === "production";
  assertSecureAdminPassword();
  if (isProd) assertProductionBuild();
  const app = (0, import_express2.default)();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const host = req.get("host") ?? "";
    if (/^www\./i.test(host) && (req.method === "GET" || req.method === "HEAD")) {
      res.redirect(301, `https://${host.replace(/^www\./i, "")}${req.originalUrl}`);
      return;
    }
    next();
  });
  app.use((0, import_cookie_parser.default)());
  app.use(import_express2.default.json({ limit: "4mb" }));
  app.use((_req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "strict-origin-when-cross-origin");
    res.set("X-Frame-Options", "SAMEORIGIN");
    next();
  });
  await ensureUploadsDir();
  await applyContentMigrations().catch((error) => console.error("[content] \u043C\u0438\u0433\u0440\u0430\u0446\u0438\u0438 \u043D\u0435 \u043F\u0440\u0438\u043C\u0435\u043D\u0435\u043D\u044B:", error));
  app.use(
    "/media/uploads",
    import_express2.default.static(import_node_path5.default.join(ROOT2, "public/media/uploads"), {
      maxAge: YEAR * 1e3,
      immutable: true,
      index: false
    })
  );
  app.use(
    "/media",
    import_express2.default.static(import_node_path5.default.join(ROOT2, "public/media"), {
      index: false,
      setHeaders: (res) => {
        res.set("Cache-Control", `public, max-age=${WEEK}, stale-while-revalidate=${WEEK}`);
      }
    })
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
      res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(renderSitemap(content, getSiteUrl(req)));
    } catch (error) {
      next(error);
    }
  });
  const server = import_node_http.default.createServer(app);
  let loadTemplate;
  if (isProd) {
    const templates = /* @__PURE__ */ new Map();
    loadTemplate = async (_url, page) => {
      const file = import_node_path5.default.join(DIST, `${page}.html`);
      const cached = templates.get(file);
      if (cached) return cached;
      const html = await (0, import_promises3.readFile)(file, "utf8");
      templates.set(file, html);
      return html;
    };
    app.get("/index.html", (_req, res) => res.redirect(301, "/"));
    app.use(
      import_express2.default.static(DIST, {
        index: false,
        // главную рендерим сами (SEO), а не отдаём dist/index.html как есть
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${import_node_path5.default.sep}assets${import_node_path5.default.sep}`)) {
            res.set("Cache-Control", `public, max-age=${YEAR}, immutable`);
          } else if (filePath.endsWith("sw.js") || filePath.endsWith(".html")) {
            res.set("Cache-Control", "no-cache");
          }
        }
      })
    );
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      root: ROOT2,
      appType: "custom",
      server: { middlewareMode: true, hmr: { server } }
    });
    app.use(vite.middlewares);
    loadTemplate = async (url, page) => vite.transformIndexHtml(url, await (0, import_promises3.readFile)(import_node_path5.default.join(ROOT2, `${page}.html`), "utf8"));
  }
  app.get(["/admin", "/admin/", "/admin.html"], async (req, res, next) => {
    try {
      const html = await loadTemplate(req.originalUrl, "admin");
      res.status(200).set({
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow"
      }).send(html);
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
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "Content-Language": lang }).send(renderPrivacyPage(content, lang, getSiteUrl(req)));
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
      res.status(404).type("text/plain").send("Asset not found \u2014 upload dist/assets/ from npm run build");
      return;
    }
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
        if (!line || !line.published && !preview) status = 404;
        if (!line || !line.published) noindex = true;
      }
      const route = parsed ?? { lang: "ru", page: "home" };
      const html = renderPage({ template, content, route, siteUrl: getSiteUrl(req), noindex });
      res.status(status).set({
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
        "Content-Language": route.lang
      }).send(html);
    } catch (error) {
      next(error);
    }
  });
  app.use((err, _req, res, _next) => {
    console.error("[server]", err);
    res.status(500).json({ error: "\u0412\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u044F\u044F \u043E\u0448\u0438\u0431\u043A\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430" });
  });
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`MONTIS running at http://localhost:${PORT}`);
    console.log(`Languages: ${Object.values(LANGUAGE_PATHS).join(", ")} \xB7 Admin: /admin`);
    const publicUrl = process.env.SITE_URL?.trim().replace(/\/+$/, "") || "https://montis-beverages.uz";
    setTimeout(() => {
      notifyIndexNowOnNewRevision(publicUrl, async () => renderSitemap(await readSiteContent(), publicUrl)).catch(
        (error) => console.error("[indexnow]", error)
      );
    }, 5e3);
  });
  server.on("error", (err) => {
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
