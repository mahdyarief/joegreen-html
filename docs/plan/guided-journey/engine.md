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
- `done.route` = hash path (string or RegExp); `done.event` = an `emit()` name.
- A step with no target shows a centred card (intro / explanation).

## Starting a chapter

URL: `/?scenario=<id>` (web) or `/mobile/?scenario=<id>`; the entry page's ▶ Start builds it, so a chapter link can be
sent to the client.

1. Set mode `journey` (sessionStorage `jg-mode`); persistence is off, the seed is not overwritten.
2. Clear the session and drafts, sign in as `role` (`api.auth.demoUser`, as the role switcher does; mobile:
   `session.loginAs`).
3. Run `setup` if any, go to the first step's route, start the overlay.
4. Last step done → end card: **Next chapter** (opens the other app when `next` is on it) or **Back to journeys**.
   **Exit** at any time → back to `#/journeys` (mobile: link to `../#/journeys`).

## Overlay

- Dim layer with a cut-out around the target (box-shadow spotlight), plus a card: chapter title, step text,
  "Step n of m" (position only, not saved), **Skip step**, **Exit**.
- Waits for the target with a MutationObserver (screens render async); repositions on scroll / resize; scrolls the
  target into view. Target missing after 3 s → centred card, the step can still be skipped.
- The dim layer does not block clicks on the target; other clicks are allowed too (the user is never trapped).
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
- [ ] E-4 Mobile: load the engine, read `?scenario=`, Exit back to web `#/journeys`.
