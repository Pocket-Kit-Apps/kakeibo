# Kakeibo

Kakeibo is an offline journal for everyday spending, based on the Japanese kakeibo method. You note what came in, set aside fixed costs and a savings goal, and sort each purchase into one of four pillars: Survival, Optional, Culture, and Extra.

## Features

- Month plan: income or cash on hand, fixed expenses, a savings goal, and planned variable spending from category caps
- Fast entry with a keypad, the four pillars, a category, and an optional note
- Spending categories you can rename, reorder, and give an optional monthly cap
- Cash wallet: withdrawals, cash received, and a reconcile count
- Weekly pages and a monthly summary, with what is left of the plan
- End-of-month reflection
- History, search, edit, and delete
- CSV export of purchases, and JSON export or import of the whole journal
- Installable app that opens with no network after the first visit
- Light and dark appearance

## Your data stays on this device

Purchases, plans, categories, the wallet, and reflections are stored in IndexedDB in this browser, with a second copy in localStorage. There is no account, no server, and no tracking. Nothing you enter is sent anywhere.

## Build and run locally

Requires Node.js 22 or newer.

```bash
npm ci
npm test
npm run dev
```

The dev server is at [http://127.0.0.1:47321/kakeibo/](http://127.0.0.1:47321/kakeibo/).

To try the installable build:

```bash
npm run build
npm run preview
```

Open the same URL. The first visit caches the app. Later visits open with no network.

This copy is configured for the site path `/kakeibo/`. That path is the Vite `base`, the web app manifest `start_url` and `scope`, and the service worker scope.

## Deploy your own copy on GitHub Pages

GitHub Pages serves a project site at `https://<owner>.github.io/<repository>/`. The path segment has to match the Vite base.

1. Create a repository. If its name is `kakeibo`, you can keep the base path already set in `vite.config.ts`: `base`, manifest `start_url`, manifest `scope`, service worker `scope`, and `navigateFallback` are all `/kakeibo/`.
2. If the repository has a different name, set those values to `/<repository>/` before you build. They must all match, including the leading and trailing slashes on the scope and base.
3. In the repository settings, set Pages to deploy with GitHub Actions.
4. Push the default branch. `.github/workflows/pages.yml` installs dependencies, runs `npm run build`, and publishes the `site/` folder.

The journal database name in IndexedDB is `kakeibo`. Leave that name as it is if other apps are hosted on the same origin, so this journal does not share a database with them.

## Notice

This project is provided as-is, without warranty, and is not maintained. Issues and pull requests are not monitored. You are welcome to fork it and make your own changes under the MIT license.
