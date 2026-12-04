# QUALITY-BAR.md — SimpleCRM

Standing rules + proven-good list + regression gate for the CRM product.
No fix or update ships unless the suite below is green.

## Standing rules (user-set, never drop)

1. **Simple 3-step process UI** — 1. Add contact, 2. Track deal, 3. Follow up.
   Each step gets its own background image and interactive animation, plus a
   sample showing how it works.
2. **Mobile-fit at 390px, no overflow.** Swipe-enabled navigation. Less clutter,
   short crisp screens, few words. Visuals explain instead of paragraphs.
   Clear Next options to move forward.
3. **Fully free** — no paywall, no billing, no capped features, no sign-in.
4. **All data in the browser** (localStorage). $0 cost, no backend.
5. **User-testing rule** — every feature must pull the right values; verify
   live in the browser end to end before reporting it done.
6. **Seamless switching between models** (standing rule, Dec 4, 2026) — applies
   to every build; for this static app it means: no feature depends on a
   single remote service that can silently break it (all images/CDNs degrade
   gracefully, app works offline after first load from cache where the
   browser allows).
7. **Regression gate** — run the suite after each fix or update; ship only if
   green. Phone-only items are marked as phone tests, never claimed verified.

## Proven-good list (what the suite holds)

| # | Item | Expected value |
|---|------|----------------|
| 1 | Home 3-step tour | Steps 1–3 render in order, each with its own photo, animation, and sample card; Next/Back work; "Open your CRM" lands on the dashboard |
| 2 | Dashboard pipeline value (seed) | **$298,500** (6 open deals; Won $42,000 excluded) |
| 3 | Dashboard open deals (seed) | **6** |
| 4 | Dashboard follow-ups due (seed) | **3** (1 due today + 2 overdue) |
| 5 | Deals by stage (seed) | New 1 · Qualified 2 · Proposal 2 · Negotiation 1 · Won 1 · Lost 1 |
| 6 | Add contact | Count 8 → 9; detail opens; searchable; timeline logs "Contact added" |
| 7 | Add deal | Pipeline rises by exactly the deal value ($298,500 → $308,500 for a $10,000 deal); open deals 6 → 7 |
| 8 | Move deal (tap) | New → Proposal keeps pipeline value (still open); stage chip updates; activity logged |
| 9 | Move deal Won | Pipeline falls by the deal value; Won total rises by the same |
| 10 | Add follow-up | Due count 3 → 4; completing it returns it to 3 |
| 11 | Overdue highlighting | Overdue filter shows 2 seeded tasks; overdue label is red |
| 12 | Search | "Priya" → 1 contact; "health" → 2 contacts; "workday" → 1 deal |
| 13 | Reset demo | Restores exact seed numbers ($298,500 / 6 / 3, 8 contacts) |
| 14 | No horizontal overflow at 390px | `documentElement.scrollWidth <= 390` |
| 15 | Swipe navigation | Swipe left on Dashboard opens Contacts |
| 16 | Contact timeline | Per-contact activity (adds, notes, deal moves) in order |
| 17 | Persistence | Data survives reload (localStorage `crm-v1`); seed only on first run |
| 18 | Reset demo (two-tap, no native dialog) | First tap only arms the button ("Tap again to confirm reset"); second tap clears `crm-v1` and restores the exact seed — 8 contacts, 8 deals, $298,500 pipeline, 6 tasks, Done list = only "Prep QBR deck for Vertex" — and shows a "Demo reset" toast; also clears the tour-seen flag so a reload shows the tour again |
| 19 | Swipe works with pointer AND touch | Mouse/pointer drag and real touch swipe both advance the tour (1→2→3, back) and switch tabs (Dashboard→Contacts→Deals); a drag no longer selects text |
| 20 | Tour-seen persists | Completing or skipping the tour stores `crm-tour-seen`; a reload lands on the dashboard, tour does not reappear |
| 21 | Task reopen is logged | Toggling a done task back to open logs "Task reopened — <title>" in the timeline |
| 22 | Follow-up toggles are labelled | Every task toggle has an accessible name ("Mark done: <title>" / "Reopen follow-up: <title>") and `aria-pressed` |

## Regression gate

```sh
node tests/store.test.mjs   # 11 store tests — exact seed numbers, moves, search, reset
node tests/e2e.spec.mjs     # 22 Playwright checks — real flows in Chromium at 390px
```

Both must exit 0. The e2e script serves the app locally and drives it in a
headless browser: tour (pointer + touch swipe) → tour persistence across
reload → dashboard numbers → overflow → tab swipe (pointer + touch) → add
contact → search → add deal → move deal → add/complete/reopen follow-up →
overdue → two-tap reset → tour shows again after reset.

## Phone-only items (never claimed verified — real-phone test only)

- Tap targets and thumb reach on a real iPhone (390px)
- Swipe feel between tabs and tour steps on a real phone
- Drag-and-drop on the kanban is desktop-only; on phones tap-to-move is the
  path (covered by e2e item 8)
- Background photos loading on a real phone connection
- localStorage persistence across real Safari sessions

## Known limits (by design)

- Data lives in one browser only — no sync, no sharing, no export (v1).
- No user accounts, no roles, no email sending.
- Seed due dates are relative to the day the demo is first seeded.
