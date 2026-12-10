# Module: tour engine

Part of [Guided journeys](README.md). Used by web and mobile.

## Files

| File | Role |
|---|---|
| `js/tour/journeys.js` | Data only: journeys → chapters → steps |
| `js/tour/tour.js` | Engine: start a chapter, watch steps, draw the overlay, end card. Used by web and mobile |
| `js/tour/playback.js` | Resolves the real step controls and schedules Next and Auto |
| `js/tour/events.js` | `emit(name)` / `on(name)`: app events steps can wait for |
| `js/pages/journeys.js` | The entry page ([README](README.md#entry-page)) |

## Data shape

```js
{ id: "stock-in", journey: 1, no: "1.5", title: "Scan bundles into stock", goal: "…",
  persona: "Packer", role: "Admin", app: "mobile",
  setup: async ({ api, user, handoff }) => { … },
  steps: [
    { route: "/home", target: "stock-in-card", text: "Tap Stock In to receive bundles.",
      done: { route: "/stock-in" } },
    { target: "demo-scan", text: "Scan a bundle. In the prototype this button stands in for the camera.",
      done: { event: "scan:ok" } },
  ],
  next: "stock-out-validate" }
```

- `target` is a `data-tour` value or a function that returns one for a record created during the walkthrough.
- `done.route` = hash path (string or RegExp); `done.event` = an `emit()` name; `done.match` (optional) = fields the
  event detail must equal, e.g. `{ group: "prefixes", key: "QX" }`, so a step waits for the right input, not any; `done.input` = a field inside the target was filled: a string waits
  for exactly that value (typed or picked), `true` for any committed value, a checkbox advances on any toggle.
- `done.appear` waits for a newly rendered control, such as the confirmation button in a dialog.
- `value()` supplies a runtime value for a type step. The overlay inserts it at `{value}` in the step text.
- `act` specifies the real action on the target. Use `["click", child?]`, `["type", value?]`, or `["check", child?]`.
  A type step without a value commits the field's current value. `{ from: "min" }` reads an attribute from the control.
  **Next** and **Auto** perform the action and wait for `done`. If it exceeds `waitMs` (10 seconds by default), the
  card stays on that step and Auto pauses. `scripts/journeys-check.mjs` exercises the popup via `--next` and `--auto`.
- A step with no target shows a centred card (intro / explanation).
- A step may provide `prepare()` to stage mock data for its real action. The optional cleanup it returns runs
  when the step ends or the guide exits. App pages render their usual controls and remain unaware of the active chapter.

## Starting a chapter

URL: `/?scenario=<id>` (web) or `/mobile/?scenario=<id>`; the entry page's ▶ Start builds it, so a chapter link can be
sent to the client.

1. Set mode `journey` (sessionStorage `jg-mode`); persistence is off, the seed is not overwritten.
2. Clear the session and drafts, sign in as `role` (`api.auth.demoUser`, as the role switcher does; mobile:
   `session.loginAs`).
3. Read a pending snapshot for this chapter if one was passed by Next chapter, run `setup`, then use `start()`
   or the first step's route and start the overlay.
4. The last step opens the end card with **Next chapter** (opens the other app when `next` is on it) or **Back to journeys**.
   With Auto running, the next linked chapter starts after the configured delay, with Auto still running. A chapter with
   `handoff()` passes its context and a one-time snapshot in session storage. Use `carryState: true` when only the snapshot is needed, as in Journey 0. Auto ends at the last linked chapter.
   **Exit** during a chapter and **Close guide** (×) on the end card close the overlay and leave the current Web or Mobile screen available for Free Use. The `scenario`
   parameter is removed from the URL so reloading the current screen does not restart the chapter. The end card's
   **Back to journeys** opens `#/journeys` without `scenario` and loads the seed data.

## Overlay

- The card shows the chapter, step number, instructions, **Next**, **Exit**, **Auto** or **Pause**, and **Delay (s)**.
  The delay defaults to 2 seconds, accepts 0.5–30 seconds in half-second increments and is shared across Web and Mobile
  in the current tab. A new scenario starts manually unless it was reached through an active Auto handoff.
- The card waits for the target to become visible, scrolls it into view and follows layout changes. Auto starts its
  delay when the control is available. Users can still complete the step through the highlighted control while the
  timer is running.
- The card never cuts through a table header row. Inside a page it sits below the header it would cross when it still
  clears the target from there (2026-12-09: chapter 1.3's Confirm bar sits under the Accessories List, so the card now
  rests between the header and the bar instead of clipping the QUANTITY / WEIGHT labels). Its spacing is compact for
  the same reason.
- The dim layer does not block clicks on the target; other clicks are allowed too (the user is never trapped).
- Overlay element `<jg-tour>` with `all:unset`: inside an open dialog Basecoat styles the dialog's children as its
  panel (white 28rem box with a transform), which showed as a white box and shifted the spotlight (2026-12-06).
- In a native dropdown, the guide uses its own popover layer to stay visible beyond the scrollable options.
  In a dropdown or dialog, the guide outlines the current control and sits outside the panel when there is room.
- Keyboard: Esc = Exit; the card is focusable and announced (`role="dialog"`, `aria-live`).
- Web shell and mobile frame: in the mobile phone frame the card is placed inside the frame.

## App events

App events fire at the point that owns the action. UI events can track dialogs and wizard steps directly.

| Event | Where |
|---|---|
| `order:created` | Customer Create Order page |
| `order:approved`, `order:confirmed` | Shared order approval controls |
| `planning:processed`, `planning:lane-validated` | Planning and plan report pages |
| `broken:created` | `js/api/broken-product.js` |
| `role:saved` | `js/api/roles.js` |
| `scan:ok`, `stock:receipt-closed` | Mobile scanner and receipt |
| `stock:submitted`, `adjustment:created` | `mobile/data.js` |

## Tasks

- [ ] E-1 `js/tour/events.js` + the emits above.
- [x] E-2 (2026-12-06) `js/tour/tour.js`: start, step watcher, overlay, end card and Exit. The overlay moves into
  an open `<dialog>` (top layer) so import steps stay visible.
- [x] E-3 (2026-12-06) `js/tour/journeys.js` data shape + Journey 0 steps; the other journey docs still fill theirs.
- [x] E-4 (2026-12-06) Mobile: `mobile/app.js` loads `tour.js`, reads `?scenario=`, and keeps `<jg-tour>` inside `#frame` across route renders. Mobile emits `scan:ok`, `stock:submitted` and `adjustment:created`.
- [x] E-5 (2026-12-06) Rename Skip step to Next and add Auto, Pause and a configurable delay across linked chapters on Web and Mobile.
- [x] E-6 (2026-12-06) Mobile Exit keeps the current screen open, matching Web. The end card's Back to journeys action opens the list.
- [x] E-7 (2026-12-07) Every chapter's end card has a Close guide button on Web and Mobile. It keeps the current screen open.
- [x] E-8 (2026-12-08) Keep the guide and controls clickable in Order Replacement dropdowns, review dialogs and the report.
