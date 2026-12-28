# Money Dashboard — design notes

Single-port app: `npm start` builds the React UI and starts Express, which imports the two assignment files into SQLite and serves JSON plus `client/dist`. Node.js 22.5+ is required (`node:sqlite`). There is no auth or hosted deploy.

## 1. Architecture

| Layer | Implementation |
|---|---|
| UI | React 18 + TypeScript + Vite + Tailwind. Talks only to `/api/*` (`client/src/api.ts`). |
| API | Express 4. Routes in `server/src/routes/`. Amounts are integer paise. |
| Store | SQLite (`node:sqlite` `DatabaseSync`), schema in `server/src/db/schema.sql`. |

On boot (`server/src/index.ts`) the server applies the schema, runs an idempotent import, then listens. The browser never opens `data/bank-account.csv` or `data/credit-card.json`.

```mermaid
flowchart LR
  Browser[Browser React UI] -->|GET PATCH /api| API[Express]
  API --> Svc[summaryService transactionService]
  API --> Imp[runImport parsers classifyKind categorise]
  Svc --> DB[(SQLite app.sqlite)]
  Imp --> DB
  Imp -->|read only| CSV[bank-account.csv]
  Imp -->|read only| JSON[credit-card.json]
```

`GET /api/summary` and `/api/summary/categories` compute income / expense / net. `GET /api/transactions` paginates with filters. `PATCH /api/transactions/:id` stores a category correction. `GET /api/import/status` returns the six recorded import issues.

## 2. Data findings

Source files are read-only. Nothing is written back to `data/`.

| Finding | Handling |
|---|---|
| CSV `TOTAL` footer | Not stored as a transaction. Issue `summary_row`. |
| Exact bank duplicate rows; duplicate card `id` | First copy kept; later copies skipped. Issue `duplicate` (three in this dataset). |
| Txn date `31/02/2026` (CSV line 117) | Calendar check fails; **value date** `01/03/2026` is used. Issue `invalid_date`. Row is imported. |
| Debit `--` (CSV line 292) | Amount inferred from running-balance change (`₹95.00`). Issue `inferred_amount`. |
| Bank `BILLPAY … CREDIT CARD` and card `PAYMENT RECEIVED` | Both `kind=transfer`, so card purchases are counted once. |
| Salary / bonus / interest | `kind=income`. Other inbound (friends) is `transfer`, not income. |
| ATM `ATM WDL`, Payzip, own-account TRF, SIP / mutual fund | `kind=transfer`. SIP is categorised **Investments** but still excluded from expenses. |
| Failed UPI / merchant credits; card `type=refund` | `kind=refund`. Expenses = expense + fee − refund. |

804 transactions after skip (484 bank + 320 card). Full-window totals: income 111,797,900 paise, expenses 102,015,335, net 9,782,565.

## 3. Five important decisions

**1. SQLite + integer paise.** Amounts are `INTEGER` paise (`rupeesStringToPaise` splits rupees and paise as integers). Rejected `parseFloat * 100` (IEEE rounding) and storing rupees as `REAL`. SQLite is enough for one local file and needs no extra native addon on Node 22.5+.

**2. Stable `source_id` and upsert.** Bank IDs are `bank:` + SHA-256 of date\|description\|ref\|debit\|credit; card IDs are `card:{id}`. Re-import updates in place (`UNIQUE source_id`). Rejected insert-every-row: a second start would double-count.

**3. `kind` ≠ `category`.** `kind` is cash-flow (income, expense, transfer, refund, fee) and drives the Phase C formula. `category` is the spend bucket (Groceries, Transfers, …). Rejected using category alone for totals: SIP would look like an expense, and a user recategorising a grocery row would change net cash-flow.

**4. `category_overrides` table.** `PATCH` writes `category_source=user` and an override keyed by `source_id`. Import reapplies rules, then overrides win. Rejected storing the user’s choice only on `transactions`: a wipe-and-reload of that table would lose corrections.

**5. SQL filters and pagination.** `account`, `from`, `to`, `q`, `month`, `category`, `LIMIT`/`OFFSET` run in SQLite (`filters.ts`, `listTransactions`). Rejected slicing the current 25 UI rows: totals, the category chart, and page two of Card would be wrong.

## 4. Weaknesses and trade-offs

- Categorisation is keyword + card-label rules. Unmapped merchants (travel, P2P) land in **Other** until a user corrects them.
- Chart bars are pointer-only; month/category **table buttons** are the keyboard click-through.
- Recharts makes the production JS bundle large (~600 kB minified).
- SQLite is right for this take-home; many concurrent writers would want PostgreSQL.
- Built-in `node:sqlite` requires Node.js 22.5+.

## 5. Scaling improvements

PostgreSQL (or another server DB) if more than one process writes. Stronger import monitoring: persist issue trends across runs, not only the last `import_runs` row. Expand merchant maps (or issuer labels) so fewer rows sit in Other. Code-split Recharts so the first paint does not download the chart library. None of this is implemented.
