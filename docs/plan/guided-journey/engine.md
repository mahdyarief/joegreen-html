# Module: tour engine

Part of [Guided journeys](README.md). Used by web and mobile.

## Files

| File | Role |
|---|---|
| `js/tour/journeys.js` | Data only: journeys → chapters → steps |
| `js/tour/tour.js` | Engine: start a chapter, watch steps, draw the overlay, end card. Used by web and mobile |
| `js/tour/events.js` | `emit(name)` / `on(name)`: app events steps can wait for |
| `js/pages/journeys.js` | The entry page ([README](README.md#entry-page)) |

## Data shape

```js
{ id: "stock-in", journey: 1, no: "1.5", title: "Scan bundles into stock", goal: "…",
  persona: "Packer", role: "Admin", app: "mobile",
  setup: async (api) => { … },          // optional: put the seed in the state the chapter needs
  steps: [
    { route: "/home", target: "stock-in-card", text: "Tap Stock In to receive bundles.",
      done: { route: "/stock-in" } },
    { target: "demo-scan", text: "Scan a bundle. In the prototype this button stands in for the camera.",
      done: { event: "scan:ok" } },
  ],
  next: "stock-out-validate" }
```

- `target` = value of a `data-tour="…"` attribute on the element (never a CSS class).
- `done.route` = hash path (string or RegExp); `done.event` = an `emit()` name; `done.match` (optional) = fields the
  event detail must equal, e.g. `{ group: "prefixes", key: "QX" }`, so a step waits for the right input, not any; `done.input` = a field inside the target was filled: a string waits
  for exactly that value (typed or picked), `true` for any committed value, a checkbox advances on any toggle.
- `act` = the step's action on the target: `["click", child?]`, `["type", value?]` (no value: commit what the field
  holds, so no value is invented, or read an attribute on the actual control via `["type", { from: "min" }]`), `["check", child?]`. **Skip step** runs it for the user, so the page moves with
  the card and the step ends through its own `done` (2026-12-06, user: Skip moved the card but not the page); no act
  or no progress in 4 s → the card moves on only. `scripts/journeys-check.mjs` runs the same `act` (and `--skip`).
- A step with no target shows a centred card (intro / explanation).
- A step may provide `prepare()` to stage mock data for its real action. The optional cleanup it returns runs
  when the step ends or the guide exits. App pages render their usual controls and remain unaware of the active chapter.

## Starting a chapter

URL: `/?scenario=<id>` (web) or `/mobile/?scenario=<id>`; the entry page's ▶ Start builds it, so a chapter link can be
sent to the client.

1. Set mode `journey` (sessionStorage `jg-mode`); persistence is off, the seed is not overwritten.
2. Clear the session and drafts, sign in as `role` (`api.auth.demoUser`, as the role switcher does; mobile:
   `session.loginAs`).
3. Run `setup` if any, go to the first step's route, start the overlay.
4. Last step done → end card: **Next chapter** (opens the other app when `next` is on it) or **Back to journeys**.
   **Exit** at any time → the overlay closes and the user stays on the screen as it is (free use from there);
   `?scenario` is dropped from the URL so a reload does not restart the chapter (2026-12-06, user: "jangan keluar dari
   pagenya"). The end card's **Back to journeys** reloads `#/journeys` without `?scenario` (mock back to seed).

## Overlay

- Dim layer with a cut-out around the target (box-shadow spotlight), plus a card: chapter title, step text,
  "Step n of m" (position only, not saved), **Skip step**, **Exit**, the chapter that follows ("next: chapter 0.2"),
  and one line saying the step completes by itself when the user does it (2026-12-06: the card read as a dead end).
- Waits for the target with a MutationObserver (screens render async); repositions on scroll / resize; scrolls the
  target into view. Target missing after 3 s → centred card, the step can still be skipped.
- The dim layer does not block clicks on the target; other clicks are allowed too (the user is never trapped).
- Overlay element `<jg-tour>` with `all:unset`: inside an open dialog Basecoat styles the dialog's children as its
  panel (white 28rem box with a transform), which showed as a white box and shifted the spotlight (2026-12-06).
- Keyboard: Esc = Exit; the card is focusable and announced (`role="dialog"`, `aria-live`).
- Web shell and mobile frame: in the mobile phone frame the card is placed inside the frame.

## App events

Emitted once, in the API layer (not in pages), after the call succeeds:

| Event | Where |
|---|---|
| `order:created`, `order:reviewed` | `js/api/orders.js` |
| `plan:processed` | `js/api/production-plannings.js` |
| `lane:validated` | `js/api/production-plan-reports.js` |
| `broken:created` | `js/api/broken-product.js` |
| `role:saved` | `js/api/roles.js` |
| `scan:ok`, `stock:submitted`, `adjustment:created` | `mobile/data.js` |
| `print:opened` | `js/lib/bundle-qr-sheet.js`, cutting list print |

## Tasks

- [ ] E-1 `js/tour/events.js` + the emits above.
- [x] E-2 (2026-12-06) `js/tour/tour.js`: start, step watcher, overlay, end card, Exit / Skip. The overlay moves into
  an open `<dialog>` (top layer) so import steps stay visible.
- [x] E-3 (2026-12-06) `js/tour/journeys.js` data shape + Journey 0 steps; the other journey docs still fill theirs.
- [x] E-4 (2026-12-06) Mobile: `mobile/app.js` loads `tour.js`, reads `?scenario=`, keeps `<jg-tour>` inside `#frame` across route renders, Exit and Back to journeys return to web `#/journeys`; `mobile/data.js` and `mobile/screens/scanner.js` emit `scan:ok`, `stock:submitted`, `adjustment:created`.
