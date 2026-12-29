# ✝ Children of God — Music Group Website

A multi-page website for **"Children of God"** ("Діти Божі"), a Ukrainian Christian music group. The React frontend is static. Firebase supplies authentication and shared storage, and Vercel Functions handle the YouTube archive.

## Features

- **Hash-based routing** (`#feed`, `#about`, `#donate`, `#admin`) with pages loaded on demand — no bundler, no build step
- **Trilingual UI** — Ukrainian / English / Russian. The first visit opens in the device language (Ukrainian or Russian, anything else → English); a language picked from the nav is remembered after that
- **Mobile header** — on phones and tablets (≤900px) the nav collapses to the logo icon, a language pill with a dropdown, and a side menu with the account, page links and a compact footer
- **News feed** — Instagram-style post feed with likes and comments, both stored in Firestore so every visitor sees the same ones. Posts live in `posts.json` (media in `media/`) in this repository, so every visitor sees the same feed. A post can carry any number of photos/videos: the feed card shows the 1–4 the admin picked, and "View all" opens the post's own page (`#post/<id>`) with the full grid and a lightbox
- **User accounts** — Firebase Authentication: email and password with email confirmation, or Google / GitHub sign-in. Access rules for the Firestore database are kept in `firestore.rules`
- **About page** — group bio, photo gallery, embedded videos, and contact info, all lazy-rendered via `IntersectionObserver` as you scroll
- **Gallery and videos pages** — the gallery (`#gallery`) shows photos from posts and the archive in `img/`. The videos page (`#videos`) combines pinned videos, YouTube links added to posts, and the Firestore archive of YouTube RSS entries.
- **Donate page** — PayPal and Interac e-Transfer instructions with a thank-you modal
- **Admin panel** (`#admin`) — opens for a signed-in account listed in the Firestore `admins` collection; shows registered users (with block / unblock and bulk comment removal), all comments (with delete), like counts and real visit statistics (page views and daily visitors, counted in Firestore). Drag-and-drop photo/video upload for publishing new feed posts. Publishing writes `posts.json` and all of the post's media to this repository as a single commit through the GitHub API, so the admin pastes a fine-grained GitHub token once per device (Contents: Read and write on this repo only; kept in that browser's `localStorage`). New posts go live after GitHub Pages redeploys, about 1–2 minutes

> **Note:** the news feed is the home page — opening the site without a hash lands on `#feed`. To temporarily lock it (shows a "coming soon" placeholder, hides it from navigation and makes `#about` the home page), flip `FEED_LOCKED` to `true` near the top of `app.js`.

## Tech stack

- **React 18** + **htm** (JSX-like syntax without a build step), loaded straight from a CDN
- Plain **JavaScript**, **HTML**, **CSS** — no npm install, no bundler, no framework CLI
- Fonts: Playfair Display + Nunito (Google Fonts)
- Accounts use Firebase Authentication. Comments, likes and the YouTube archive use Firestore. Posts are shared via `posts.json`.

## Project structure

```
index.html        Single HTML shell — loads React (CDN) + app.js
app.js             React app: router, Nav, Footer, auth modal, i18n (uk/en/ru)
auth.js            Sign-in and registration (Firebase Authentication)
db.js              Comments and likes (Firestore)
firestore.rules    Copy of the Firestore access rules published in the Firebase console
shared.css         All project styles
pages/
  feed.js          News feed (loaded on #feed)
  about.js         About + Gallery + Videos + Contact (loaded on #about), all-videos page (#videos)
  donate.js        Donation page (loaded on #donate)
  admin.js         Admin panel for accounts listed as admins (loaded on #admin)
  gallery.js        Full photo gallery view
img/               Gallery photos + gallery.json
```

## Running locally

No build step, no dependencies to install — it's static files. Because the app loads page scripts dynamically (`pages/*.js`), open it through a local web server rather than double-clicking `index.html` (the `file://` protocol works in most browsers, but a local server avoids any CORS/script-loading quirks):

```bash
# from the project folder, pick any static server you have available:
python -m http.server 8000
# or
npx serve .
```

Then open **http://localhost:8000** in your browser.

## Підключення YouTube

1. Для повної інтеграції використайте Vercel-проєкт із цього репозиторію. `vercel.json` збирає статичні файли й API в одному проєкті. Для перевірки задайте `FIREBASE_PREVIEW_WEB_CONFIG` у Vercel **Preview** як JSON конфігурації вебзастосунку окремого тестового Firebase-проєкту. Додайте домен Preview у **Firebase Authentication → Settings → Authorized domains** тестового проєкту. Preview потребує однакового ID тестового проєкту у вебконфігурації та службовому обліковому записі API.
2. У налаштуваннях середовища Vercel задайте `FIREBASE_SERVICE_ACCOUNT_JSON` як повний JSON службового облікового запису того самого Firebase-проєкту. Функціям потрібні доступ на читання користувачів Firebase Authentication і доступ на читання та запис у Firestore. Зберігайте облікові дані лише на сервері.
3. Задайте `CRON_SECRET` як довгий випадковий секрет. Щоденний запуск заплановано на 06:00 UTC і вмикається Vercel лише для production. На Hobby фактичний запуск можливий протягом цієї години. [Ліміти Vercel Cron](https://vercel.com/docs/cron-jobs/usage-and-pricing)
4. Увійдіть як користувач із записом у Firestore `admins/{uid}`. У **Адмін-панель → YouTube** вставте Channel ID (`UC…`) або URL виду `https://www.youtube.com/channel/UC…`, натисніть **Зберегти канал**, потім **Синхронізувати YouTube**. Для URL виду `/@handle` або `/user/…` задайте серверну змінну `YOUTUBE_DATA_API_KEY` з ключем, обмеженим до YouTube Data API v3. Ключ використовується лише для визначення Channel ID. Для старих URL `/c/…` використайте Channel ID. [YouTube Data API channels.list](https://developers.google.com/youtube/v3/docs/channels/list)
5. Відкрийте **Відео** (`#videos`). Перший імпорт охоплює доступні записи RSS. Подальші візити можуть запускати перевірку раз на 15 хвилин, а кнопка адміністратора запускає перевірку одразу. Firestore зберігає архів за Video ID, включно з відео, які згодом зникають із RSS. Зміна каналу також зберігає архів.

Для локальної перевірки серверної логіки використайте Node.js 24.12 або новішу версію Node.js 24 та запустіть `npm ci` і `npm test`. Для локальної перевірки сайту з API й серверними змінними використайте `vercel dev`. На статичному сервері доступні фото й вручну додані відео.

## License

All rights reserved — content and code belong to the "Children of God" music group.
