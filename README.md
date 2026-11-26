# Copper Jar — Household Budget

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/keyi898/copper-jar-household-budget/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/keyi898/copper-jar-household-budget/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

A household budget site that runs entirely in your browser. No account,
no uploads, no tracking: your figures stay in your browser's local
storage on your own device.

Copper Jar opens with a fictional demo household (Maya & Jon, two kids,
six months of activity from June to November 2026) so every page is
full of real-looking figures from the first click. Edit anything, or
reset to the demo data at any time from the footer.

## Pages

- **Overview** — the month at a glance: income, spending, money put
  aside and what's left to assign, a donut of spending by category, six
  months of income/spending/saving bars, budget health, next bills due
  and goal progress.
- **Activity** — every transaction for the month, with add / edit /
  delete, description search, a category filter, and CSV export &
  import (columns: date, description, category, amount — spending
  negative).
- **Budgets** — a monthly limit per spending category with progress
  bars that turn amber at 85% and red when over. Limits are editable
  inline.
- **Bills** — rent, utilities, insurance and subscriptions with next
  due dates worked out automatically (monthly, quarterly or yearly).
  "Mark paid" records the payment in Activity and rolls the bill to
  its next cycle.
- **Goals** — savings goals with progress, the monthly amount needed
  to reach each target on time, and one-tap contributions.
- **50/30/20 plan** — needs / wants / savings split for the month
  against adjustable targets that always add up to 100%, with plain
  English verdicts and dollar amounts.

Use the month switcher in the top bar to move between months; every
page follows. The layout works on desktop and phone widths.

## Running it

The site is plain static files with no build step and no network
requests. Serve the `app/` folder with any static file server, for
example:

```
node serve.ts
```

then open http://localhost:8080 (`--port <n>` for another port).

## Handing in (make.fun)

`main.ts` (Node 22, standard library only) copies `app/` and
`screenshots/` to the output directory and writes `dossier.json` with
the vendored `vendor/makefun-frontend.ts` library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `app/index.html`, `app/style.css` — page shell and styles
- `app/js/seed.js` — demo household data and category list
- `app/js/store.js` — localStorage persistence and shared money maths
- `app/js/charts.js` — hand-drawn SVG donut and bar charts
- `app/js/views.js` — one render function per page
- `app/js/app.js` — routing, forms, CSV, sliders
- `screenshots/` — browser renders of the site (first by name is the cover)
- `shots.json` — which views the screenshots show

## License

MIT — see `LICENSE`.
