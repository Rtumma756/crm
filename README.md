# SimpleCRM

Free CRM for a small consulting / staffing business — contacts, deals pipeline,
follow-ups, dashboard. Your data stays in your browser. No sign-in, no backend,
no billing, no capped features.

Live: https://crm-rtumma756.vercel.app (Vercel project `crm`, prj_h3TynPJyJUlQeJRTEYZrzAaQ6COO)

Deploy note: this Vercel project is **not Git-linked** — the team's GitHub
integration is not installed, so `git push` does **not** deploy it. Redeploy
with the Vercel `create_deployment` API, uploading `index.html`, `styles.css`,
`store.js`, `app.js` at the root. SSO protection is disabled on the project so
the URL serves publicly.

## The 3 steps

1. **Add a contact** — name, company, phone, tags, notes.
2. **Track the deal** — New → Qualified → Proposal → Negotiation → Won/Lost.
   Tap to move a deal, or drag it between columns on desktop.
3. **Follow up** — tasks with due dates, linked to a contact or deal.
   Overdue items show red.

## Run locally

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

## Test

```sh
node tests/store.test.mjs   # 12 tests — exact seed numbers, moves, search, reset, reopen log
node tests/e2e.spec.mjs     # 37 checks — Playwright, headless Chromium at 390px
```

Both must exit 0 before shipping (see `QUALITY-BAR.md`).

## Data

- Stored in `localStorage` under key `crm-v1`. First run seeds a realistic
  demo book: 8 contacts, 8 deals (open pipeline **$298,500**, won **$42,000**),
  6 tasks (3 follow-ups due, 2 overdue).
- "Reset demo" on the dashboard restores the seed data.
- All values on the dashboard are computed live from the same store the
  tests assert against — one source of truth.

## Files

- `index.html` — shell (top bar, view, bottom nav)
- `styles.css` — mobile-first, 390px, no overflow
- `store.js` — data layer (seed, aggregates, mutations; Node + browser)
- `app.js` — views, forms, swipe nav, drag & drop
- `tests/` — regression suite (store + Playwright e2e)
- `QUALITY-BAR.md` — standing rules, proven-good list, regression gate
