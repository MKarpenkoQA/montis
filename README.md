# MONTIS — Crystal Pure Artesian Water

Лендинг бренда натуральной артезианской воды MONTIS с мультиязычным контентом (RU / UZ / EN), админ-панелью для редактирования текстов и медиа, и оптимизацией загрузки под мобильные устройства.

## Возможности

- **Публичный сайт** — hero-видео, секции «Источник», «Состав», «Очистка», «Форматы», «Где купить», CTA и футер
- **CMS-админка** (`/admin`) — редактирование контента, настроек и изображений без правок в коде
- **Мультиязычность** — три языка в `content/site.json`
- **Загрузка медиа** — файлы сохраняются в `public/media/uploads/`
- **Адаптивные изображения** — WebP-варианты для ключевых ассетов
- **Прелоадер** — плавная анимация загрузки с предзагрузкой критичных ресурсов
- **Service Worker** — кэширование медиа для повторных визитов

## Стек

| Слой | Технологии |
|------|------------|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Motion |
| Backend | Express, cookie-сессии, multer |
| Контент | JSON (`content/site.json`) |
| Сборка | Vite (два entry: сайт + админка) |

## Требования

- **Node.js** 20+
- **npm** 9+

## Быстрый старт

```bash
# 1. Установить зависимости
npm install

# 2. Создать файл окружения
cp .env.example .env

# 3. Задать пароль админки в .env
# ADMIN_PASSWORD="ваш-надёжный-пароль"

# 4. Запустить dev-сервер (сайт + API + HMR)
npm run dev
```

После запуска:

| URL | Описание |
|-----|----------|
| http://localhost:3000 | Публичный сайт |
| http://localhost:3000/admin | Админ-панель |

## Переменные окружения

Скопируйте `.env.example` в `.env`:

```env
ADMIN_PASSWORD="change-me-in-production"
PORT=3000
```

| Переменная | Описание |
|------------|----------|
| `ADMIN_PASSWORD` | Пароль для входа в `/admin`. В production обязателен и не должен быть дефолтным |
| `PORT` | Порт HTTP-сервера (по умолчанию `3000`) |
| `SITE_URL` | Публичный адрес (`https://montis-beverages.uz`) — для canonical, og:url, hreflang, sitemap |
| `SESSION_SECRET` | Необязательно. Секрет подписи сессий админки; смена разлогинивает всех |

> Файл `.env` не коммитится в git.

## Скрипты

```bash
npm run dev          # Dev: Express + Vite HMR на одном порту
npm run dev:web      # Только Vite (без API), для фронтенд-разработки
npm run build        # Production-сборка в dist/
npm run start        # Запуск production-сервера
npm run preview      # Превью собранного фронтенда
npm run lint         # Проверка TypeScript
npm run generate:images  # Генерация WebP-вариантов (lossy q80) из public/media/
./scripts/encode-hero-video.sh исходник.mov  # hero-видео: 1080p для ПК + вертикальное 720×1080 для телефона
npm run clean        # Удалить dist/
```

## SEO

Node-сервер сам рендерит главную для каждого языка (`server/seo.ts`):

| Адрес | Язык |
|-------|------|
| `/` | русский (основной) |
| `/uz/` | узбекский |
| `/en/` | английский |

В HTML каждой страницы: `lang`, `<title>`, description, canonical, hreflang, Open Graph + картинка
`/media/og-image.jpg` (1200×630), Twitter Card, JSON-LD (Organization, WebSite), скрытый текстовый
снимок страницы для роботов и встроенный контент (`window.__MONTIS_CONTENT__`) — сайт не делает
отдельный запрос к API при загрузке. Также `/robots.txt` и `/sitemap.xml` (генерируются сервером).

Title и description редактируются в админке → раздел **SEO** (для каждого языка). Пустое поле —
текст по умолчанию из `src/content/seo.ts`.

## Админ-панель

1. Откройте `/admin`
2. Войдите с паролем из `ADMIN_PASSWORD`
3. Выберите язык и секцию
4. Отредактируйте тексты, настройки или медиа
5. Нажмите **Сохранить**

### Что можно редактировать

| Раздел | Содержимое |
|--------|------------|
| Hero, Источник, Состав, … | Тексты по языкам |
| Форматы | Тексты + изображения бутылок |
| Медиа | Hero, логотип, видео источника, очистка, CTA |
| Настройки | Телефоны, адрес, карта, Instagram, Telegram |

Загруженные файлы доступны по пути `/media/uploads/…`.

Как устроено хранение:
- контент — `content/site.json`, запись атомарная (временный файл + rename);
- перед каждым сохранением предыдущая версия копируется в `content/backups/` (хранятся 30 последних);
  если `site.json` повреждён, сервер берёт последнюю резервную копию;
- сессии — подписанные cookie (HMAC), работают при нескольких процессах Passenger и после перезапуска;
- вход ограничен: 10 неверных паролей → пауза 15 минут;
- SVG загружать нельзя (может содержать скрипты); разрешены PNG, JPG, WebP, AVIF, GIF, MP4, WebM.

## Production

```bash
npm run build
NODE_ENV=production ADMIN_PASSWORD="ваш-пароль" npm run start
```

Сервер раздаёт:

- статику из `dist/` (сайт и админка)
- API на `/api/*`
- медиа из `public/media/` и `public/media/uploads/`
- контент из `content/site.json`

### Деплой на cPanel / aHOST (статический хостинг)

Ошибки вроде `main.tsx`, пустого MIME type и `404 /media/...` означают, что на хостинг загружен **исходный код**, а не сборка.

```bash
npm run build:cpanel
```

Команда создаёт папку `cpanel-deploy/` — загрузите **её содержимое** в `public_html`:

```
public_html/
├── index.html          ← из сборки (с /assets/main-….js), НЕ /src/main.tsx
├── admin.html
├── .htaccess
├── assets/
├── media/              ← все картинки и видео
└── sw.js
```

**Важно:**
- Не загружайте папки `src/`, `node_modules/`, корневой `package.json`
- В `index.html` на сервере должен быть `<script src="/assets/main-….js">`, а не `main.tsx`
- Папка `media/` обязательна — без неё будут 404 на логотип и hero

На статическом хостинге сайт откроется с контентом из сборки. **CMS (сохранение из админки) не работает** без Node.js — для этого нужен VPS или `npm run start`.

### Деплой с Node.js (полный функционал CMS)

На shared-хостинге (aHOST/cPanel) `npm install` часто падает с:

```text
npm error errno -122
npm error UNKNOWN: unknown error, write
```

**errno -122** — это переполнение дисковой квоты (`EDQUOT`), а не ошибка npm. Полный `npm install` (Vite + React) занимает сотни МБ.

**Что сделать:**

1. **Освободить место** в cPanel → *Disk Usage*: удалите старые zip-архивы, дубликаты `public_html`, лишние `node_modules`, логи.
2. **Собрать проект локально** (на своём Mac), затем загрузить на сервер уже с папкой `dist/`:
   ```bash
   npm install
   npm run build
   ```
3. **На сервере** установить только runtime-зависимости (~30 МБ вместо ~300 МБ):
   ```bash
   npm run install:production
   # то же самое: npm install --omit=dev
   ```
4. Запустить приложение Node.js в cPanel (startup file: `app.cjs`).

**Деплой не трогает данные админки.** `scripts/deploy-cpanel.sh` не перезаписывает на сервере
`content/site.json`, `content/backups/` и `public/media/uploads/`. В пакет кладётся только
`content/site.default.json` — стартовая копия для первого запуска.

Убедитесь, что на сервере:

1. Задан `ADMIN_PASSWORD` (не дефолтный)
2. Папка `content/` доступна для записи (сохранение из админки)
3. Папка `public/media/uploads/` доступна для записи (загрузка файлов)
4. Порт `PORT` проброшен наружу

## Страницы

| Адрес | Страница |
|-------|----------|
| `/` | Главная |
| `/products/` | Каталог (фильтр «Вода / Напитки» появляется, когда есть обе категории) |
| `/products/<slug>/` | Страница линейки: виды/вкусы, объёмы, состав, сахар, упаковка |
| `/where-to-buy/` | Точки продаж с фильтрами Онлайн / Магазины / HoReCa и карта |
| `/quality/` | Источник 210 м, завод и лаборатория, 4 ступени очистки, показатели, документы |
| `/partners/` | Преимущества, мощности, форматы и блоки, контакты |
| `/faq/` | Вопросы и ответы (+ разметка FAQPage) |

Каждая — на трёх языках (`/uz/…`, `/en/…`), с серверным SEO (title, description, hreflang,
хлебные крошки) и в `sitemap.xml`. Маршруты описаны в `src/lib/routes.ts`, подписи — в `src/content/ui.ts`.

**Каталог в админке** («Каталог»): линейки → виды/вкусы → объёмы и фото, цвет вкуса, метки
«Новинка / Скоро / Лимитированная», сахар на 100 мл. Неопубликованная линейка (например,
`lemonades`) скрыта, но видна по ссылке `/products/lemonades/?preview`. Как только линейка
категории «Напитки» опубликована, она появляется в каталоге, меню и отдельным блоком на главной.

В админке также: «FAQ», «Точки продаж», «Документы» (картинка-превью + PDF), показатели воды
в разделе «Состав».

## Аналитика

Номера счётчиков вписываются в админке → «Настройки» → «Аналитика» (Яндекс.Метрика — цифры,
GA4 — `G-XXXXXXXXXX`). Скрипты подключаются только если номер задан и только на боевом домене
(не на localhost). Цели отправляются автоматически (`src/lib/analytics.ts`):

| Цель | Когда |
|------|-------|
| `phone_click` | клик по телефону |
| `map_open` | «Открыть карту» |
| `instagram`, `telegram` | переход в соцсети |
| `uzum_click`, `delivery_click` | переход в Uzum Market / доставку |
| `cta_partner` | «Сотрудничать с нами» |
| `header_where_to_buy` | «Где купить» в шапке |
| `language_ru/uz/en` | смена языка |

В Метрике цели создаются как «JavaScript-событие» с этими идентификаторами.

## Политика конфиденциальности

`/privacy/`, `/uz/privacy/`, `/en/privacy/` — рендерит сервер (`server/privacy.ts`), реквизиты
оператора там же, телефоны берутся из настроек. Текст — шаблон, перед публикацией покажите юристу.

## Пароль админки

Меняется в админке → «Доступ». Хэш хранится в `content/admin-auth.json` и важнее `ADMIN_PASSWORD`.
Забыли пароль — удалите `content/admin-auth.json` на сервере, снова заработает `ADMIN_PASSWORD`.

## Контент на сервере и миграции

Рабочий `content/site.json` живёт на сервере. Исправления текстов, которые нужно донести до живого
сайта, оформляются миграциями в `server/contentStore.ts` (`MIGRATIONS`): каждая применяется один раз
при старте сервера и меняет поле, только если в нём осталось старое значение.

## Cloudflare (рекомендуется)

1. Зарегистрируйтесь на cloudflare.com → Add site → `montis-beverages.uz` → тариф Free.
2. У регистратора домена замените NS-серверы на выданные Cloudflare.
3. SSL/TLS → режим **Full (strict)**.
4. Caching → Cache Rules: для `/api/*` и `/admin*` — **Bypass cache**.
Сервер уже учитывает заголовок `CF-Connecting-IP` (ограничение попыток входа по реальному IP).

## Мониторинг

UptimeRobot (бесплатно): New monitor → HTTP(s) → `https://montis-beverages.uz/api/health`,
интервал 5 минут, уведомления на e-mail/Telegram.

## Структура проекта

```
├── admin.html              # Entry point админки
├── index.html              # Entry point сайта
├── content/
│   └── site.json           # Контент сайта (тексты, настройки, медиа)
├── public/
│   ├── media/              # Статические медиафайлы
│   └── sw.js               # Service Worker
├── server/
│   ├── index.ts            # Express + Vite (dev) / static (prod)
│   ├── routes.ts           # API: контент, загрузка, авторизация
│   ├── auth.ts             # Сессии админки
│   └── contentStore.ts     # Чтение/запись site.json
├── src/
│   ├── admin/              # React-приложение CMS
│   ├── components/         # UI и секции лендинга
│   ├── content/            # Типы и дефолты контента
│   ├── hooks/
│   └── lib/                # API-клиент, медиа, утилиты
└── scripts/
    └── generate-responsive-images.mjs
```

## API

| Метод | Путь | Auth | Описание |
|-------|------|------|----------|
| `GET` | `/api/content` | — | Получить контент |
| `PUT` | `/api/content` | ✓ | Сохранить контент |
| `POST` | `/api/upload` | ✓ | Загрузить файл |
| `POST` | `/api/auth/login` | — | Вход в админку |
| `POST` | `/api/auth/logout` | ✓ | Выход |
| `GET` | `/api/auth/me` | — | Проверка сессии |

## Медиа

Исходные изображения лежат в `public/media/`. Для части файлов генерируются WebP-варианты:

```bash
npm run generate:images
```

Карта вариантов — в `src/lib/responsiveMedia.ts`. Загруженные через админку файлы отдаются как есть, без автогенерации.

## Лицензия

Apache-2.0 (см. заголовки в исходниках).

## Автодеплой

Выкладка на хостинг полностью автоматическая — достаточно `git push origin master`.

1. **GitHub Actions** (`.github/workflows/deploy.yml`) собирает сайт, проверяет типы, коротко запускает собранный сервер
   (главная и каталог должны открываться) и кладёт готовый пакет в ветку `deploy`. Если что-то упало — на сайт ничего не уходит.
2. **Хостинг** (aHOST, аккаунт `montisbe`): cron раз в 5 минут запускает `~/montis-deploy/update.sh`
   (копия `scripts/server-update.sh`). Он забирает ветку `deploy`, обновляет `~/montis`, ставит зависимости при
   изменении `package-lock.json` и перезапускает приложение.
   Не трогает: `content/site.json` (контент из админки), `content/backups/`, `content/admin-auth.json`,
   `public/media/uploads/`, `node_modules`, `.htaccess`. Перед каждым обновлением сохраняет копию контента в
   `~/montis-deploy/content-backups/` (5 последних).

- Журнал выкладок: `~/montis-deploy/deploy.log` (cPanel → Terminal: `tail ~/montis-deploy/deploy.log`).
- Выкатить сразу, не дожидаясь cron: `bash ~/montis-deploy/update.sh`.
- Откат: GitHub → Actions → открыть прошлый успешный запуск → Re-run all jobs (через ≤5 минут он окажется на сайте).
- Если меняете `scripts/server-update.sh` — обновите и серверную копию:
  `curl -fsSL https://raw.githubusercontent.com/MKarpenkoQA/montis/master/scripts/server-update.sh -o ~/montis-deploy/update.sh`.
- Ручной выпуск по SSH (`npm run ship`) остаётся запасным вариантом.
