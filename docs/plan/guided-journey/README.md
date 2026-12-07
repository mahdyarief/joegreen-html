# Guided journeys (prototype)

Status: **Planned 2026-12-05**, not started. Scope: the whole prototype (web `fe-html` + mobile `fe-html/mobile/`).
A showcase layer on top of the mock app: not in the real product (`fe-feat-166`, `inventory-scanner`), no requirement
ID. Code goes in `js/tour/` and `js/mock/persist.js`; no `// Mock only:` markers (decided 2026-12-05).

## Goal

The client opens the prototype and either:

- **Guided journeys**: picks a chapter and is walked through a real business flow step by step (web and mobile), or
- **Free use**: explores on their own; what they create is kept across reloads (auto save) until they reset it.

Decided with the user (2026-12-05):

| Topic | Decision |
|---|---|
| Structure | A **User Journey** list; each journey has chapters; every chapter can be started on its own |
| Progress | **None.** No done state, no progress bar, no "x/5". It is a showcase |
| Step advance | The user's real action, **Next** for one action, or **Auto** with an adjustable delay across linked chapters. The guide waits for the action result |
| Free use | Auto save to localStorage; **Reset data** button |
| Guided journey | Always starts from the seed data; never saves |
| Markers | No `// Mock only:` comments for this feature |

Out of scope: progress tracking, analytics, voice-over or video, translations, a scenario editor, server-side
storage, sharing data between devices.

## Entry page `#/journeys`

Public route (no login), the default page of the prototype when nobody is signed in. Web layout `auth`.

```
JOE Green Prototype
┌──────────────────────┐  ┌──────────────────────┐
│ Guided journeys      │  │ Free use             │
│ Follow a flow step   │  │ Explore on your own  │
│ by step              │  │ → Web  → Mobile      │
└──────────────────────┘  └──────────────────────┘

Journey 1 · Order to delivery
  1. Customer creates an order        Customer · Web     ▶ Start
  ...
```

- Each chapter row: number, title, one-line goal, role, app (Web / Mobile), **▶ Start**.
- **Free use → Web** goes to `#/auth/login` (role switcher as today). **Free use → Mobile** goes to `mobile/`.
- Login page gets a link back: "Guided journeys".
- Density follows `DESIGN.md` (Operate mode: plain list, no hero art).

## Docs in this folder

| Doc | What |
|---|---|
| [engine.md](engine.md) | Module: tour engine, overlay, app events, starting a chapter |
| [auto-save.md](auto-save.md) | Module: free-use save / restore / reset |
| [journey-0-master-data-setup.md](journey-0-master-data-setup.md) | Journey 0: chapters 0.1–0.5 (run first) |
| [journey-1-order-to-delivery.md](journey-1-order-to-delivery.md) | Journey 1: chapters 1.1–1.7 |
| [journey-2-stock-correction.md](journey-2-stock-correction.md) | Journey 2: chapters 2.1–2.2 |
| [journey-3-access.md](journey-3-access.md) | Journey 3: chapters 3.1–3.2 |

## Journeys

Source for every chapter: `workflow/requirement.md` §2 (roles), §3 (process), §3.2 (target journey J1–J9). Personas
(Planner, Packer, Picker) are the §2 role names, shown as text only; the user signed in is a seeded role
(`js/mock/roles.js`: Admin, Warehouse, Customer Creator, Customer Approver): scanner chapters run as
**Warehouse**, other internal chapters as **Admin**. Chapter list (data only) is in `js/tour/journeys.js`.

- J4 (quantity change at scan) and DO / picking list (INV-05) are **not in the prototype** (no endpoint, open
  question 25): no chapter. Add one when the screen exists.
- Steps inside each chapter are written from the menu doc of the screen (copy and button names as built), in each
  journey doc's tasks.
- Every chapter follows what the prototype shows where it differs from the requirement's target (SYNC items still Gap).

## Shared tasks

- [ ] G-1 Confirm the chapter list (all journey docs) with the user.
- [x] G-2 (2026-12-06) Entry page `#/journeys` (`js/pages/journeys.js`), default when signed out (`js/router.js`); "Guided journeys" link on login.
  Done 2026-12-05: page + map icon on login, top right. Done 2026-12-06: Start enabled for chapters with steps
  (full load with `?scenario=`); `/journeys` stays reachable while signed in so Exit works. 2026-12-06 (user: many
  scenarios, searchable, no picture; a source for tutorials and for the client to evaluate workflows): own `plain`
  layout (no sign-in picture), one table of all chapters grouped by journey, search over number, title, persona,
  role, app, goal and step text (finds "C-00015"), filters Ready / Planned, journey, app; filters in the URL so a
  filtered list can be sent. Map icon in the app header on every page (opens the list; a running chapter is left as
  with Exit). Default when signed out (`#/` → `#/journeys`), Reset data button added, and login link labelled "Guided journeys".
- [x] G-3 `scripts/journeys-check.mjs`: run every chapter by doing each step; fails if a target is
  missing or a step never completes. Done 2026-12-06 on headless Chrome through `scripts/smoke.mjs` (CDP), not
  Playwright; also tests the list search. A chapter with steps but no action plan in the check fails it. Mobile
  chapters are skipped until E-4.
- [x] G-4 (2026-12-06) Existing checks still pass (`check-modules --complete`, `master-data-check`, `orders-check`, `inventory-check`, `reports-settings-check`, `journeys-check`).
- [x] G-5 (2026-12-06) Entry page and overlay checked at 1440×900 and 390×844 (`horizontalScroll: false` after `flex-wrap` in `page-title.js`, mobile overlay clamped inside `#frame`).

Order: G-1 → auto-save A-1…A-3 (journeys rely on "seed when in journey mode") → engine E-1…E-3 with chapter 1.5
only → G-2, E-4 → the other chapters → A-4 → G-3…G-5.

## Risks

- Journeys break silently when a screen changes (button renamed, route moved): G-3 covers it; `data-tour` keeps
  targets stable.
- Saved free-use data from an older build: dropped by the seed version ([auto-save.md](auto-save.md)).
