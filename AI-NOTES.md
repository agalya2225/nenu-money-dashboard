# AI-assisted development notes

This file describes how the Money Dashboard was built. Implementation work is recorded in the Cursor session for this repo (28 Dec 2026). ChatGPT was used alongside Cursor for planning and explanations, not as the code author.

## 1. AI tools used

- **Cursor AI** — read the PDF and both data files, proposed architecture, implemented each phase in the repo, wrote tests, ran `npm test` / the client build, and probed APIs. I approved architecture before any code, and I only allowed one phase at a time.
- **ChatGPT** — planning the phase order, talking through calculation rules (kind vs category, double-counting), debugging guidance, and checking that I understood SQLite, integer paise, and idempotent import. It did not write the application source in this repository.

## 2. Decisions made before using AI

From the assignment PDF I treated these as non-negotiable before asking Cursor to generate code, then restated them when I approved architecture (Phase A prompt):

- Do not modify `data/bank-account.csv` or `data/credit-card.json`.
- Import must be idempotent (re-import must not change counts or totals).
- Store and calculate money as **integer paise**, never `parseFloat * 100`.
- Do not double-count spend: bank credit-card bill pays and card “payment received” rows are transfers; purchases stay on the card ledger.
- User category corrections must survive re-import (`category_overrides`).
- The backend owns import, totals, categorisation, and filters. The UI only calls `/api/*`.

I also required: do not silently drop bad rows; keep the code explainable; finish one phase and stop until I approve the next.

## 3. Main prompts used

Quoted lines are from the Cursor transcript. Longer prompts are **summaries**.

**Initial setup (analysis, no code).** I asked Cursor to read the entire PDF and both files first, extract requirements, report dirty data, propose architecture, and **not write code** until I approved.

**Phase A (quoted in part).** “I approve the proposed architecture and decisions A–I… Proceed with Phase A only.” I chose SQLite, the recommended income/expense rules, ATM/Payzip as transfers, SIP as investment/transfer, skip exact duplicates with recorded reasons, warnings for invalid dates and missing amounts, and preserve category corrections. Extra constraints: do not modify source files; integer paise; one-command start; explain decisions.

**Phase B — import (summary).** After I confirmed Phase A locally: parse both files on the backend only; handle TOTAL, invalid dates, missing amounts, bank and card duplicates; integer paise; record issues instead of silent drops; paginated transaction API; tests; stop before totals/charts.

**Before Phase C (quoted in part).** I asked Cursor to verify five points from code and tests, and not to change anything unless it found a bug: user categories on re-import; `kind=refund`; both bill-pay legs excluded; invalid date kept in `raw_json`; API amounts in paise.

**Import warnings — Phase B.5 (summary).** Show warnings in the UI from `GET /api/import/status` (not hardcoded): type, original vs applied value, file/line, explanation; invalid date `31/02/2026` vs value date `01/03/2026`; highlight repaired rows; tests.

**Phase C — summaries (summary).** Server-side income / expenses / net / monthly totals; income = `kind=income`; expenses = expense + fee − refund; transfers omitted; all months Dec 2025–Nov 2026; integer paise; SQL check; no category chart yet.

**Phase D — categorisation (summary).** Fixed category list; rules from description, counterparty, account, kind, card labels; transfers not expenses; refunds inherit a matched purchase category; persist user edits; category summary API in paise; chart + editable column; keep Phase C totals.

**Phase E — filters (summary).** Account, date range, search, month/category click-through; backend filtering and pagination; keep category edits; tests for combined filters.

**Phase F — UI (summary).** Responsive polish, loading/error/empty states, focus labels; do not change calculations or APIs.

**Phase G — QA (summary).** Run all 72 tests and the production build; confirm hashes, six import issues, baseline totals, gitignore; report issues; no new features.

## 4. AI mistake or assumption identified

Cursor left a Node process bound to **port 3000** after earlier phase checks. I ran the documented `npm start` and got `Error: listen EADDRINUSE: address already in use :::3000` (the build had succeeded; only listen failed).

I pasted that stack trace into Cursor. It identified PID 19756 as `tsx src/index.ts` for this project, stopped it, and told me to run `npm start` again.

I verified by starting the app and later confirming tests (54 after Phase D, 72 at QA) and live totals income 111,797,900 / expenses 102,015,335 / net 9,782,565 paise.

A smaller docs miss: after Phase F, README still said “Phase E”. Phase G flagged it; the README status line was updated. No calculation code changed.

## 5. Human verification

I tested each phase on my machine before unlocking the next (A; B.5 with 27 tests; C with 36 tests and SQL matching the summary API; D with 54 tests, category totals matching expenses, corrections after re-import).

Automated checks in-repo: `npm test` (72 passing at QA), `npm run build --workspace=client`, import-twice tests (804 rows, second insert = 0), filter tests, override-persistence tests.

QA also hashed the original files (unchanged dirty rows still present), confirmed six issues (`invalid_date` 1, `duplicate` 3, `inferred_amount` 1, `summary_row` 1), and hit live APIs (`FITZONE` + bank + January → 1 row; Groceries → 126). `git add -A --dry-run` excluded `node_modules`, `client/dist`, and `app.sqlite`.

I did not ask Cursor to invent ChatGPT chat logs; that tool was used for planning/understanding only.
