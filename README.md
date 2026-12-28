# Money Dashboard

Take-home assignment: a small full-stack app that turns two transaction export files into a dashboard.

## Run

From a clean clone, with **Node.js 22.5+**:

```bash
npm start
```

Then open [http://localhost:3000](http://localhost:3000). Port **3000 must be free**.

That single command installs dependencies, builds the frontend, creates the SQLite database if needed, and serves the API and UI on one port. Requires **Node.js 22.5+** (`node:sqlite`).

## What this command does

1. `npm install` — workspace install for `server` and `client`
2. Build the React app into `client/dist`
3. Start the Express server, which:
   - creates `server/data/app.sqlite` and applies the schema
   - imports `data/bank-account.csv` and `data/credit-card.json` (idempotent)
   - serves `GET /api/health`
   - serves the built UI from `/`

Original files in `data/` are never modified.

## API

| Method | Path | What it does |
|---|---|---|
| `GET` | `/api/health` | Process and database check |
| `POST` | `/api/import` | Re-read the two files and upsert transactions |
| `GET` | `/api/import/status` | Last import counts, skipped duplicates, and reviewer-facing warnings |
| `GET` | `/api/summary` | Income, expenses, net, and monthly totals (paise) |
| `GET` | `/api/summary/categories` | Expense totals by category (paise) |
| `GET` | `/api/categories` | Allowed category names |
| `GET` | `/api/transactions` | Paginated transactions (amounts in paise) |
| `PATCH` | `/api/transactions/:id` | Save a user category correction |

Shared query parameters for summary, category totals, and transactions:

| Param | Values | Default | Applies to |
|---|---|---|---|
| `account` | `all`, `bank`, `card` | `all` | Summary, categories, transactions |
| `from` | `YYYY-MM-DD` | `2025-12-01` | Summary, categories, transactions |
| `to` | `YYYY-MM-DD` | `2026-11-30` | Summary, categories, transactions |
| `q` | search text | empty | Transactions only |
| `category` | a category name | none | Transactions (chart click-through) |
| `month` | `YYYY-MM` | none | Transactions (month click-through) |
| `page`, `pageSize` | integers | `1`, `50` | Transactions |

All filters are applied in SQLite. The UI does not filter only the current page of rows.

## Tests

```bash
npm test
```

## What is included

The app imports the two assignment files, computes integer-paise totals, categorises spend, supports account/date/search/click-through filters, and serves a responsive UI. User category corrections persist in SQLite across re-import.
