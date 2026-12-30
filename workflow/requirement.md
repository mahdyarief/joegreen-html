# Joe Green — Requirement Document

Baseline agreed in the review meeting of **2026-12-05**. Sources: `workflow/notes.md` and the meeting transcript
`workflow/transcript.md` ([recording](https://fathom.video/share/x_eETpaWkjJJZYzZA2ccSjiYP3hyitRD), 114 min).

This document is the **single source of truth (SSOT)** for requirements: what the system must do. It is synced
from the raw inputs in `workflow/` (notes, feedback, transcripts). `docs/plan/` is the **detailed plan** used to
brief development and build the mock app. When the two disagree, this document wins and the plan doc for that
menu must be updated.

**Sources merged here** (newest first; a newer source overrides an older one):

| Source | Date | What it contributed |
|---|---|---|
| Owner decision amending PM-INV-07 and PM-INV-08 | 2026-12-30 | The stricter behaviour of the live app stays. A product without valid length settings (minimum, maximum, step) or without a known maximum pieces cannot produce a result bundle until the product data is complete; the length rule also applies to a repack at the source's own length. Full Crushing has no result bundle and stays allowed for such a product, as in the backend and web form (owner answer 2026-12-30: keep it as the app does now) (INV-04). |
| Owner decision: Adjustment only after Stock In | 2026-12-30 | Stock In follows the plan as far as possible; a different count is handled by Adjust quantity. Repacking, recutting, crushing and combining accept only bundles that are In Stock, on web, app and in the API. A QR Generated bundle, planned or an unscanned Adjustment result, is rejected at scan and on Save. Lane and planning do not matter once bundles are in stock. Supersedes the part of PM-INV-04 on originals adjusted before Stock In for new Adjustments; existing records keep working (INV-03, INV-04, SYNC-04, SYNC-06, §4). |
| Owner decision on PM-INV-09 | 2026-12-29 | The historical shortfall of a lane measures the first receipt from production. Pieces received and later returned to the SO by an Adjustment do not add to it (INV-03). |
| Owner decisions on PM-INV-03 to PM-INV-08 | 2026-12-29 | One result bundle holds one Sales Order line; replacements come from stock without a Sales Order (INV-04, SYNC-04). An original adjusted before Stock In is received through its original-length replacements; a lane left short is closed by Validate lane, which also voids unscanned result QR and returns their SO pieces (INV-03, SYNC-06). BC stock is corrected by hand in BC (INV-01). Result labels print REPACKING or RECUTTING in place of the lane (INV-04, SYNC-03). A recut length outside the product range or step, and a result bundle above the product maximum, are rejected (INV-04, SYNC-04). |
| Owner decisions on PM-INV-01 and PM-INV-02 | 2026-12-29 | Stock In Summary groups by Item + Planning. An Extra source is always one bundle and the product maximum does not apply to it (SYNC-05, INV-02). |
| [Internal review #2](../journal/2026-12-28.md) and Owner decisions 1A, 2A, 3A | 2026-12-28 | First plan receipt requires recorded print or download. Confirm zero-receipt closure. Only matching-length results retain SO allocation. Stock In uses Summary for Custom Qty. |
| Web Stock In and Adjustment follow the mobile flow (S1–S8, A1–A8; `project-management/wbs/joegreen-web-stock-in-adjustment-multi-worker.md`) | 2026-12-23 | Web Stock In scan list, draft, Adjust from Stock In, planned vs packed summary, locked Confirm while the reason is blank, receipt totals; Adjustment defaults, Repacking / Recutting / Crushing labels, length warnings, Confirm Adjustment dialog, Discard Changes, detail QR and print. Shared BC-order rule in the API (INV-01, INV-02, INV-04, SYNC-04, SYNC-05). Camera / torch and NIIMBOT are not built on web; Stock Out unchanged. |
| WhatsApp feedback #3 and owner decision on density | 2026-12-19 | Bulk Order / Duplicate Order names (ORD-04, ORD-05), optional postal code (new ORD-10), product image (new MD-12), lane capacity 0 (new MD-13). One density per panel type confirmed (MD-06). |
| Farzana's mobile feedback (`workflow/feedback/wa-feedback#2.md`) and user confirmation | 2026-12-11 | Web-only Production Plan creation; mobile plan QR printing, Adjustment result QR, and personal Stock In / Stock Out history (PRD-07, SYNC-01, SYNC-03, SYNC-04, SYNC-08, INV-01). |
| `backend-feat-166` routes and use cases (`QrBundle` vs `ProductionPlanning…Bundle`, `/stock-movements` vs `/inventory-movements`, Validate lane) and the `fe-html/mobile/` mock | 2026-12-05 | The two inventory paths and what must sync (§3.2 SYNC-01 to SYNC-10) |
| Repo `inventory-scanner` (JOEGREEN Warehouse Mobile App = the QR app, Expo Android/iOS) and its `docs/features/` | 2026-12-05 | What the mobile app does today: §3.1 whole flow, §4 QR lifecycle, current state in INV-01 to INV-06, §7.1. Replaces the unreadable "joegreen mobile" artifact |
| Excel `Manual Yard - 05 Dec '26 (DAY).xlsx` (the cutting list in use today) | 2026-12-05 | **Reference only**, not a template: ideas for PRD-08 (marked *proposed*). See PRD-08 "What the current Excel shows" |
| User decision: NIIMBOT app only, web = monitoring | 2026-12-06 | PRD-07, SYNC-03; B18 dropped |
| User clarification on Project Management navigation | 2026-12-06 | Keep the Master Data menu and the Customer → Projects path to the same projects (MD-03, MD-04). |
| User decision on Concrete Density navigation | 2026-12-06 | Put Concrete Density under Master Data → Product, beside BC Mapping (MD-04, MD-06). |
| User request to simplify Product navigation | 2026-12-06 | Put product configuration in a separate Product Settings menu beside Product (MD-04). |
| Code check `backend-feat-166` / `fe-feat-166` on BC product sync + user decision | 2026-12-06 | Why sync skips (all mapping rules hard-coded); MD-01 made configurable, new MD-08 (product gone from BC → INACTIVE) |
| User decisions on open questions 4, 8, 9, 17–23, 29 + feedback follow-ups (follow recommendation) | 2026-12-06 | All open questions closed |
| User decision on open question 1 | 2026-12-06 | §4 floor terms (Replacement, Repacking, Recutting), ORD-09, INV-04 type names |
| Client feedback `feedback/client#1.md` (WhatsApp, 8 messages 11:23–12:03) + 5 annotated screenshots | 2026-12-05 | New ORD-08 (section titles), MD-07 (User Guide for customers); ORD-04 now red + bold; ORD-07 date labels; INV-02 extra pieces and packing instruction (PRD-08, INV-01). Confirms PRD-03/04, PRD-08, §10 (Chita ↔ Farzana). Decided by the user 2026-12-06 |
| User decisions on open questions 2–28 | 2026-12-05 | Q2, 3, 5, 6, 7, 10, 11, 12, 14, 15, 16, 24–28 decided. New MD-06 (density setting), Warehouse role (INV-06) |
| Review meeting transcript + `notes.md` | 2026-12-05 | Baseline for every requirement below |
| Claude Doc "Joe Green — Requirements Document" | 2026-12-05 | Roles, packing list, re-cutting / re-packing list, lane colour legend, sync skip reasons. Merged into PRD-05, PRD-08, MD-02 |
| Earlier per-module drafts (`docs/requirements/`, removed) | 2026-12-05 | IDs, current state in `fe-html`, acceptance criteria. Merged into this file |
| Artifact "Lane Utilization" (prototype) | 2026-10-15 | Lane fill formula and under / optimal / over states (PRD-11) |
| Artifact "Delivery Calendar — Order Limit" (prototype) | 2026-10-14 | Lead time defaults (ORD-01). Its global monthly limit is **replaced** by the per-project cap (ORD-03) |
| Artifact "Create Order — Trucks & Loads" (prototype) | 2026-10-15 | Combine / Split per delivery, **Repeat Delivery** (every Day/Week × R, one PO), monthly allowance counter. Superseded by ORD-03 / ORD-05; Repeat is open question 17 |
| Artifact "Skema Max Load Order" (internal) | 2026-10-15 | Three axes: items per truck, grouping, repeat. Loads counted as N × R. Global allowance with manual override (now per project, ORD-03) |
| Artifact "Production Planning — Yard & Print" (prototype) | 2026-10-14 | Yard first, multi-lane select, **M1 Extra** yard for loose / spare pieces, **print all QR of one yard at once** (PRD-05, PRD-07) |
| Artifact "Stock Management — Scan Report" (prototype) | 2026-10-14 | Planned (QR printed) vs scanned per yard / date / batch, end-of-day summary, export; scan history per user (INV-01, INV-03) |
| Artifacts "JoeGreen Web Prototype", "joegreen web" ×2, "joegreen mobile" | 2026-09 to 10 | **Not checked:** compressed bundles, content not readable through the tools (only a page name "Order"). Open them in a browser to confirm nothing is missed. The `fe-html` code is the current web UI; the mobile side is now read from the `inventory-scanner` code |

**How to read a requirement.** Each one has an ID, a source (`notes`, or a meeting timestamp `[h:mm:ss]` that marks
the nearest action item or speaker turn), the current state in `fe-html`, the required behavior, and acceptance
criteria.

**Review order** (high level → detail): §0 problems, goals, milestone and its acceptance → §3 process per stage (§3.1 web + app today, §3.2 target journey and sync) → §5–8 one
requirement per menu → its acceptance criteria. Each requirement names its source. Acceptance criteria not stated in
the meeting or notes are marked *(proposed)*: confirm or strike them in review.

Status:

| Status | Meaning |
|---|---|
| **Gap** | Not built |
| **Change** | Built, must change |
| **Verify** | Probably built, must be tested against this requirement |
| **Data** | Fix in BC / master data, no code |
| **Later** | After the December milestone |

---

## 0. Goals and milestone

### 0.1 Business problem today

| # | Problem | Effect |
|---|---|---|
| P1 | Orders are keyed into BC by staff; customers cannot order themselves | Re-keying, slow order intake |
| P2 | New BC products with an unknown code letter (e.g. **T**) are skipped at sync | Orders for them never arrive; nobody sees why |
| P3 | Bulk orders are capped at a fixed 20 loads for everyone | Too low for a month of daily loads, and no control per customer |
| P4 | The planner plans, then re-enters the plan in the QR Generator and Excel | 2–3 hours of double work per planning day `[55:15]` |
| P5 | The yard has no clear instruction from the system; the plan report is "too messy" | Cutting list still made by hand in Excel |
| P6 | Auto bundle mixes products in a lane and skips lanes | Plans that the machines cannot produce |
| P7 | Planning work is lost on Back or browser close | Planner re-keys the plan |
| P8 | Stock depends on manual entry; short bundles, spare QR, repacks and breakage are not traced | Stock is not live; SO shortfalls are not visible |
| P9 | Web plans and the mobile app use different QR records (§3.2) | The packer cannot scan a QR printed from a web plan; stock on web and app differ |

### 0.2 Goals

Each goal is a business outcome. It is met when every requirement listed for it is accepted.

| Goal | Outcome | Measure (how we know) | Requirements |
|---|---|---|---|
| **G1 Self-service ordering** | Customers and sales create orders in Joe Green; nothing is re-keyed in BC | An order created on the web appears in BC as an SO with its PO number | ORD-01, 02, 05, 06, 07, 08, 09, MD-07 |
| **G2 Controlled bulk orders** | Large repeat orders stay within what the factory agreed with each customer | Loads above the project cap are rejected; only admin/sales raise the cap; repeated loads are highlighted so the customer is aware | ORD-03, 04, MD-03 |
| **G3 Complete product data from BC** | Every product the business sells can be ordered | Zero products skipped without a visible reason; mapping rules configurable (MD-01); products gone from BC become inactive (MD-08); mapped codes (e.g. T) sync | MD-01, MD-02, MD-08 |
| **G4 One-step planning** | The planner turns open SO lines into a plan, closes the SO lines in BC and gets QR labels, with no QR Generator or Excel step | No re-entry anywhere after confirming a plan; the planner's 2–3 h of double work is gone | PRD-01, 02, 05, 06, 07, 10, MD-05, SYNC-01, 10 |
| **G5 Producible plans** | Plans follow the way the yard produces | One Product ID per lane; lanes filled in the selected order; lane fill visible | PRD-03, 04, 09 (PRD-11 later) |
| **G6 Clear yard instruction** | The yard supervisor and cutter run a shift from one printout | One A4 cutting list per yard and shift (with m³), plus packing list and QR labels | PRD-08, MD-06 |
| **G7 Live inventory** | Stock moves only by QR scan and recorded adjustment, so it matches the physical stock and gaps go back to the planner | Live stock = physical count after scan in, adjustment and scan out; shortfalls and unused QR show to the planner | INV-01 to 06, §7.0, SYNC-02 to 09 |
| **G8 Process-based menus** | Users find screens by process stage | Sidebar groups: Order / Plan / Inventory Management, plus supporting groups | MD-04 |
| *G9 Plan vs actual (later)* | *Planner and management see plan vs output vs finished goods* | *After the milestone* | *INV-07* |

### 0.3 December milestone

**Scope:** the **web app** runs the flow **Order → Planning → Operation → Inventory** end to end, and the sidebar
uses the three process groups. Goals G1–G8 are in the milestone; G9 and §11 are not.

**Target:** close within about three weeks of the 2026-12-05 meeting, before Christmas 2026 `[1:47:13]`. Then live
trial, pilot and customer rollout from 2027-01-02 (§10).

| Stage | Menu group | Web screens | Done when | Open work |
|---|---|---|---|---|
| Order | Order Management | Order List & Tracking, Create Order, Order Replacement | An order with a mandatory PO, within the project's load cap, reaches BC as an SO; self collection uses split dates (ORD-01 to ORD-09) | Change: ORD-02, 03, 04, 07, 08 · Verify: ORD-01, 05, 06, 09 |
| Planning | Plan Management | SO Planning Monitor, Production Planning, Production Plan Report | The planner plans one yard and shift from open SO lines with producible lanes; work is never lost; confirming closes those SO lines in BC and generates QR labels (PRD-01 to PRD-07, PRD-09, PRD-10) | Change: PRD-01, 03, 04, 06, 09, 10 · Verify: PRD-02, 05, 07 |
| Operation | Plan Management | Cutting List (new), packing list / QR print | The planner prints one A4 cutting list per yard and shift, plus the packing list and QR labels (PRD-08) | Gap: PRD-08 |
| Inventory | Inventory Management (web) + mobile app | Stock Management, Adjustment; Role Management (Warehouse role); app Stock In / Out, Adjustment | The app scans QR from web plans; scans and adjustments show as one live stock on web and app; short bundles and unused QR go back to the planner (INV-01 to INV-06, §7.0, §7.1, §3.2) | Gap: INV-02, 03, SYNC-04, 05, 07 · Change: INV-06, SYNC-01, 02, 08 · Verify: INV-01, 04, 05, SYNC-03, 06, 09, 10 |
| Supporting | Master Data, Settings | Product Settings (panel types with dry weight and density, code mapping), Customer → Project (load cap), Settings (auto-save), sidebar | New BC codes sync; caps and auto-save are configurable; menus regrouped (MD-01 to MD-09) | Gap: MD-01, 05, 06, 08 · Change: MD-03, 04, 07, 09 · Data: MD-02 |

**Milestone acceptance: one end-to-end run** *(proposed; run on the BC UAT environment and in the demo)*:

1. Admin maps code letter **T**, re-syncs: "200 solid T45" becomes orderable (G3). Admin sets the project cap to 30
   (G2).
2. A customer creates a ~~Bulk Order~~ Duplicate Order (renamed 2026-12-19, ORD-05) of 3 loads with PO `ACME-TOWER-001`: 3 SOs appear in BC; 31 loads are rejected
   (G1, G2).
3. The planner sees the SO lines as *Not planned* in the monitor, plans M1 day shift on lanes 1–n, closes the tab
   halfway and gets the draft back, confirms: each lane holds one Product ID, lanes fill in order, SO lines are closed
   in BC, QR labels exist, and the monitor shows *Full* (G4, G5).
4. The planner prints the A4 cutting list with m³, the packing list and the QR labels (G6).
5. The packer scans the bundles in **with the mobile app** (SYNC-02). One bundle is changed from 6 to 5, and the SO line shows 1 piece remaining. One QR
   is never scanned, and the planner sees it and cancels it (G7).
6. A repack and a broken-at-loading deduction leave stock equal to the physical count. Scanning out in the app (DO
   and picking list from BC, no DO number in the app for the milestone) lowers stock (G7).
7. Nothing in steps 1–6 is keyed into BC, the old QR Generator or Excel. The sidebar shows the target groups (G8).

**Dependencies:**

- BC UAT environment and sync for SO create, SO line close and product sync (G1, G3, G4).
- QR mobile app (Chita, repo `inventory-scanner`): must scan QR from web plans (§3.2, SYNC-02); today it only reads
  QR batches. Scan in/out and adjustment exist (§7.1); the bundle quantity change
  (INV-02), QR cancel (INV-03) and a DO-linked scan out (INV-05) do not. The web and the app must agree on the
  quantity-change and QR-cancel behaviour. Action item `[1:20:11]`.
- Client decisions: all the blocking ones were decided on 2026-12-05. Open question 27: the end-to-end flow comes first; the app's Production
  environments are opened after it works, before the live trial.

Operation happens in the yard, not on screen. The yard has no web screen of its own: its web side is the printout it
receives (cutting list, QR labels) and the scans that come back through the QR app. Those screens therefore live in
Plan Management.

Current sidebar (`js/menu.js`) vs target:

| Current group → item | Target group |
|---|---|
| Orders → Order List & Tracking, Create Order, Order Replacement | Order Management (rename the group) |
| Inventory → Sales Order Planning Monitor, Production Planning, Production Plan Report | **Plan Management** (move) |
| — | **Plan Management → Cutting List** (new) |
| Inventory → Stock Management, Adjustment | Inventory Management (rename the group) |
| — | ~~Inventory Management → QR authorization (new)~~ not built: QR access stays in Role Management (decided 2026-12-05) |
| Master Data → Project Management | Keep the menu and add access under Customer Management → customer → Projects (MD-03) |
| Master Data, Reports, Settings | Kept as supporting groups |

---

## 1. Overview

The system takes a concrete panel order from the customer through production planning, the yard (M1, M2, M3, each
with day and night shifts), and into live inventory, with Business Central (BC) as the source of truth for products
and sales orders. Goals, milestone and acceptance are in §0. Reports are fine-tuned after the milestone.

---

## 2. Users and roles

Only two roles touch the system on the floor: the **planner** (plans, prints) and the **packer** (scans). Cutters and
supervisors only read printouts. Machine allocation stays with the yard supervisor, off-system.

| Role | Uses the system for | Gets from the system |
|---|---|---|
| Customer | Creates orders for their projects (self-service, Projects menu) | Order status |
| Sales / Admin | Creates orders on behalf of customers; sets per-project load cap | Order list, monitors |
| Planner (Farzana / Akhma) | Plans SO lines by yard, shift, lane; generates QR; handles unused QR | Cutting list, packing list, plan report |
| Yard supervisor | — | Cutting list: yard, lane, product, m³; deploys machines, decides overtime |
| Cutting operator | — (writes shortfall on paper) | Cutting list: lane, length, pieces |
| Packer | Scans QR on packed bundles (stock in); adjusts bundle quantity | QR labels |
| Logistics (David Chong) | Prepares DO from live stock | Live stock, picking list |
| Forklift picker | Scans bundles onto the trailer (stock out) | Picking list |
| Repacking team | Repack, recut, broken adjustments | Live stock |
| Coordinator (planner side) | Enters actual output from the returned cutting list (later, INV-07) | Planned vs actual |

Tools: customer, sales/admin, planner and logistics use the **web**. Packer, forklift picker and repacking team use
the **mobile app** (internal users only; log in needs the stock-in or stock-out permission). Printed QR labels come
from the web plan (PDF) or the app (PDF, or NIIMBOT label printer over Bluetooth).

---

## 3. The process

```mermaid
flowchart LR
    A[Create order<br/>customer / sales] --> B[(BC sales order)]
    B -->|sync| C[SO Planning Monitor<br/>what is left to plan]
    C --> D[Production Planning<br/>one yard · one shift · lanes · auto bundle]
    D -->|closes SO lines| B
    D --> E[QR labels<br/>not stock yet]
    D --> F[Cutting List<br/>per yard per shift, A4]
    F --> G[Yard: cast and cut]
    G --> H[Pack + scan QR<br/>= stock in]
    E --> H
    H --> I[(Live stock)]
    I <--> J[Adjustment<br/>repack / recut / broken]
    I --> K[DO + picking list]
    K --> L[Scan out<br/>= stock out]
    H -.->|short bundle| C
```

| # | Flow stage (§0) | Step | Who | Input | Output | Section |
|---|---|---|---|---|---|---|
| 1 | Order | Create order | Customer (self-service) or sales/admin on behalf | Project, truck, number of loads, delivery dates, products, Customer PO | Order → BC sales order | §5 |
| 2 | Planning | Plan | Planner | Open SO lines from BC | Production plan per yard + shift; SO lines closed in BC | §6 |
| 3 | Operation | Instruct the yard | Planner → yard supervisor, cutting operator | Production plan | Printed cutting list (A4) + QR labels | §6 |
| 4 | Operation | Produce & pack | Cutter, packer | Cutting list, QR labels | Bundles labelled with QR | — (shop floor) |
| 5 | Inventory | Stock in | Packer (QR mobile app) | QR scan | Live stock | §7, §3.2 |
| 6 | Inventory | Adjust | Logistics / repacking team | Broken, short, recut, repack | Corrected stock and QR | §7, §3.2 |
| 7 | Inventory | Deliver | Logistics (DO) → forklift picker | DO, picking list | Scan out = stock out | §7, §3.2 |
| — | (supporting) | Configure | Admin / sales / planner | Products from BC, project caps, settings | Rules the stages above use | §8 |

### 3.1 Whole flow: web + mobile app

Which tool runs each step today, and what is still missing. "App" = the mobile app in `inventory-scanner`; its
screens are tabs **Home** (Stock In / Stock Out), **Planning**, **Adjustment**, **Profile**.

| # | Step | Web (`fe-html` / `fe-feat-166`) | Mobile app today | Bundle status after | BC effect | Missing for the whole flow |
|---|---|---|---|---|---|---|
| 1 | Create order | Create Order | — | — | SO created | ORD-02, 03, 04, 07 |
| 2 | Plan open SO lines | SO Planning Monitor, Production Planning (yard, shift, lanes, auto bundle) | — | — | SO lines closed | PRD-01 to 06 |
| 3 | Generate QR | Plan processed → one QR per bundle | **Planning** tab: create a QR batch by hand (Product + Length + pieces per bundle + Due Date + BC Resource), no SO | `QR_GENERATED` | App batch creates a **BC Production Order** (async; status Pending / Syncing / Synced / Failed) | How the two paths relate: open question 24 |
| 4 | Print | QR labels per yard (PDF), Cutting List, packing list | Batch PDF save / share / print; NIIMBOT direct label print | `QR_GENERATED` | — | Cutting List and packing list (PRD-08) |
| 5 | Cast, cut, pack | (paper cutting list) | — | — | — | — |
| 6 | Stock in | Inventory Management: scan modal for **plan** bundles (`/inventory-movements/stock-in`); Stock Management: list, undo, retry BC entry for **QR batch** bundles | **Stock In**: scan up to 100 bundles, review, submit; receipt per bundle | `IN_STOCK` | Production output posted (async) | Quantity change at scan (INV-02) |
| 7 | Track plan vs scanned | Production Plan Report: planned vs stocked per lane; **Validate lane** marks unscanned bundles `INVALID` and returns their pieces to the SO | Planning list/detail: Valid / Invalid bundles, Stock In and Stock Out progress (Not Started / Partial / Full / N/A), filter by Stock In status | — | — | Same view for web plans; keep / cancel unused QR (INV-03) |
| 8 | Adjust | Adjustment, Broken Product | **Adjustment**: scan source bundles, then repack (same length), recut (shorter) or crush (no result); new QR for results | Sources `INVALID`; results `QR_GENERATED` | — | Reason; shortfall back to the SO (INV-02, INV-04) |
| 9 | Deliver | Inventory Management scan modal (`/inventory-movements/stock-out`) for plan bundles; DO / picking list: not in this system | **Stock Out**: scan `IN_STOCK` bundles, submit (manual stock out, no DO) | `STOCK_OUT` | — | DO / picking list link (INV-05) |
| 10 | Access | Role Management (permissions) | Login checks stock-in / stock-out permission; each tab checks its own | — | — | Seeded Warehouse role (INV-06) |

Environments: the app has Staging SG / MY / ID; **Production is locked** in the app until real endpoints are added
(open question 27). Scan drafts are kept on the phone per flow, account and environment, and survive a restart;
they are not an offline queue (submit needs network).

### 3.2 Target journey and web ↔ mobile sync (SYNC)

Source: transcript `[55:15]`–`[1:47:13]`. The meeting's journey is the **target**: the planner plans once on the
web, and the **same QR** goes through the yard and the mobile app into one live stock. "Once you do the planning,
the QR can generate … no need to do double job" `[1:42:42]`; scan in, scan out, adjustment and QR authorization are
inventory, done with the QR app `[1:42:42]`; the app's scan in/out function does not change `[1:47:13]`.

**Why sync is needed: the backend has two inventory paths today** (`backend-feat-166`, read 2026-12-05):

| | Path A: QR batch (old QR Generator) | Path B: production plan (new) |
|---|---|---|
| Made by | App Planning tab (`POST /qr-batches`) | Web Production Planning (plan processed) |
| QR records | `QrBatch` / `QrBundle` | `ProductionPlanning…Bundle` (per lane / PO line) |
| Linked to SO, yard, lane, shift | No | Yes |
| BC Production Order | One per batch | One per lane, plus one EXTRA PO |
| Scan lookup | `GET /qr/bundle/:code` | `GET /inventory-bundles/lookup` |
| Stock in / out | `/stock-movements/stock-in`, `/stock-out-manual` | `/inventory-movements/stock-in`, `/stock-out` |
| BC output posted on stock in | Yes (retry on web) | Not seen in the code: verify |
| Adjustment (repack, recut, crush) | Yes (`/adjustments`) | No |
| Unused QR | Shown as progress only | Validate lane → `INVALID`, pieces back to the SO |
| Used by | **Mobile app** | **Web** (Inventory Management scan modal, Production Plan Report) |

So today a QR printed from a web plan **cannot be scanned by the mobile app**, and a bundle made in the app does not
belong to any plan or SO. The requirements below close that gap; each one lists the side that changes.

**Target journey** (one QR from plan to delivery):

| # | Step (transcript) | Who, where | Must be true |
|---|---|---|---|
| J1 | Plan SO lines per yard and shift; QR generated with the plan `[55:15]` | Planner, web | SYNC-01 |
| J2 | Print cutting list (A4) and QR labels `[1:01:41]` | Planner, web (cutting list, PDF) or app (NIIMBOT labels; app only) | PRD-08, SYNC-03 |
| J3 | Pack, stick QR, **scan = stock in** `[55:15]` | Packer, app | SYNC-02 |
| J4 | Short bundle: change 6 → 5 at scan, shortfall back to the SO `[1:20:11]` | Packer (authorised), app | SYNC-05 |
| J5 | Unused QR back to the planner: keep or cancel `[1:20:11]` | Planner, web; app rejects cancelled QR | SYNC-06 |
| J6 | Repack, recut, broken = inventory adjustment `[1:42:42]` | Repacking team, app (web also) | SYNC-04 |
| J7 | DO → picking list → scan onto trailer = stock out `[1:42:42]` | Logistics, picker, app | SYNC-07 |
| J8 | Live stock and plan progress the same on web and app | Everyone | SYNC-08 |
| J9 | Same users and permissions on both (QR authorization) `[1:42:42]` | Admin, web | SYNC-09 |

#### SYNC-01 One QR source: the web plan — Change (app, backend)

Production plans are created and managed on the web. The mobile **Planning** tab lists web plans (plan code, date,
yard, shift, lanes, Stock In progress) and their bundles in read-only mode for viewing and printing bundle QR labels.
Remove mobile **Create Production Plan** access for all roles, including the former admin fallback (Q16, Q24,
superseded 2026-12-11).

The mobile Planning list shows the product name and description alongside the item or product code so operators
can identify products by name. Source: `workflow/feedback/wa-feedback#2.md`.

The plan detail in the app groups bundles by lane (lane, product, length, bundles, stocked in).
**Decided 2026-12-12 (user)** Mobile Plan Detail shows only Stock In progress, matching Penpot boards 07, 07b and 07c.
Stock Out counts remain available to the web report and stock history.

The mobile Planning list filters by **date** (the plan's production due date), **yard** and **shift**, the three
things a plan is made for, next to search and the Stock In status filter (user request 2026-12-11).

Acceptance: a plan processed on the web appears in the app's Planning list with the same code, yard, shift and
bundle count; lane totals in the app equal Production Plan Report; an authorized user can view and print its bundle
QR labels from mobile Planning. Production Plan creation is available exclusively on the web, including for admins.

#### SYNC-02 App scans plan QR for stock in and out — Change (app)

App Stock In / Stock Out look up and submit plan bundles through the same endpoints the web uses
(`/inventory-bundles/lookup`, `/inventory-movements/stock-in`, `/stock-out`). Old QR-batch bundles still scan
(open question 12; default: both paths accepted until old stock is gone). The scan screens and drafts stay as they
are `[1:47:13]`.

First Stock In of a plan QR requires its own recorded print or download on web or mobile. Re-entry, adjustment results and legacy batches retain their existing rules.

Acceptance: a QR printed from a web plan scans in on the app → bundle `IN_STOCK`, the lane's stocked count goes up
in Production Plan Report, and the item's live stock goes up on the web; the same bundle scanned again is rejected;
an old QR-batch label still scans in.

#### SYNC-03 Same label on web and app — Verify (app, backend)

The QR payload and bundle code of a plan bundle follow the format the app parser accepts (`panel-item-code-contract`),
so both the web PDF and the app's NIIMBOT print produce a label the app can scan. The label shows the customer
`[1:20:11]`.

Acceptance: print one plan bundle from the web (PDF) and from the app (NIIMBOT); both scan in the app and on the web.
NIIMBOT print is app-only (**Decided 2026-12-06 (user)**); the web shows the printed / scanned counts live.
**Confirmed 2026-12-11:** users can print web-plan bundle QR labels from **Mobile → Planning → Plan Detail**.
**Decided 2026-12-29 (Owner, PM-INV-06):** Adjustment result labels use the same layout and print REPACKING or
RECUTTING where the planning label prints the lane (INV-04).

#### SYNC-04 Adjustment works on plan bundles — Gap (backend, app, web)

Repack, recut and crush accept plan bundles as sources (today `/adjustments` reads only QR-batch bundles). Results
get new QR in the same path, so they can be scanned and stocked out later. Web and app show the same adjustment
records. Repack-to-fewer and crush require a reason (INV-04, Q26).

Repack and recut result QR labels are available in the same mobile **Adjustment** detail that produced them.
Workers with `inventory.qr_batch.print` can print the generated labels directly from this detail, including when
opened from the Adjustment list (user feedback 2026-12-12). Crushing alone produces no new label.

**Decided 2026-12-29 (Owner, PM-INV-03, PM-INV-06):** web and app reject the same Adjustment that would put two SO
lines in one original-length result bundle, show the same message and keep the form (INV-04). Both print REPACKING or
RECUTTING on result labels and show the source lane in Adjustment Detail.
**Decided 2026-12-29 (Owner, PM-INV-07, PM-INV-08):** web and app block the same recut lengths and the same bundles
above the product maximum, with the same messages; the shared API rejects them too (INV-04).
**Decided 2026-12-30 (Owner):** web and app accept only `IN_STOCK` bundles as Adjustment sources. A `QR_GENERATED`
bundle, planned or an Adjustment result that is not stocked in yet, is rejected at scan and on Save with
"This bundle is not in stock yet. Stock In it first." The shared API rejects it too, nothing is
written and the form keeps its contents (INV-04). A different count at Stock In stays with Adjust quantity (SYNC-05).

**Owner decision 2026-12-28, superseding the scanner shortcut.** Start repacking, recutting and crushing from Adjustment. Use Adjust quantity in Stock In Summary for a count correction on the same QR (label renamed from Custom quantity by owner decision 2026-12-28). A mixed adjustment keeps only original-length results against the SO. Return the uncovered original PCS once. Shorter results enter separate inventory on receipt. Record a reason for recutting, crushing or a short repack.

Acceptance: repack a stocked plan bundle 6 → 5 in the app; the source becomes `INVALID`, the new 5-pc QR scans in,
live stock equals the physical count on web and app, and the record shows on the web Adjustment list. Open the
mobile Adjustment detail and verify the result QR is available for repack and recut.

**Web Adjustment follows the mobile flow (2026-12-23, prototype).** Scan sources (maximum 100, newest first, total
bundles and pieces, Remove and Clear All with confirmation, draft kept on the device), then Before → After per source
group: a new result row defaults to the source length, 1 bundle and the product's maximum pieces per bundle.
Each result shows **Repacking** or **Recutting**, a group without results shows **Crushing**, and ~~a length outside the
product's minimum / step is an amber warning only~~ (superseded 2026-12-29, PM-INV-07 in INV-04: it blocks Save) (a length over the source, a duplicate length + pcs, a total over
the source or an unfittable allocation blocks Save). Every save opens a **Confirm Adjustment** dialog summarizing each
group and noting leftover material recorded as crushing. Leaving the form asks **Discard Changes?** only when a result
row or a reason is filled; Escape on the confirmation closes only that dialog. The web
Adjustment detail shows the result bundle QR and, with `inventory.qr_batch.print`, **Print QR labels** for results
that are not `INVALID` / `CANCELLED`; crushing alone produces no label. Camera / torch is not built on
web; the web prints labels, not NIIMBOT. The Adjustment list is unchanged (already broader than mobile).

#### SYNC-05 Bundle quantity change at scan — Gap (backend, app)

The packer with the adjust permission changes a plan bundle's quantity at Stock In, down (6 → 5) or up (6 → 7), with a
reason; stock records the packed count; a missing piece goes back to the SO line as remaining to plan (INV-02). The web shows the same change.
In the mobile mock, Review Stock In shows planned and packed pieces side by side. A changed count requires a reason
and stays in the scan draft until the packer confirms Stock In.

**Web Stock In follows the mobile flow (2026-12-23, prototype).** The Stock In scan modal keeps its draft when closed
and clears it after a confirmed submit or Clear All; it signs out without leaving a draft. It shows Total Bundles,
Total Planned and Total Packed, and a summary ~~per item + BC order + line~~ (superseded 2026-12-29, below) with the packing instruction. A changed
packed count must be a whole number of at least 1, within the product's `maxPcsPerBundle` (not for Extra since 2026-12-29), and carry a reason; until
every changed bundle in the list meets this, **Confirm Stock In** stays locked and the message says why (journey 1.26). The receipt shows Total,
Completed, Failed and pieces. Stock Out does not use a draft.

**Decided 2026-12-29 (Owner, PM-INV-01): Stock In Summary groups per Item + Planning**, on web and mobile, the same as
the backend. Two plannings of one item are two rows, told apart by the planning code; lanes and BC orders of one
planning and item share a row. Bundles without a planning (QR batch) keep item + BC order + line. Lane, packing and BC
order stay on the bundle rows that show them. Stock Out grouping and movement history do not change.

Acceptance: as INV-02, done from the app; the SO Planning Monitor shows 1 remaining; a packer without permission
cannot change it.

#### SYNC-06 Unused QR handled once, seen on both — Verify (web), Change (app)

The planner closes a lane with **Validate lane** in Production Plan Report (exists: unscanned bundles become
`INVALID`, their pieces go back to the SO). The app shows those bundles as invalid and rejects them at scan. "Keep for
the next plan" is open question 2.

Acceptance: plan 10 bundles, scan 9 in the app, validate the lane on the web → 1 bundle `INVALID`, SO line shows its
pieces as remaining, scanning that QR in the app is rejected with a clear message.

**Decided 2026-12-29 (Owner, PM-INV-04):** scanning original-length Adjustment results in the app counts toward the
lane of the original bundle (INV-03). Validate lane also invalidates the lane's original-length result QR that are
still unscanned and returns their SO pieces; the app rejects them at scan like any invalid bundle.
Since 2026-12-30 an Adjustment starts only after Stock In (INV-04), so counting replacements toward the lane of the
original applies to records saved before that date. Validate lane, the statuses and the SO returns are unchanged.

**Decided 2026-12-29 (Owner, PM-INV-09):** the **Historical shortfall** of a lane measures the first receipt from
production: planned pieces minus pieces received at Stock In (or through the replacements of an original adjusted
before Stock In; since 2026-12-30 only in existing records, INV-04). Pieces that were received and later returned to the SO by an Adjustment do not add to it. Example:
planned 6, received 6, an Adjustment then returns 2 to the SO → shortfall 0, Adjustment Return 2, Returned to SO 2.
A bundle received short through Adjust quantity (6 → 5) is a shortfall of 1, also when an Adjustment later returns
more. Returned to SO, Adjustment Return, lane status and Validate lane do not change. This replaces the prototype
behaviour before 2026-12-29, which counted those returned pieces as shortfall (2 in the example); that rule was
never written down here.

#### SYNC-07 Stock out against a DO — Gap (backend, app), decision open

The picker scans bundles onto the trailer against a DO / picking list; stock goes down on web and app (INV-05). Until
the DO source is decided (open questions 6, 25), the app scan out on plan bundles uses `/inventory-movements/stock-out`
without a DO.

Acceptance: scan out 2 plan bundles in the app → web live stock −2 bundles' pieces, lane Stock Out progress updates;
a bundle never stocked in is rejected.

#### SYNC-08 One live stock and one history — Change (backend, web, app)

Stock Management (web) and the app read the same stock: for each item, pieces from plan bundles plus old QR-batch
bundles, with one movement history that shows the source (plan / QR batch / adjustment) and who scanned. Plan
progress (planned, stocked in, stocked out, invalid) is the same number on web and app.

Mobile **Stock In / Stock Out History** shows the signed-in worker's own recorded transactions. Each entry shows the
movement type, panel description, length, quantity in pieces, and transaction date and time. Read from the shared
stock movement records so the reported quantity matches the amount posted to stock.
The worker filters the history by transaction date: Today (default), Yesterday, Last 7 days, All, or a From–To range;
the list shows the transaction count and the Stock In and Stock Out pieces for the chosen dates (user request 2026-12-11).
Mobile Home shows **Recent activity**: the worker's last 3 history entries with a link to the full Stock History
(user request 2026-12-11).

Acceptance: after the steps in SYNC-02 to SYNC-07, the web item stock, the web plan report and the app batch/plan
detail agree on the counts they display, with one history row per movement. Complete a Stock In and a Stock Out in the app and
verify both entries and their recorded quantities in that worker's history. Sign in as another worker and verify
their history contains their own transactions.

#### SYNC-09 Same users and permissions — Verify (web)

The app uses the web's users, roles and permission codes (`inventory.stock_movement.*`, `inventory.repacking.*`,
`inventory.qr_batch.*`); Role Management on the web is where they are granted (INV-06, decided 2026-12-05), through the Warehouse role. A permission removed on the
web takes effect in the app at its next permission load.

Acceptance: remove `inventory.stock_movement.stock_in` from a role on the web → that user cannot log in to the app
(if they also lack stock out) or sees no Stock In.

#### SYNC-10 BC from one path — Verify (backend)

A web plan creates the BC Production Orders (per lane, plus EXTRA) and stock in of its bundles posts the BC
production output, as the QR-batch path does today. No production is posted twice when both paths exist.

Acceptance: stock in one plan bundle → one BC output entry against the lane's Production Order; a failed post can be
retried from the web.

**Mockup (`fe-html`), 2026-12-06.** The mobile Planning list uses the web plan code and shows yard, shift and
bundle lanes. Both mocks submit stock movements against the same bundle records. Free use persists locally,
while Journey 1 carries its own order, plan and movements between Web and Mobile in the same browser tab.
Free use and Journey handoff write changes against the same sampled seed to keep browser storage small.
The guide runs from customer order through review of the cutting and packing lists, partial stock-in, lane validation
and stock-out. The walkthrough uses five Product IDs from two processed plans in the same yard and shift.
The prototype also demonstrates authorized quantity corrections in Web and Mobile, audit history, Undo and a mock
production output retry. A successful mock BC confirmation releases the same SO to the Planning Monitor and the
planning wizard in Free Use. The closure scenario applies a simulated BC response and retains the order and history.

**Status, side to change, and where the tasks are** (plan tasks in `docs/plan/`, log in
`docs/plan/requirement-changes.md`):

| Req | Status | Changes in | Backend item | Plan tasks |
|---|---|---|---|---|
| SYNC-01 | Change | App, backend | B11 | `inventory-planning/production-plan-report.md` SYNC-01.1–01.4 |
| SYNC-02 | Change | App | B11 | `inventory-stock/inventory-management.md` SYNC-02.1–02.3 |
| SYNC-03 | Verify | App, backend | — | `production-plan-report.md` SYNC-03.1–03.4 |
| SYNC-04 | Gap | Backend, app, web | B12 | `inventory-stock/adjustment.md` SYNC-04.1–04.4 |
| SYNC-05 | Gap | Backend, app | B13 | `inventory-management.md` SYNC-05.1–05.3 |
| SYNC-06 | Verify (web) / Change (app) | App | — | `production-plan-report.md` SYNC-06.1–06.3 |
| SYNC-07 | Gap, decision open | Backend, app | — | `inventory-management.md` SYNC-07.1–07.2 |
| SYNC-08 | Change | Backend, web, app; mockup shared store | — | `inventory-management.md` SYNC-08.1–08.4 |
| SYNC-09 | Verify | Web | — | `inventory-stock/qr-authorization.md` SYNC-09.1–09.2 |
| SYNC-10 | Verify | Backend | B14 | `production-plan-report.md` SYNC-10.1 |

Backend items (also in the plan log): **B11** app Stock In / Out and Planning use plan bundles and plans
(`/inventory-bundles/lookup`, `/inventory-movements/*`), QR-batch bundles still scan; **B12** `/adjustments` accepts
plan bundles; **B13** bundle quantity change callable from the app, shortfall back to the SO; **B14** plan-bundle
stock in posts BC output against the lane's Production Order, with retry.

**Delivery order** *(proposed)*: in the mockup, the shared store first (SYNC-08.1). Then SYNC-02 and SYNC-03 (the app
can scan web-plan QR: the minimum for the journey), then SYNC-06, SYNC-08, SYNC-10, then SYNC-01, SYNC-04, SYNC-05,
SYNC-07.

---

## 4. Rules that hold across stages

**BC is the source of truth** `[35:59]`

- Products and sales orders come from BC. The system does not edit synced product data (only publish/unpublish).
- SOs are not closed by hand here: an SO closed in BC disappears on the next sync; an SO line planned here is closed
  in BC by the system.
- A product with no master or code mapping is **skipped** at sync, and so are orders for it.

**Plan ≠ actual** `[1:20:11]`

- Plan quantity, production output and finished goods can all differ (crack, broken at lifting): e.g. 100 planned,
  99 cast, 98 packed.
- The difference is captured by QR scans and adjustments, never by editing the plan.
- Planners may plan 3–4 extra pieces to cover expected breakage; the extra is kept aside for replacement/repacking.

**Lane and bundling rules** `[48:20]–[51:33]`

1. A lane holds **one Product ID only**. Product ID fixes product type (PC, PS, XC…), thickness, diameter,
   hollow/solid and wire/non-wire, so none of these can mix.
2. Lengths **may differ** within a lane: group by length, **longest first, then shorter** to fill the balance.
3. Lanes fill in the order the planner selected them; the next lane starts only when the current one is full.
4. Lane length is used to compute the balance so the planner can add pieces; the cutter may cut in any order.

**QR and stock lifecycle**

| Stage | Bundle status (backend / app) | Trigger | Stock effect |
|---|---|---|---|
| Generated | `QR_GENERATED` | Plan processed (web) or QR batch created (app) | None |
| Printed | `QR_GENERATED` | Planner prints labels (PDF or NIIMBOT) | None |
| Stocked in | `IN_STOCK` | Packer scans the packed bundle (app Stock In accepts `QR_GENERATED` or `STOCK_OUT`) | + bundle quantity |
| Adjusted | source → `INVALID`, results → new `QR_GENERATED` | App Adjustment: repack, recut, crush (~~sources may be `QR_GENERATED` or `IN_STOCK`~~ superseded 2026-12-30: sources must be `IN_STOCK`, INV-04) | Source out, results in once scanned; *required:* shortfall returns to the SO |
| Stocked out | `STOCK_OUT` | Picker scans an `IN_STOCK` bundle (app Stock Out); *required:* against a DO | − bundle quantity |
| Cancelled | `CANCELLED` | Exists in the app's status list; no screen sets it yet | None; *required:* pieces back to the SO (INV-03) |
| Unused | (stays `QR_GENERATED`) | Never scanned after production | Kept for next plan or cancelled (INV-03) |

A bundle that was stocked out can be stocked in again (e.g. returned); the batch keeps both milestones.

**Floor terms: Replacement, Repacking, Recutting** `[1:01:41]`–`[1:42:42]`, notes ("Replacement, Repacking")

**Decided 2026-12-06 (user):** these words are used often in the meeting ("repack" 16×, "replace" 8×, "recut" 8×), so each meaning is
covered **explicitly, under its own name**, on screens, menus, reports and printouts, not only as "Adjustment"
(open question 1).

| Term | Meaning in the meeting | Who, where | Covered by |
|---|---|---|---|
| **Replacement** (customer) | Panels delivered broken or short; the customer claims replacement pieces | Customer / admin, web **Order Replacement**; report Customer Complaint / Panel Replacement | ORD-09 |
| **Replacement** (at loading) | A piece breaks at loading; logistics takes it out and puts in a good one from stock, the label stays, stock −1 `[1:20:11]` | Logistics / repacking team, app or web **Adjustment → Repacking** (source bundle loses one piece) + Broken Product | INV-04 (S7) |
| **Replacement** (spare) | The planner plans 3–4 extra pieces, kept aside "for replacement, for repacking" `[1:20:11]` | Planner, Production Planning (extra / M1 Extra) | §4 Plan ≠ actual, PRD-05, open question 18 |
| **Repacking** | Take pieces out of one bundle and put them into another, or redo a bundle with fewer pieces; new QR for the result `[1:01:41]`, "QR repacking … under adjustment" `[1:20:11]` | Repacking team (Warehouse role), app and web **Adjustment → Repacking**; planner's **re-packing list** | INV-04 (S5), SYNC-04, PRD-08 |
| **Recutting** | Cut a panel to another (shorter) length to fill a short line; old item out, new item in `[1:20:11]` | Repacking team, **Adjustment → Recutting**; planner's **re-cutting list** | INV-04 (S6), SYNC-04, PRD-08 |

---

## 5. Order Management

Stage 1. Actors: customer (self-service, Projects menu) and sales/admin (Orders menu, on behalf of the customer).
Both use the same order wizard (`js/pages/projects/order-form/`).

### ORD-01 Self-service ordering by day or week — Verify

Source: notes. The customer creates their own order; the order reaches BC through the integration.

- Delivery period **Day** → one order for one date. **Week** → many loads/orders across that week.
- Dates earlier than the allowed lead time, and blackout dates from Delivery Calendar, cannot be picked.
- Lead time is set in Settings → Delivery Calendar: **Delivery** minimum days between order and delivery date
  (prototype default 7), **Self Collection** minimum days to collection (default 0). Self collection dates are
  split by panels and accessories (ORD-07).

Current: `deliveryPeriod` DAY/WEEK, lead time and blackout dates exist in the wizard (`order-form.js`). Acceptance:
test both periods end to end as a customer; earlier/blackout dates are rejected. Open question 4 decides whether the
lead time must be configurable per project.

### ORD-02 Customer PO Number is mandatory — Change

Source: notes and [local recording 12:01–14:58](transkrip-audio-recording-rapi.md#00002443-pembahasan-sebelum-sesi-zoom), clarified by the user on 2026-12-07.

- Customer PO Number is required on create (customer and admin).
- Placeholder: `COMPANY-PROJECT-XXX`.
- Reject a new order submission when its entered Customer PO Number exactly matches a value already submitted.
  Compare the input (`customerPoBase`) before the system adds a suffix. Check once per submission so a Duplicate Order (named Bulk Order before 2026-12-19)
  can still create multiple orders from the same input. The comparison scope across customers or projects remains
  to be confirmed.

Current: optional (empty shows `-` in review), placeholder `e.g PO-2026-001`, max 25 chars (`order-form.js:78`).
Acceptance: the wizard cannot go past the step with an empty PO and shows an inline error; the placeholder reads
`COMPANY-PROJECT-XXX`; a legacy order without a PO still opens for edit. Submit the same PO input twice for one
project. The second submission shows a duplicate PO error and creates no order, even though the saved PO has a
generated suffix. A similar input with a different value passes the duplicate check.

### ORD-03 Number of loads capped per project — Change

Source: notes, `[10:58]`–`[20:07]`.

- The maximum number of loads in one order is set **per project** by admin/sales, agreed at project kickoff from
  the customer's delivery pattern (e.g. 1–2 loads/day for a month ≈ 30–60 loads).
- Customers cannot exceed the cap. To order more they create a new PO, or admin raises the cap ("open up").
- The setting lives on the project, reached from Customer Management → the customer → project (MD-03).

This replaces the October "Order Limit" design (one global cap of N loads per month or week for all customers, in
Delivery Calendar). The manual-override idea from that design stays: admin raises the cap temporarily for a trusted
customer.

**Decided 2026-12-05 (user):** one cap per project (not per month) (open question 3).

Current: hard-coded `max="20"` on `numberOfTrucks` (`order-form.js:83`). Acceptance: the cap comes from the active
project; a project without a cap falls back to 20; the error message names the cap; admin can change the cap and the
new value applies to the next order. *(proposed)* The cap is checked on edit as well as on create; lowering the cap
does not change orders already submitted.

### ORD-04 Highlight the number of loads on multi-load orders — Change

Source: notes, `[27:51]`.

When the order repeats items over many loads (~~Duplicate loads / Bulk Order~~ Bulk Order / Duplicate Order, renamed 2026-12-19, ORD-05), the number of loads and the resulting
order count must be **highlighted** on the order-type step and on the review step, so the customer is aware they
are ordering e.g. 20 loads of the same items. ~~*(Clarified 2026-12-05: the point is awareness, not red; red stays
for errors.)*~~ Superseded: **Decided 2026-12-06 (user, following client feedback):** the load count is **red, bold and highlighted**
(client: "Highlight in Red n Bold as it's duplicated 20 loads", 11:26). This includes the line under TOTAL WEIGHT
on the review step, e.g. "**20 loads × 33,970.48 KG per load**" (screenshot 11:26:48).

Current: plain badge (`N orders` / `1 order`); the mockup shows an info callout (not red). Acceptance: whenever loads
≥ 2, the order-type step and the review step show the number of loads and what it creates (one order, or N separate
orders) in **red bold text on a highlighted background**, and the review TOTAL WEIGHT line "N loads × X KG per load"
is red, bold and highlighted. With 1 load the text is normal.

### ORD-05 Order types behave as agreed — Verify

Source: `[10:58]`–`[20:07]`. With N loads:

| Type | Customer enters | Result |
|---|---|---|
| Individual loads | Items for all N loads (each load can differ) | 1 order under one Customer PO, containing all N loads |
| ~~Duplicate loads~~ **Bulk Order** (`REPEAT`) | Items for one load | 1 order, same items every load |
| ~~Bulk Order~~ **Duplicate Order** (`SPLIT`) | Items for one load | N orders, one per load, same items |

**Decided 2026-12-19 (client, WA feedback #3):** Bulk Order creates one order with multiple loads. Duplicate Order creates multiple
single-load orders with the same quantity. The two names are swapped; "Duplicate loads" is no longer used. Enum values, payload,
number of orders and weight calculation do not change. Decisions, transcripts and journals dated before 2026-12-19
use the old names.

**Confirmed 2026-12-07 (user):** In the meeting example, 24 individual loads are saved together in one order
under one PO. Each load can have different items and quantities.

Truck weight per load is checked against the truck's tolerance band. **The sources disagree** (open question 15):

| Source | Under-load | Over-load |
|---|---|---|
| Meeting `[3:53]–[10:58]` | "Under bound, make order, cannot" | "When this is overload, it still can be next. The final happens on the review" |
| Claude Doc (2026-12-05) | Cannot submit | Flagged at review |
| Current code | Allowed after ticking "Additional charges may apply" (`order-form.js:174`, `:228`) | Blocks moving on (`order-form.js:251`) |

**Decided 2026-12-05 (user):** the current code is right (open question 15). **Under-load**: the order can be submitted after the
customer ticks the confirmation checkbox on the summary (review) step. **Over-load**: blocked at the Select Panel
step; the customer cannot press Next until the load is within the truck's tolerance. The meeting wording above is
superseded.

The October design ("Create Order — Trucks & Loads", "Skema Max Load Order") also had **Repeat Delivery**: the
same delivery repeated every Day/Week × R under one PO, counted as N × R loads. Bulk Order (then named Duplicate loads) covers part of
this. **Decided 2026-12-06 (user, recommendation):** Repeat Delivery is not built; Duplicate loads + Bulk Order (names before 2026-12-19) + the project cap cover it (open question 17).

Acceptance: each type tested with N = 1, 2 and the project cap; an under-load order submits only after the summary
checkbox is ticked; an over-load blocks Next on the Select Panel step.

### ORD-06 Product length limited by master data — Verify / Data

Source: `[27:51]`–`[33:21]`. Length input is limited to the product's min/max from master data (e.g. max 5,200 mm).
The wrong 7,710 mm maximum came from BC data and is fixed in BC, then re-synced (MD-02).

Panel length, width, thickness and diameter use whole millimetres (`lengthMm`, `widthMm`, `thicknessMm`,
`diameterMm`). `minLengthMm` and `maxLengthMm` come from Product Master. A new panel defaults to a 50 mm
`lengthStepMm`; orders use the step configured for the product.

Current: wizard validates against `maxLengthMm` (`order-logic.js:17`). Acceptance: an out-of-range length cannot be
submitted; after the BC fix, product 164 shows max 5,200.

### ORD-07 Self collection: separate dates for panels and accessories — Change

Source: notes ("Self Collection", lines 36–38). Also: Delivery Calendar artifact (2026-10-14) for the collection lead
time; current behavior from `fe-html`.

- **Panels:** the collection date follows the "block date" in **Settings → Delivery Calendar**, the same as e-order
  delivery: the earliest date is the **Delivery** lead time, and dates in **Blackout Dates** (Holiday / Operational
  Issue) cannot be picked. *(Decided 2026-12-05.)*
- **Accessories:** the collection date can be **today**: no lead time *(decided 2026-12-05)*. *(proposed)* Blackout
  Dates do not block accessory collection.
- An order with both panels and accessories therefore has a separate collection date for each ("split date").
- **Decided 2026-12-05 (user):** it stays **one order** with two dates (open question 14). Every order may hold panels and
  accessories; only **self collection** lets the accessory date be today. Delivery orders use the block date
  (lead time + Blackout Dates) for everything.
- Unchanged: self collection is allowed per project (mode None / Panel only / Accessory only / Both) and per allowed
  product (switch in Project); it has no truck, number of loads or order type, so ORD-03, ORD-04 and ORD-05 do not
  apply.

Current: one collection period for the whole order, using the Self Collection lead time (default 0) and
blackout dates (`order-form.js:81`, `order-logic.js:83`). Both are configurable but global, in Settings → Delivery
Calendar: Lead Time Settings (`delivery.leadTimeDays`, `collection.leadTimeDays`) and Blackout Dates. The backend
rejects any order, delivery or self collection, panel or accessory, whose dates overlap an active blackout, when
blackout validation is on (`OrderValidationHelper.ts:128`). So today accessories cannot be collected on a blackout
date either; the Product step shows for Panel only / Both and the
Accessories step for Accessory only / Both.

Acceptance:

- With self collection on, panels cannot get a collection date earlier than the lead time, or on a blackout date.
- With self collection on, accessories can be given today's date.
- An order with both shows and saves two collection dates, one for panels and one for accessories, and the review
  step shows both.
- A project with mode None still cannot turn self collection on.
- **Decided 2026-12-06 (user, following client feedback):** the two date fields are titled **Collection Period for Panel** and **Collection Period
  for Accessories** (screenshot 11:50:47: "Choose" struck out); the panel field shows the lead-time hint.
- **Decided 2026-12-07 (user):** For a new self-collection order, enter valid collection dates for the product
  categories needed. A panel period enables panel selection. An accessory date enables accessory selection for a
  project that allows both categories. An accessory-only project uses its accessory collection period. At least one
  category needs dates before proceeding. An undated category's selection step explains which dates to enter and
  offers a return to Information. Review and the saved order use the collection dates of the items ordered.

Open question 14 is decided: one order with two dates.

### ORD-08 Create Order section titles — Change

Source: client feedback `feedback/client#1.md` ("Rename the selection in E order", 11:23; screenshots 11:23:47, 11:25:01).
**Decided 2026-12-06 (user, following client feedback):** the Product and Accessories steps use plain words for what the user does:

| Step | Today (`fe-feat-166`, `fe-html` `order-form.js:128`) | New title |
|---|---|---|
| Product | List of Panel | **Select Panel Type** |
| Product | Chosen of Panel | **Input Order** |
| Accessories | List of Accessories | **Select Accessories** |
| Accessories | Choose Accessories | **Input Order** |

The empty states follow (**Decided 2026-12-06 (user, recommendation)**): "Select List of Panel First" → "Select Panel Type First", "Select List of
Accessories First" → "Select Accessories First".

Acceptance: customer and admin Create Order (and edit) show the four new titles; no screen still shows "List of
Panel", "Chosen of Panel", "List of Accessories" or "Choose Accessories".

### ORD-09 Order Replacement (customer replacement claim) — Verify

Source: notes ("Replacement, Repacking"), `[1:20:11]` (broken at loading, "ship short … may become a replacement
claim"), open question 1. The customer claims **replacement** pieces for panels delivered broken or short. Built
today: Order Replacement for customers (Projects) and admins (Order Management) and the Customer Complaint / Panel
Replacement report (`fe-html` `js/api/replacementClaims.js`, `orders/order-replacement`).

- The screens use the word **Replacement** (menu, page title, claim status), as the floor does.
- A short delivery noted on the DO (INV-04 S8) can be claimed for its missing pieces.
- The prototype demonstrates both cases using the order and Stock Out from Journey 1.7. A simulated delivery note
  shows the ordered, shipped, and missing panel quantities. The Customer Complaint / Panel Replacement report reads
  the same claim records reviewed by Admin.

Acceptance: a customer creates a replacement claim on a delivered order; admin approves or rejects it; the claim
shows in the Customer Complaint / Panel Replacement report; a claim for a short-shipped piece is possible.

### ORD-10 Postal code is optional — Change

Source: WA feedback #3, 2026-12-19.

- Postal Code is optional in **Edit Shipping Address**, for customer and admin, on Create Order and Edit Order. An order
  can be submitted without it. Company, project, address and contact stay required.
- A blank value is saved as `null` and shown as `-`. The same applies to the postal code on a project.
- Create Order takes the postal code from the project only. If the project has none, the field starts blank and is never
  filled from the customer, for customer and admin. **Decided 2026-12-19 (owner).**
- Needed in FE / BE: remove the required rule and the submit check in the order form. Accept `postalCode: null` in the
  create and update order APIs and store it as nullable. Check what the BC sales order push and delivery documents do
  with a blank ship-to postal code.

Acceptance: create and edit a delivery order with a blank postal code → both save, and the order detail shows `-`. Create an order
for a project without a postal code whose customer has one → Postal Code starts blank.

---

## 6. Plan Management

Stages 2–3 (Planning and Operation): from open sales orders to the paper the yard works from. Actor: planner. Readers of the output: yard
supervisor, cutting operator, packer.

Flow: **SO Planning Monitor** (what is left) → **Production Planning** (date, shift, one yard, pick SO lines, auto
bundle, lanes) → submit → **SO lines closed in BC**, **QR generated**, **Cutting List** printed.

**Prototype samples (2026-12-07, user).** Generate Order List, Sales Order Planning Monitor and Production Planning
examples from staging customer, project, BSO item, and yard references. The mock shows 30 released SOs with panel
lines, including Partial, Full across one or more plans, and Not Planned with a draft. Only processed plans consume
remaining pieces. The simulated stock plan represents a separate lane validation scenario.
One processed sample at M3 allocates five SOs in the same plan. Every selected line shows the plan link and its
allocated and remaining pieces in the Monitor. SOs can share a lane when they use the same Product ID.

**Grouped plan samples (2026-12-08, user).** Expand single-SO plan samples to three or four released SOs with
remaining panel quantities. Select SOs due by the plan date, use one Product ID per lane, and count allocations
in the Monitor after processing. The draft shows multiple SOs whose quantities remain available to plan.

Every confirmed order has an SO Number, including accessory-only orders. Sample Customer POs use the referenced
BSO number and the existing SSG suffix, and the same PO is shown on the order, SO Monitor, and plan source.

### PRD-01 Monitor: "Panel Line" → "Order Line" — Change

Source: notes, `[33:21]`. The notes say "Production Line", but the meeting's action item says **"Order Line"**
(`[33:21]`). The meeting is newer, so this document uses Order Line; confirm in review. One SO has many order lines (same item different length, different product, …). Rename
everywhere in the monitor: Panel Lines → Order Lines (column, filters, detail, `panelLines` label). Status meanings
stay: Full = no quantity left to plan, Partial = some planned, Not planned.

Current: `so-planning-monitor-detail.js:9`, `api/sales-order-planning-monitors.js:6`. Acceptance: no "Panel Line"
text in the UI.

### PRD-02 Monitor follows BC — Verify

Source: notes, `[35:59]`. The monitor lists only open SO lines from BC. An SO closed in BC disappears from the
monitor (and from planning source selection) on the next sync. Planning here closes the planned SO lines in BC; the
planner no longer keys planning into BC.

**Decided 2026-12-05 (user):** (open question 11) this is done by **sync**: when an SO is closed in BC, the next sync sets the SO and
its order in this system to **Closed**. A closed SO is not shown for processing (monitor, planning source selection)
but is **kept** and stays visible read-only (order list / detail with status Closed, history) for audit. Nothing is
deleted.

Acceptance: close a test SO in BC (UAT), run the sync → it is no longer listed in the monitor or in planning source
selection; the order shows status Closed in the order list and its detail and history are still readable. Confirm a
plan → its SO lines show as closed in BC.

**EO implementation blocker (2026-12-10):** Deferred pending Business Central APIs (`B4`, `B17`). EO currently supports SO Staging push only; no BC endpoint is available yet to pull Closed SO status or close SO lines on plan Process. Because confirmed orders in EO cannot be cancelled or item-edited and delivery transitions are disabled, EO Monitor retains its existing `firstConfirmedAt IS NOT NULL` filter until `order_closed` and BC sync ship together.

### PRD-03 Bundling rule: one Product ID per lane — Change

Source: notes, `[48:20]–[51:33]`, client feedback `feedback/client#1.md` 12:03 ("Product ID must match under same lanes - except length"). Implements the lane rules in §4.

A lane takes its Product ID from the product assigned in the plan. Yard Configuration provides lane capacity and
availability. **Clarified 2026-12-07 (user):** the product assignment applies to the production date and shift.
In another slot the same available lane can take any eligible Product ID that fits its capacity.

Acceptance: two lines with different Product IDs never share a lane, including products with identical thickness and
diameter. Within a lane, bundles are grouped by length and ordered longest first.

### PRD-04 Lanes filled in priority order — Change

Source: `[35:59]–[48:20]`, client feedback 12:03 ("prioritise the length in sequence and lanes selected"). The planner selects lanes 1, 2, 3, 4…; auto bundle fills them **in that sequence** and
moves to the next lane only when the current one is full. It must not skip lanes 2–3 and start at lane 4.

Current: candidate lanes are sorted by smallest balance (best fit), which causes skipping
(`production-planning-logic.js:21`). Acceptance: with lanes 1–6 selected, occupied lanes are a contiguous prefix of
the selection (subject to PRD-03).

### PRD-05 One yard per plan, lanes not reused — Verify

Source: `[51:36]–[54:44]`.

- Source SO lines: those due on or before the production date, so earlier SOs are included (`[35:59]`: "whatever
  due to date, it can be earlier SO").
- A plan runs in one yard (M1, M2 or M3). To split an SO across yards the planner makes another plan for the next
  yard with the balance.
- The October prototype also had **M1 Extra**, a virtual yard for loose / spare pieces (the extra pieces planned for
  breakage, §4). **Decided 2026-12-06 (user, recommendation):** kept, and the planner may plan standard sizes for stock without an SO (backend already has
  `WITHOUT_SO` plans and the `EXTRA` Production Order) (open question 18).
- A lane used by a processed plan is unavailable to another plan for that same date and shift. A draft does not reserve capacity.
- **Decided 2026-12-07 (user):** Production Planning offers only active yards. Lanes marked Missing from BC are
  excluded from lane selection. Reports and Master Data retain those records.
- Going back and changing products clears selected lanes.
- Insufficient capacity offers "reduce" to fit (e.g. 430 → 220), then re-applies.
- Lane colours show product type, with a legend; another legend shows the SO.

Acceptance *(proposed)*: a plan cannot hold lanes from two yards; a lane used in the same date + shift cannot be
selected; changing products clears the selected lanes; "reduce" lowers the quantity to the available capacity and
the reduced part stays open on the SO line (visible in the monitor).

### PRD-06 Save draft and auto-save — Change

Source: notes, `[55:15]`. The planner must not lose work by pressing back or closing the browser.

- Save Draft is available on every step, not only the summary.
- Auto-save the wizard as a draft every N minutes; N is set in Settings (MD-05).
- Reopening the plan restores date, shift, yard, selected SO lines/quantities and lanes.
- **Lane settings (2026-12-21):** In **Auto Lane → Lane Configuration**, show one row per allocated lane.
  Cement Type is required and defaults to OPC. Customization is optional. Packing Instruction is editable only
  here and defaults to **None**, the first option. All bundles in a lane share the same instruction. Two lanes
  assigned to the same product can use different instructions. Save these values with the draft and processed plan.
- **Summary** shows each lane and its saved Packing Instruction as read-only text. Show **None** for an empty
  instruction. Selected Sources has no packing input. To make changes, return to Auto Lane.
- The Cutting List, Packing List and bundle lookup use the lane value. Only legacy records missing the lane
  field fall back to the saved source note. Selecting None explicitly clears any special instruction.
- **UI (2026-12-18):** Production Due Date, Shift and Yard are required on the first step (Select Sources), in one
  row, with one searchable Yard control. Slot lookup (`findBySlot`) completes before source input or auto-save; stale
  responses are ignored. The same identity is summarized on Auto Bundle, Auto Lane and Summary; changing the combination
  asks for confirmation before clearing lane allocation and bundle results.

Current: Save Draft only on the summary step (`production-planning-form.js:112`); no auto-save. Acceptance: fill
steps 1–3, close the tab, reopen → state restored; auto-save fires at the configured interval.

### PRD-07 QR generated from the plan — Verify

Sync with the app: SYNC-01 (one QR source), SYNC-03 (same label), SYNC-10 (BC) in §3.2.

Source: `[55:15]–[1:01:41]`. The old separate QR Generator is merged into planning: once a plan is processed, QR labels
(one per bundle) are generated and printable. QR generation is **not** stock in; stock in happens only when the
packer scans (INV-01). Status flow: QR Not Generated → QR Generated → QR Printed (`planning-shared.js:8`).
Printing is per yard: one action prints all QR of the yard's plan (prototype "Production Planning — Yard & Print":
"Confirm & Print — Yard M1"). The meeting also called the old manual QR Generator "plan B" for lanes that do not
follow the plan `[1:01:41]`; whether a manual QR path stays is open question 16.

Mobile app today: the app's **Planning** tab ("Create Production Plan") is that manual path. It creates a QR batch
from Product + Length + bundles, with no SO, yard, lane or shift, and starts a BC Production Order for it. Web plans
and app batches must not double-count the same production (open question 24).

~~2026-12-05 decision: keep the app's manual creation as an admin-only fallback (Q16, Q24).~~
**Decided 2026-12-11 (user):** create and manage production plans on the web. Mobile Planning opens those plans and
prints their bundle QR labels (SYNC-01). **NIIMBOT** direct printing stays in the mobile app (2026-12-06 decision,
Q28, SYNC-03). The web monitors live QR and bundle counts (PRD-09, INV-03, SYNC-06).

Acceptance: confirming a plan creates one QR per bundle; stock for those items does not change until a scan; status
moves only forward Not Generated → Generated → Printed.

### PRD-08 Cutting List (new) — Gap

Source: `[1:01:41]–[1:20:11]`, notes ("Cutting List → Packing List"), and the Excel cutting list in use today
(`workflow/Manual Yard - 05 Dec '26 (DAY).xlsx`, reference only). The key missing output: the hand-over from **planning** to the
**production** floor.

#### What the current Excel shows

The form is titled "Production Planning on Cutting / Packaging / Storing (Form)". One workbook per date and shift;
one sheet per yard (`M1_Shift1`, `M2_Shift1`, `M3_Shift1`), printed A4 landscape, 1–2 pages per yard.

| Part | What it holds |
|---|---|
| Header | Date, DAY / NIGHT, yard tick boxes (Manual Yard 1–4, Auto Yard), shift ("Morning Shift"), "page 1 of 2" |
| Lane header (columns = lanes 1–30) | Per lane: lane number, **thickness** (75 / 100 / 150 / 200), **machine** (BLOCK, W30, W45, 2IN1), operator, and lane notes such as "SOLID", "X2 SOLID" |
| One block per order line (rows) | Main con / client, location (project site), PO / ref no. (e.g. "# 21"), panel type (Block, Solid, Wire Kecil = small wire, Wire Besar = big wire), length (mm), thickness (mm), diameter (mm), wire R / none, **total qty**, and the pieces **per lane** in the lane columns |
| Packing instruction per line | Free text in the lane cell: "*dipacking 2 pcs per bundle", "3+3 per bundle", "4+4 per bundle" |
| Split notes | One line serves several POs or stock: "# 20 = 32, # STOCK = 10", "# 90 = 36, # 91 = 60, # 92 = 12"; client "STOCK" for stock production |
| Floor feedback rows (4 under each line) | **Actual** (pieces cut), **Reject lifting**, **Reject storing**, **Storing (qty & row)**: filled by hand on the floor |
| Footer per lane | Metres used (Σ length/1000 × pieces) and **balance** = lane casting length − used |
| Footer totals | Pieces per thickness (150, 100, 90, 75, 200) and a thickness × qty total |
| Lane length table ("jarak standar panjang line all yard") | Per lane: line length 102.8 m − extruder 2.5 − start 0.5 − break 0 or 1 − finish 0.5 = **net casting length**. **Decided 2026-12-06 (user, recommendation):** set per lane in Yard Configuration by admin / planner (open question 22) |
| Sign-off | Planner, Production Leader, Marking, Cutting, Lifting, Packing, Storage, QA/QC Inspector, Administration; "prepared by" name |
| Notes | The form is returned every day; filled in by the person responsible; ask the office if anything is unclear |

Problems in the Excel that the web version removes:

- Formulas are typed by hand and drift: on `M1_Shift1` the metres total adds lanes 2–19 only (lanes 1 and 20–30 are
  left out); on `M2_Shift1` one term multiplies instead of adds (`(E*AK)*(+E*AL)`).
- Lane lengths are typed per sheet and differ (99.25 on M1; 109.75–122.2 on M3), instead of coming from one yard setup.
- Packing rules and PO splits are free text, so nothing checks them against the order.
- Floor feedback (actual, rejects, storing row) stays on paper and never reaches stock or the planner.

#### Required (meeting and notes)

- One cutting list **per yard per shift** (M1 day, M1 night, M2 day, …), generated from processed plans.
- Simple printable table on **A3 landscape**, large enough to read on the floor. No planner jargon.
- Header: yard, shift, production date in **Start / End**, and **total concrete volume (m³)** for the yard/shift.
- Open Production Plan Report from the Cutting List with the selected production date, yard and shift.
- Rows, by lane: lane, Product ID / product type, length, pieces to cut, customer (optional, for special customers).
  When a row serves multiple customers, show each customer on its own bullet in the Customer column.
- Blank columns for the cutter to write actual pieces cut / shortfall (paper feedback to the planner).
- The Production List shows quantities in pieces. Bundle and QR counts are available on the production plan.
- **WhatsApp feedback on the Cutting List PDF (2026-12-07).** In the Product column, show the product name and label
  the item code. Add a blank **Machine No.** column to the PDF so the yard supervisor can write the machine used.
  Show **Packing** on each cutting row with the planner's special instruction or Standard. When the row combines
  allocations, show how many pieces each special instruction covers and the remaining Standard pieces.
- **Cutting List review (2026-12-08).** Show **Machine No.** on screen. Use a compact shift summary
  with the yard, date, planned pieces, concrete volume against the shift limit, and concrete volume by panel type.
  Leave space for handwritten Machine No., Actual Cut and Short.
  Repeat the table headers and show page numbers if a shift needs a continuation page.
- **Production List layout (2026-12-11, user).** Show the horizontal lane summary on screen and in print, with
  **LANE**, **DIA (mm)**, **THICK (mm)** and **WIRE** in that order. Start the detail table with **LANE**,
  **PANEL TYPE**, **DIA (mm)** and **WIRE / NON**, followed by **MACHINE NO. / OPERATOR**. Keep the separate
  thickness field in the summary and position **ACTUAL CUT** and **SHORT** immediately after **PCS**.
  In both tables, represent a diameter of 0 mm with the **SOLID** or **X2 SOLID** flag in **DIA (mm)**.
- **Panel flags (2026-12-11, user).** Flag each X-series panel type present in the shift as **X1**, **X2** or **X3**.
  Show **G40** when any other panel type is present.
- **Lane customisation (2026-12-11, user).** After selecting a lane in Auto Lane, the planner can enter
  optional free text for that lane. Save it with the Draft and Processed plan. In the Production List,
  display **CUSTOMISATION** below **WIRE** in the Supervisor lane summary on screen and in print.
- **Lane cement type (2026-12-11, user).** After selecting a lane in Auto Lane, the planner can manually choose
  **OPC** or **GGBS**. Save it with the Draft and Processed plan. The Supervisor lane summary colours the whole
  lane column green for OPC or orange for GGBS and shows the two names in a legend, on screen and in print.
- **Block flag (2026-12-11, user).** A planned panel length of 500 mm or less is **BLOCK**. In the Supervisor
  lane summary and detail table, show a small **BLOCK** label under the lane number when any cut is a block.
  The wire field shows the wire code or a dash for non-wired panels. This applies on screen and in print.
- **Production List team layout (2026-12-11, user).** Label the existing horizontal lane summary **Supervisor**.
  Group the existing detail columns under **Marking & Cutting** and **Packing & QR Labelling**. Use the same
  heading size for all three sections and thicker frames to distinguish the two tables on screen and in print. Keep
  **Machine No. / Operator** in the detail table and show the saved Packing Option text in **Packing**.
  Show length, pcs and the result fields on cutting rows. Omit the lane subtotal row.
  Centre the detail columns except Customer and Packing, which align left.
  Show **WIRE KECIL** and **WIRE BESAR** in bold uppercase on screen and in print (user decision 2026-12-14).
  Production List is a single worksheet. The user removed the Packing List tab on 2026-12-11.
  Bundle QR details remain in the plan's **Bundles** tab. Generated labels can be printed from **Stock In &
  Validation** or Mobile Planning.
- **Production List wide-yard print (user).** Offer **A3 Landscape** as the Production List format. The
  Supervisor summary shows every configured lane across the top, including lanes with no planned cuts. Tighten
  the lane spacing for wide yards, including M2 and configurations with more than 32 lanes.
- The user clarified on 2026-12-08 that the [WhatsApp feedback](feedback/wa-feedback.md) refers to the different types
  of panel products. Show one concrete volume subtotal per recorded panel type for the selected shift. Use the plan's
  saved density for each allocation.
- Who uses it: supervisor (m³, which product on which lane → deploys machines, decides overtime; ~80 m³/shift is the
  normal limit) and cutting operator (lane, length, pieces).
- **Decided 2026-12-07 (user):** Keep the editable concrete volume limit per shift beside Fallback density. Both are under
  **Panel Types → Planning defaults** as of 2026-12-08. Seed 80 m³ from the meeting. Cutting List displays the saved
  limit and flags overtime when the planned volume exceeds it.
- The **former Packing List tab** covered bundles and QR by lane, with customer name and the **packing
  instruction** per line: **Standard** (pieces per bundle from the bundle rule) or **Special** (a note entered by the
  planner). **Decided 2026-12-06 (user, following client feedback):** (client feedback `feedback/client#1.md` 11:54: "pack according to Standard or Special Instruction").
  Where the Special instruction is entered: **Decided 2026-12-06 (user, recommendation):** by the **planner on the plan line**; Standard is filled from the
  bundle rule (open question 29).
  The allocation determines the bundle quantities and QR codes displayed with the note.
- The former tab showed how many bundles to make at each planned size. For example, `2 bundles × 12 pcs each`
  for 24 pieces in equal bundles. Show each size separately when the sizes vary, and keep different item codes or
  lengths on separate rows.
- The former tab expanded bundle details directly below each row.
  Each planned bundle shows its bundle/QR code, customer (or Stock for stock bundles), Sales Order when assigned,
  planned pieces, and QR status. The packing row and list header give the production date, yard, shift, lane, product,
  item code, length, Standard or Special packing instruction, and totals. The customer and issued QR count come from
  the floor handover discussion at `[1:20:11]`. The instruction comes from the client feedback at 11:54.
- The planner can also issue a **re-cutting** or **re-packing** list.

#### Ideas from the Excel *(reference only, proposed; confirm in review)*

The Excel is not a template to copy. These ideas could make the hand-over to production clearer:

- Show every lane of the yard. For assigned lanes, show the thickness and machine of the planned product for the selected date and shift.
- Per lane: metres used, usable length, balance (metres left); flag a lane over length.
- Per line: PO and SO next to the customer and the lane's saved packing instruction (e.g. "3 + 3 per bundle"), the same for every line in that lane.
- A line split across POs or stock shown as separate references, not free text.
- Totals: pieces per thickness, m³, number of bundles / QR.
- More floor columns: reject at lifting, reject at storing, storing row.
- Sign-off row (planner, production leader, QA/QC, …), "page x of y", print date and time, prepared by.

Acceptance:

- From a processed plan the planner opens Cutting List, picks date + yard + shift, and sees all lanes on one page.
- It prints in A3 landscape with the columns above, including blank actual and shortfall columns.
  The compact floor layout fits the configured lanes across the page and repeats the table header if the
  content needs a continuation page.
- The m³ total equals the plan's volume (reuse the existing `concreteVolumeCell` / `planningVolumeLine`
  calculation, `pages/inventories`). **Decided 2026-12-05 (user):** formula (open question 7): weight (kg) = dry weight per m² ×
  width (m) × length (m) × pieces; **volume (m³) = weight ÷ density (kg/m³)** of the panel type. Density comes from
  the setting in MD-06, never from code.
- Every number is calculated from the plan, never typed (the Excel's hand-typed totals miss lanes 1 and 20–30 on M1).
- *(proposed)* No processed plan for that date/yard/shift → an empty state, not a blank page.
- *(proposed)* The printout shows the print date and time, so a reprint after a plan change can be told apart.
- Packing list (notes: "Cutting List → Packing List"; `[1:20:11]`): for the same yard and shift, it lists per lane the
  number of bundles / QR issued and the customer name, and prints on A4 together with the QR labels.
- *(proposed)* Re-cutting and re-packing lists (`[1:20:11]`) use the same layout, listing only the pieces to recut or
  repack.

### PRD-09 Production Plan Report: summary first — Change

Source: `[1:01:41]–[1:20:11]`. The current report is "too messy" and shows one lane at a time.

- Show the selected yard's lanes in a table with used length, capacity, remaining length, and utilisation.
- **2026-12-21** — A yard, production due date and shift identify a single planning slot. Show the allocated
  plan code and status once in the summary. Omit the Plan / Status column for one plan or no allocations.
  If legacy data contains multiple plan IDs, keep row-level plan identification to distinguish allocations.
- Allocated Draft lanes reserve capacity. Show draft length separately from processed totals. A planner with
  update permission can open the draft from the summary or select an item to edit its lane in Auto Lane.
  Neither Draft nor Processed increases actual stock. Stock In does.
- Add **concrete volume (m³) per yard** to the summary.
- Show **total planned length (m)** across the lanes for the selected yard, date and shift.
- Remove jargon-heavy detail from the default view; detail stays reachable but is not the first thing.
- **Decided 2026-12-07 (user):** In Production Planning Detail, the **Lanes** tab lists the lane first, then its
  Production Order numbers, products and quantities. Product IDs and item lengths are visible in each lane row.
  The **Bundles** tab shows a QR preview for each generated, valid bundle in the mock.
- **Decided 2026-12-07 (user):** In the Production Planning list, each plan opens with its products visible, including
  item codes, lengths and pieces. The planner can collapse the products for an individual plan.
- **Decided 2026-12-07 (user):** Both menus open the same plan detail. Production Planning opens **Lanes** by
  default. The Processed summary link opens **Stock In & Validation**. A link from lane details also highlights that lane.
  Returning to the report preserves the date, shift and yard. Planning, report and validation permissions still
  control access to their respective tabs and actions. The report menu keeps the yard and shift summary.

This is the planner's view; the shop-floor view is PRD-08.

Acceptance: the table shows all yard lanes, each plan's used length, remaining length, utilisation and status.
Processed concrete matches the Production List for the selected yard and shift. A Draft item opens its lane in
Auto Lane for editing. A Processed plan opens Stock In & Validation for its lane.

### PRD-10 Debug / plan generator tools hidden — Change

Source: `[35:59]`. "Debug" and the ready-plan generator are not for the planner. Hide them from production users
(permission or remove).

Acceptance: a planner account sees no Debug or plan generator control *(proposed: an admin/dev permission still
sees them)*.

### PRD-11 Lane utilization — Verify / Later

Source: artifact "Lane Utilization" (idea from Mr. Desmond), `[51:36]`. While the planner assigns panels, each lane
shows how full it is, so nobody calculates by hand.

- Utilization = (panel length × pieces) ÷ lane length. Example: a 100 m lane fits 100 ÷ 2.2 ≈ 45 pieces of 2.2 m.
- Each lane shows metres used, metres left (or over), percent, and a state: **Under** (below 95%), **Optimal**
  (95–100%), **Over** (above 100%, cut down). Lane length = the lane's net casting length from Yard Configuration
  (PRD-08). **Decided 2026-12-06 (user, recommendation):** (open question 9).
- Yard summary: lanes planned (e.g. 7 / 20), yard fill %, number of lanes over capacity, total pieces.

The bar summary in PRD-09 covers part of this. Acceptance: a lane planned past its length is flagged Over and
blocks submit, or offers "reduce" (PRD-05).

---

## 7. Inventory Management

Stages 5–7. Inventory is driven by **QR scans** (mobile app `inventory-scanner`, developed by Chita) plus web screens for
stock, adjustment and QR authorization. The QR app's scan in/out flow does **not** change in this release. What the
app does today is in §3.1 and §7.1.

### 7.0 Coverage: QR bundle, repack, recut, deduct (from the meeting)

The web and the app must handle these on the **same QR records**: §3.2 SYNC-02 to SYNC-08.

Source: transcript `[1:01:41]`–`[1:42:42]`; action item `[1:20:11]`: *verify QR repack/adjust flows with Chita, align
with production planning*. What was said:

- **One QR = one bundle**, generated from the plan before production (product, length, pieces, customer). Printing a
  QR is not stock.
- The **cutter ignores bundles and QR**: they cut pieces per the cutting list. The **packer** bundles what was cut,
  sticks the QR, scans.
- **Only scans move stock.** "If they don't scan in and scan out, how does the system know?" Missing scans are a
  discipline issue (production supervisor: everything produced is scanned; logistics supervisor: finished goods).
- Plan ≠ output ≠ finished goods (100 → 99 → 98). Extra planned pieces are kept aside for replacement and repacking.
- Repack, recut and broken are **inventory**, not production.

Every situation raised in the meeting, and the requirement that covers it:

| # | Situation | What the user does | Stock effect | SO / plan effect | Covered by |
|---|---|---|---|---|---|
| S1 | Bundle packed as planned (6 pcs) | Packer scans the QR | +6 | Bundle realised | INV-01 |
| S2 | **Short or extra bundle**: QR says 6, 5 (or 7) packed | Authorised user scans and changes the QR quantity 6 → 5 in the app ("from six to five to three") | +5 | 1 piece back to the SO as remaining | INV-02 |
| S3 | Short bundle, quantity edit not available | Cancel the 6-pc QR, print a 5-pc QR (yard has a printer), stick it over the old one, scan | +5; old QR void | 1 piece back to the SO | INV-02 fallback |
| S4 | **Spare QR**: planned 10 bundles, packed 9 | Planner sees the unscanned QR and validates the lane with a reason (broken / not produced / error), cancelling unused QR | none | Cancelled pieces back to the SO; planner replans | INV-03, decision 2026-12-05 |
| S5 | **Repack**: bundle short or a piece broken in storage | Take a piece from another (standard or extra) bundle: stock out the source bundle (6), stock it in again as 5; the target bundle is completed | Source −1, target +1 | none | INV-04 |
| S6 | **Recut**: change a panel's length to fill a short line | Stock out the original item, stock in the recut item (new item code) | −1 old item, +1 new item | Can fill a short SO line | INV-04 |
| S7 | **Broken at loading, replaced**: logistics takes the broken piece out and puts in a good one; the label stays, the bundle still has 6 | **Deduct 1 piece** from inventory (the replacement came from stock) | −1 | none | INV-04 |
| S8 | **Broken at loading, no time**: ship short | Note the shortfall on the DO; deduct the broken piece | −1 | Customer gets 5; may become a replacement claim | INV-04, INV-05 |
| S9 | Delivery | DO → picking list → forklift scans each bundle onto the trailer | − bundle qty | Delivered | INV-05 |
| S10 | Planner re-issues work | Planner prints a **re-cutting** or **re-packing list** for the yard | per S5 / S6 when done | Short lines covered | PRD-08 |

Acceptance for the whole set *(S5–S8 proposed: the meeting described the moves, not the checks)*:

1. S1/S9: scan in 10 bundles of 6 → live stock +60; scan out 2 on a DO → −12.
2. S2: change one bundle 6 → 5 → stock shows 5; the SO line shows 1 remaining in the monitor; history records who,
   when, from, to and why; a user without the adjust permission cannot do it.
3. S3: the cancelled 6-pc QR is rejected on scan; the new 5-pc QR scans in as 5.
4. S4: plan 10, scan 9 → the planner sees 1 unused QR. Validate Lane cancels it and returns its pieces to the SO.
5. S5: one repack adjustment links the source and target bundles; stock equals the physical count.
6. S6: recut 1 × 3,000 mm to 1 × 2,500 mm → old item −1, new item +1.
7. S7/S8: deduct 1 broken piece at loading → stock −1; the bundle label is unchanged.
8. The app's existing scan in/out still passes unchanged.

What the mobile app covers today, per situation:

| # | App today | Gap |
|---|---|---|
| S1 | Yes: Stock In | — |
| S2 | No quantity edit at scan | INV-02 |
| S3 | Partly: Adjustment → repack the 6-pc bundle into one 5-pc bundle; a new QR is created and the old one becomes `INVALID` | The missing piece is not returned to the SO; no reason |
| S4 | Partly: the batch shows Stock In progress (e.g. 9/10 Partial), so the unscanned QR is visible | Keep / cancel (INV-03) |
| S5 | Yes: Adjustment repack (sources grouped by product, item and length; new QR for each result bundle) | — |
| S6 | Yes: Adjustment recut, to a shorter length only | — |
| S7 | Partly: repack the bundle the good piece came from into one bundle with one piece fewer | No "deduct 1, label unchanged"; no reason |
| S8 | Partly: as S7, then Stock Out | DO note (INV-05) |
| S9 | Partly: Stock Out by scan | Not linked to a DO / picking list (INV-05) |
| S10 | — | PRD-08 |

The 2026-12-05 decision for question 5 covers S2 in the app and on the web. The app records repack as **one linked
adjustment** with its sources and results.

### INV-01 Scan in = stock in — Verify

Sync with the app: SYNC-02 (app scans plan QR), SYNC-08 (one stock) in §3.2.

Source: `[55:15]`, `[1:20:11]–[1:42:42]`; client feedback `feedback/client#1.md` 11:54. After cutting, the packer bundles **according to
the Standard or Special packing instruction** (PRD-08 packing list), sticks the QR, scans → stock in. Live stock
in Stock Management updates. A QR printed but not scanned is not stock.

Scan history per user (prototype "Stock Management — Scan Report"): a worker sees only their own scans; an admin
picks any user and date to trace a miscount vs a missed scan.

Mobile workers can review their own completed Stock In and Stock Out transactions with the fields in SYNC-08.

Mobile app today: **Stock In** scans bundles in `QR_GENERATED` or `STOCK_OUT`, up to 100 per submit, blocks a
duplicate in the same draft, then submits the bundle IDs; the receipt shows each bundle Completed or Failed with the
reason. "Completed" means stock moved; the BC production output is posted afterwards. The app has no scan history or
undo: those are on the web (§7.1).

Acceptance: scanning a printed QR adds its quantity to live stock and posts a BC production entry (a failed post can
be retried from Stock Management); scan history can be filtered by user and date; *(proposed)* scanning the same QR twice is rejected; an unknown or cancelled QR
shows an error and changes nothing.

**Undo and BC (user decision 2026-12-28, same as the backend).** A Stock In can be undone only while its BC production
output is pending and unsent. Once BC has processed it, or a post has failed or been retried, undo is blocked and the
reason is shown. This keeps stock and BC output equal. Correct a later count from Adjustment.

**BC stock after an Adjustment (Owner decision 2026-12-29, PM-INV-05).** Not covered before this date. When an
Adjustment changes a count that BC has already posted (for example BC posted 6 PCS, 2 are crushed and 4 are received
under a new QR), the BC stock is **corrected manually, directly in BC**. The system sends nothing to BC for an
Adjustment: no reduction, and no item change after recutting. The person responsible for the BC correction is **not
decided**.

**BC order rule shared by web and mobile (2026-12-23, prototype).** A bundle with no BC production order and not
produced by an adjustment cannot be stocked in. The rule lives in the shared API (`api.stock.submitMovement`,
direction IN) and fails the bundle as `BC_MAPPING_INCOMPLETE` ("This bundle is missing production data. Please
contact the admin."). It applies to web and mobile, including bundles built on mobile, which previously checked the
rule itself. A bundle that fails this rule shows in the receipt as Failed with that reason.

### INV-02 Bundle quantity differs from QR — Change / Gap

Sync with the app: SYNC-05 (change at scan in the app) in §3.2.

Source: `[1:01:41]–[1:20:11]`; client feedback `feedback/client#1.md` 11:54 ("Adjust QR label if necessary for **extra or under**
bundle pcs"). A QR is planned for e.g. 6 pieces but only 5 are packed, or 7 are packed.

- Preferred: an authorized user adjusts the QR quantity (6 → 5) at scan time; stock records 5.
- Fallback: cancel the QR, print a new 5-piece QR.
- **Decided 2026-12-05 (user):** the change can be made **in the app and on the web**, through one backend action (open question 5).
  Today neither exists: no endpoint changes a bundle's pieces (`backend-feat-166`); the app can only repack into a new
  QR through Adjustment, on QR-batch bundles. Gap (B13).
- The shortfall flows back to the SO as remaining quantity to plan (shows again in the SO Planning Monitor).
- **Decided 2026-12-06 (user, following client feedback):** the quantity can go **down or up** (under or extra pieces, e.g. 6 → 5 or 6 → 7). Extra
  pieces come from the extra the planner adds for breakage (§4 "Plan ≠ actual"); stock records the packed count.
- **Decided 2026-12-29 (Owner, PM-INV-02):** an **Extra** source is always one bundle, whatever its quantity, and the
  product maximum does not apply to it. At Stock In its count can change to any whole number of at least 1 (9 → 8 and
  9 → 10 with a maximum of 6). The reason and the permission stay required and nothing returns to an SO. Sales Order and
  Without SO bundles keep the product maximum.

Mobile app today: no quantity edit. The fallback exists through **Adjustment → repack** (6-pc bundle in, one 5-pc
bundle out with a new QR, old QR `INVALID`), but no reason is asked and the piece does not go back to the SO. Needs a
backend endpoint and an app change.

**Clarified 2026-12-11.** The two paths are different jobs. A count that differs from the label is found when the
bundle is packed and scanned (not when the label is printed) and is corrected **at Stock In on the same QR**, with a
reason (this requirement, SYNC-05). **Adjustment** (INV-04) is a separate inventory operation (repack, recut, crush):
the scanned source QR becomes `INVALID` and each result gets a **new QR** that replaces it. Repacking through
Adjustment remains the fallback for a wrong count.

Acceptance:

- Adjusting a bundle to 5 records 5 in stock and leaves 1 piece open on the SO line.
- Adjusting a bundle to 7 records 7 in stock; the SO line is not reduced below zero remaining The extra piece counts
  as stock only; the SO is not changed. **Decided 2026-12-06 (user, recommendation):**
- Only a user with the adjust permission can change the quantity (INV-06).
- ~~*(proposed)* The quantity can only go down, never above the planned quantity;~~ (superseded 2026-12-06: up or
  down) A reason is required; the change has a history entry (who, when, from, to, reason). Upper limit:
  the product's `maxPcsPerBundle` (`ProductMasterController`). **Decided 2026-12-06 (user, recommendation):**

### INV-03 Unused QR returned to the planner — Gap

Sync with the app: SYNC-06 (validated lane's unscanned QR rejected in the app) in §3.2.

Source: `[1:01:41]–[1:20:11]`. Planned 10 bundles, packed 9: one QR is never scanned. The planner must see un-scanned QR
per plan (plan vs scanned) and either keep it for the next plan or cancel it (reason: broken / not produced),
returning the quantity to the SO. Pick one behavior — open question 2.

**Decided 2026-12-05 (user)** (open question 2): **cancel, not reuse.** Why it is easier: a QR
is unused because the pieces changed. A fully unused QR is closed by **Validate lane** (already built): one action per
lane, its pieces go back to the SO automatically, and the next plan makes fresh, correct labels. Reuse would make the
planner track loose spare labels and match product, length, pieces and customer by hand. A bundle that is short
(6 → 5) is not "unused": the packer changes its quantity at scan (INV-02), so no label is wasted.

Prototype decision 2026-12-28. A processed lane with pending quantities can be closed with zero receipts. Require a reason and explicit confirmation before invalidating unused QR and releasing remaining SO quantities.

Web today: Production Plan Report → **Validate lane** (`/production-plan-reports/:id/lanes/:laneId/validate`, needs
some stock in on the lane) marks the lane's unscanned bundles `INVALID` and returns their pieces to the SO line. That is
the "cancel" behaviour; "keep" does not exist.

Mobile app today: each QR batch shows **Valid / Invalid bundles** and **Stock In / Stock Out** progress against the
valid bundles (Not Started, Partial, Full, N/A), and the Planning list filters by Stock In status. That is the
planned-vs-scanned view for batches made in the app. There is no keep or cancel action; status `CANCELLED` exists
but nothing sets it.

The October prototype "Stock Management — Scan Report" shows the same gap as a report: per yard and production
date, each batch with planned (QR printed), scanned, not scanned and progress; totals for planned, scanned, not
scanned and batches short; end-of-day summary; export. §7.1 G5 puts it in Production Plan Report; the prototype
puts it in Stock Management. **Decided 2026-12-06 (user, recommendation):** Production Plan Report, next to Validate lane (open question 19).

Acceptance *(proposed, pending open question 2)*: the plan shows planned vs scanned QR counts and lists the
unscanned QR; cancelling one requires a reason and returns its quantity to the SO line; a cancelled QR cannot be
scanned in.

**Lane completion after an Adjustment before Stock In (Owner decision 2026-12-29, PM-INV-04).**

**Owner decision 2026-12-30:** a new Adjustment can no longer start before Stock In (INV-04). The rules below about an
original adjusted before Stock In no longer apply to new Adjustments. They stay for records saved before that date,
which must still read, stock in and validate correctly. Validate lane, the lane statuses and the SO returns stay.

- An original bundle that was adjusted before Stock In counts as **received** once result bundles **of the original
  length** that are stocked in cover all its planned pieces. Example: a 6-PCS bundle is replaced by 3 + 3 of the same
  length. One received: not received yet. Both received: the original counts as received, and the lane becomes
  Completed as usual. Bundle count, PCS and percentage follow the same rule. This applies to Sales Order, Without SO
  and Extra sources.
- If pieces were recut, crushed or repacked short, the lane does not complete by itself. **Validate lane** is available
  even when nothing is pending, also with zero receipts (reason and confirmation as above), and the lane becomes
  **Not Completed**. A validated lane stays Not Completed.
- Pieces are returned to the SO once. What the Adjustment already returned is not returned again by Validate lane.
- A bundle received short through Adjust quantity still counts as received (unchanged).
- **Unscanned result QR (Owner decision 2026-12-29).** An original-length result QR that is not scanned yet when its
  lane is closed through Validate lane becomes invalid, like any other unused QR, and is rejected at scan on web and
  app. Its Sales Order pieces go back to the SO line once; Without SO and Extra pieces return nothing. Shorter (recut)
  results are separate stock whose SO pieces the Adjustment already returned: they stay valid. Results already stocked
  in or out keep their status, but cannot be stocked in again, like the other bundles of a validated lane.
- One result QR can hold pieces planned on two lanes of the same SO line. It is one physical bundle: validating either
  lane voids the whole QR and returns all of its SO pieces. The other lane then shows its pieces as returned and can
  still be closed through Validate lane, which returns nothing twice.
- Before validation, an unscanned replacement shows as pending on the lane: one pending bundle for the original it
  replaces, with the pieces still expected. The Validate dialog lists the QR that will be invalidated and the pieces
  that will return, and rejects a confirmation when a scan or an Adjustment happened after it was opened.

### INV-04 Adjustment: Repacking, Recutting, Replacement at loading — Verify

Sync with the app: SYNC-04 (adjustment on plan bundles) in §3.2.

Source: `[1:20:11]–[1:42:42]`. Under Adjustment (inventory, not production):

- **Repack**: take a piece from another bundle to complete one; stock out the source bundle, stock in the new
  counts (e.g. out 6, in 5).
- **Recut**: cut a panel to another length; old item out, new item in (`item-code-logic.js`).
- **Broken at loading**: deduct one piece from inventory; the bundle may still ship (shortfall noted on the DO) or
  is completed from another bundle.

Mobile app today: **Adjustment** = repack (same length), recut (shorter length; total result length cannot exceed
the source) and **crush** (a source group with no result: all its pieces are written off). Sources are scanned
(`QR_GENERATED` or `IN_STOCK`; to change to `IN_STOCK` only, owner decision 2026-12-30 below), become `INVALID`, and each result bundle gets a new QR. List, search and detail
exist. No reason field; a single broken piece is handled by repacking to one piece fewer.

**Decided 2026-12-05 (user):** repack to fewer pieces and crush need a **reason**, and the missing pieces go back to the SO
(open question 26).

Acceptance: each case leaves stock equal to the physical count and has a history entry. Broken uses the existing
Broken Product screen and its reasons (`pages/inventories`, `brokenProductReasons`). Every adjustment shows its type by
name, **Repacking** or **Recutting** (or Crushing), in the list, detail and history on web and app (today the web
keeps the type only in the API data, `js/api/adjustments.js:19`); a replacement at loading is findable as a
Repacking of the source bundle with its reason (§4 floor terms).

**Adjustment only after Stock In (Owner decision 2026-12-30).** Stock In follows the plan as far as possible;
combining stock and adjusting happen after Stock In, once the bundles are in inventory.

- A different count at Stock In is handled by Adjust quantity (reason required, missing SO pieces return to the SO,
  INV-02). Unchanged.
- Repacking, recutting, crushing and combining accept only bundles that are `IN_STOCK`. A `QR_GENERATED` bundle, planned
  or an Adjustment result that is not stocked in yet, is rejected at scan and on Save with
  "This bundle is not in stock yet. Stock In it first." The API rejects it too. Nothing is saved and the
  form keeps its contents, on web and mobile. ~~Sources may be `QR_GENERATED` or `IN_STOCK`~~ (superseded 2026-12-30).
- Bundles in one group need the same product, Item and source length. Lane and planning do not matter once the bundles
  are in stock.
- Unchanged: one result bundle, one SO line and SO pieces first (PM-INV-03), recut limits (PM-INV-07), the product
  maximum except all-Extra (PM-INV-08), no BC posting (PM-INV-05), labels (PM-INV-06), historical shortfall 0 for
  pieces received in full (PM-INV-09).
- PM-INV-04 (INV-03): Validate lane, statuses and SO returns stay. The part about originals adjusted before Stock In
  no longer applies to new Adjustments; existing records of that kind still read, stock in and validate.

Acceptance: scan a planned `QR_GENERATED` bundle and an unscanned Adjustment result in Adjustment on web and app: both
are rejected with the message and not added. Stock in two bundles of one item from two lanes: they are accepted in one
group. A record saved before 2026-12-30 with an original adjusted before Stock In still opens, its results stock in
and its lane validates.

**One result bundle, one Sales Order line (Owner decision 2026-12-29, PM-INV-03).** Replacement pieces come from
what was planned without a Sales Order, not from another Sales Order's bundle.

- A result bundle of the original length never holds pieces from two SO lines. Pieces from Without SO or Extra
  bundles may complete it; the SO pieces are kept first, so a loss falls on the pieces without a Sales Order.
- An Adjustment whose sources cover several SO lines is rejected whenever it keeps original-length pieces, with
  "Repack each Sales Order separately. Take replacement pieces from stock without a Sales Order." Nothing is saved and
  the form keeps its contents, on web and mobile. ~~Several SO lines were rejected only when pieces were missing~~
  (2026-12-28, superseded).
- Crushing only, or recutting only, across several SO lines stays allowed; each line gets its own pieces back.
- Example: SO-A 6 PCS + Without SO 6 PCS, one piece broken, results 6 + 5. Accepted: SO-A keeps 6 and nothing returns
  to a Sales Order.

**Label text (Owner decision 2026-12-29, PM-INV-06).** A result label prints **REPACKING** (original length) or
**RECUTTING** (shorter length) where a planning label prints the lane, per result bundle, on every Adjustment label
output (web sheet and mobile). An Adjustment with both types shows both. Planning labels keep their lane. The source
lane of each source bundle is shown in Adjustment Detail. Bundle numbering is a separate decision.

**Recut length (Owner decision 2026-12-29, PM-INV-07).** A recut result (shorter than the source) outside the
product's minimum, maximum or length step is rejected on Save, on web, app and in the API, with the allowed range and
step in the message. Steps are measured from the product minimum, as the app and backend do (minimum 110, step 50
accepts 160, not 150). ~~Repacking at the source's own length is not a recut and is not checked by this rule.~~ ~~Amber
warning only~~ (2026-12-23, superseded). ~~A product without a configured minimum and step has no rule to apply.~~
(both superseded 2026-12-30, below).

**Maximum pieces per result bundle (Owner decision 2026-12-29, PM-INV-08).** A result bundle may not hold more
pieces than the product maximum (the same maximum as Stock In), on web, app and in the API, unless **all** source
bundles of that group are Extra. Shorter results follow the same maximum. Example at maximum 6: 12 pieces as 8 + 4 is
rejected; 6 + 6 and 3 × 4 are accepted. ~~When the product has no known maximum, nothing is enforced.~~ (superseded
2026-12-30, below).

**Incomplete product data and repack length (Owner decision 2026-12-30, amends PM-INV-07 and PM-INV-08).** The
stricter behaviour of the live app stays and the requirement follows it.

- The length rule applies to every result bundle, also a repack at the source's own length. A source whose length is
  outside the product's range or step cannot be repacked at that length.
- A product without valid length settings (minimum, maximum and step: whole numbers, minimum above 0, maximum not
  below the minimum, step above 0) cannot produce a result bundle: "Product length constraints unavailable". This
  also holds when all source bundles are Extra.
- A product without a known maximum pieces cannot produce a result bundle: "Product PCS maximum unavailable". A
  group whose source bundles are all Extra has no maximum and is not blocked by this.
- Full Crushing has no result bundle, so neither rule blocks it: it stays allowed for a product with incomplete data,
  as the backend and the web form do (owner answer 2026-12-30: keep it as the app does now).
- Fix: complete the product data in Product Management, then repeat the Adjustment.
- Message wording is provisional: the backend and the web form use different texts for these cases.

Both rules keep the form contents and write nothing on rejection.

BC stock after an Adjustment: see INV-01 (PM-INV-05).

### INV-05 DO → picking list → scan out — Verify / Gap

Sync with the app: SYNC-07 (app stock out on plan bundles) in §3.2.

Source: `[1:20:11]–[1:42:42]`. Logistics prepares a DO from live stock; the DO produces a **picking list** for the forklift
operator; each bundle scanned onto the trailer is stock out. Confirm where the DO/picking list is produced (BC or
this system) and that scan out reduces live stock.

**Decided 2026-12-05 (user):** the DO and picking list come from **BC** (open question 6). For the milestone the app scans out
without a DO number (open question 25).

Mobile app today: **Stock Out** scans only `IN_STOCK` bundles and submits them as a manual stock out
(`/stock-movements/stock-out-manual`). No DO number or picking list is involved.

**Clarified 2026-12-11 (checked against `inventory-scanner` and `backend-feat-166`).** "Manual" names the endpoint: the
stock out is **not linked to an order or DO**. It is still done by QR scan from the Home **Stock Out** button:
scan `IN_STOCK` bundles (camera or typed code) → Review Stock Out (total bundles, total pieces, breakdown by item;
bundles can be removed; no quantity change and no BC fields) → Confirm (only bundle IDs are sent) → receipt per bundle.
The picker checks the load against the paper picking list from BC. The backend's older order-linked stock out
(`/stock-movements/stock-out` with `orderId`, `StockOutUseCase.ts`) is deprecated since the client request of
2026-02-05 ("stock-out should be manual, no order linkage") and the app does not call it.

Acceptance: scan out reduces live stock by the bundle quantity; *(proposed)* a bundle never stocked in, or already
stocked out, is rejected; a manual stock out (no scan) needs a reason and shows in history.

### INV-06 QR access through Role Management — Change

Sync with the app: SYNC-09 (same users and permissions) in §3.2.

Source: `[1:42:42]`. User access for the QR app (who can scan, adjust, repack) is managed under Inventory Management.
Only authorized users can adjust.

Acceptance: a user without the stock-in or stock-out permission cannot log in to the QR app (already enforced in
`LoginMobileUseCase`); only users with the adjust permission can change a QR quantity or repack. Where this is
managed (own screen or Role Management) is open question 10.

**Decided 2026-12-05 (user):** use the existing **Role Management**; no separate QR Authorization screen (open question 10).

Who can use the scanner today: only roles with `inventory.stock_movement.stock_in` or `.stock_out`. A fresh backend
seeds three roles (Admin, Customer Creator, Customer Approver); only **Admin** has those permissions, so only admins
can log in. `ROLE_ID.WAREHOUSE` exists in `AppConstants.ts` but is never seeded. Required: seed a **Warehouse** role
for packers, pickers and the repacking team with `inventory.qr_batch.read`, `.print`, `.download`,
`inventory.stock_movement.stock_in`, `.stock_out`, `inventory.repacking.read`, `.create` (confirmed 2026-12-05: the codes the scanner checks, minus
`inventory.qr_batch.create`). Added to the web mock roles. Acceptance: a Warehouse user logs in to the app, sees Home, Planning (read only) and Adjustment, and cannot
open web admin menus.

App permissions in use today: `inventory.qr_batch.read`, `.create`, `.print`, `.download`;
`inventory.stock_movement.stock_in`, `.stock_out`; `inventory.repacking.read`, `.create` (Adjustment). The NIIMBOT
print button needs `inventory.qr_batch.print`.

### INV-07 Production report back to planner — Later

Source: `[1:20:11]–[1:42:42]`. Plan vs output vs finished goods (e.g. 100 planned, 99 cast, 98 packed), reject %, raw
material used, un-produced lines → planner replans. Derivable from plans + scans; build after the December milestone.

### 7.1 QR mobile app vs web: what the web must cover

Source: repo `inventory-scanner` (code and `docs/features/`), read 2026-12-05. The app is for **internal users only**;
only users with the stock-in or stock-out permission can log in (`LoginMobileUseCase`).

| Mobile app does today | Screen | Backend |
|---|---|---|
| Log in, pick environment (Staging SG / MY / ID; Production locked) | Login | `POST /auth/mobile/login` |
| List QR batches with Stock In progress; search; filter Not Started / Partial / Full / N/A | Planning | `GET /qr-batches` |
| Create a QR batch: Product (published PANEL), Length, pieces per bundle (≤ product's max per bundle, ≤ 1,000 bundles), Due Date (default yesterday), BC Resource | Planning → Create Production Plan | `POST /qr-batches` (also starts a BC Production Order) |
| Batch detail: bundles and QR, Valid / Invalid, Stock In / Stock Out, BC Production Order status and error | Planning → detail | `GET /qr-batches/:id` |
| Batch PDF save / share / print; NIIMBOT direct label print (Android M2 verified, iOS not yet) | Planning → detail | signed PDF URL |
| Stock in scanned bundles (posts BC production output) | Home → Stock In | `POST /stock-movements/stock-in` |
| Stock out scanned bundles (no DO) | Home → Stock Out | `POST /stock-movements/stock-out-manual` |
| Repack / recut / crush scanned bundles; history and detail | Adjustment | `/adjustments` |
| Keep scan drafts on the phone (per flow, account, environment) | Stock In / Out, Adjustment | — |

Not in the existing native app baseline (2026-12-05): scan history, undo, stock report, yard / lane, cutting list, DO / picking list, QR cancel, bundle
quantity edit, link from a QR batch to an SO.

**Mobile target confirmed 2026-12-11:** Planning views and prints bundle QR labels from web plans (SYNC-01, SYNC-03).
Adjustment contains its own result QR (SYNC-04). Stock In / Stock Out includes personal history (SYNC-08).

The web must cover what the app cannot, or what the meeting asked for and is not built anywhere:

| # | Gap | Where on web | Requirement | Built? |
|---|---|---|---|---|
| G1 | See and undo a wrong scan | Inventory Management → Stock Management | INV-01 | Yes: list + undo (`/stock-movements/:id/undo`). Verify. The app has neither |
| G2 | Retry a failed BC production entry after stock in | Inventory Management → Stock Management | INV-01 | Yes: `/bc-production-entry/retry`. Verify |
| G3 | Repack, recut, broken | Inventory Management → Adjustment | INV-04 | Yes, on both: web `/adjustments` + Broken Product; app Adjustment (repack, recut, crush). Verify they show the same records |
| G4 | Change a bundle's quantity (6 → 5) and return the shortfall to the SO | App at scan time, or web Adjustment as fallback | INV-02 | **No endpoint.** Gap. App repack gives the new QR but not the SO return |
| G5 | Planned vs scanned QR per plan; reuse or cancel unused QR | Plan Management → Production Plan Report | INV-03 | Partly: web Validate lane cancels unscanned bundles and returns pieces to the SO; the app shows progress per QR batch only. Keep: Gap |
| G6 | Cutting list per yard and shift | Plan Management → Cutting List | PRD-08 | **No.** Gap |
| G7 | Who can scan, adjust or repack | Master Data → Role Management (decided) | INV-06 | Partly: permissions exist; a seeded **Warehouse** role is missing, so only Admin can use the app |
| G8 | DO and picking list for scan out | BC (decided) | INV-05 | Stays in BC; the app scans out without a DO for the milestone |
| G9 | One QR path | Plan Management → Production Planning | PRD-07 | **Two paths today:** web plan bundles vs app QR batches, with separate scan, stock and adjustment endpoints. §3.2 SYNC-01 to SYNC-10 |

---

## 8. Master Data & Settings

Configuration the process depends on. Actors: admin, sales, planner.

### Notification inbox (user request 2026-12-14)

The header bell shows the total unread count and at most five newest unread notifications for the signed-in
user. Customer accounts see only the active project. **View all notifications** closes the preview, marks
only the displayed entries as read and opens `/notifications`. The full inbox includes read and unread items,
newest first, with ten per page by default. Keep the link available when the preview is empty.

**Role notification settings (2026-12-15, prototype).** In Role Management, show the five existing order
events with all eligible alerts enabled on first use. Role readers can inspect the configuration. Role
editors can mute individual alerts or restore defaults without changing permissions or inbox history.
Use the same initial rules for new roles. Persist choices in the browser.

- Customer orders and resubmitted revisions go to customer approvers assigned to that project.
- Customer approval or internal order creation goes to internal admin approvers.
- Rejections by a customer or admin go only to the order creator.

Seed separate sample inboxes for Marketing Admin, Admin and Production Planning. Use a guided order
to demonstrate the Customer Approver inbox. The subscription controls extend the prototype only.

### MD-01 BC product mapping rules configurable, nothing skipped silently — Gap

Source: notes, `[3:53]`; code check 2026-12-06 (user: "make it configurable, jadi gak ada yang skip2 lagi"). BC
products whose item code the system cannot read are **skipped** at sync, so they never become orderable (e.g. the
"200 solid T45" product).

- **Prototype business data (2026-12-07).** Use the staging dump in `app-source/data/` as a reference for linked
  samples across web, scanner, and guided previews. Keep the customers that own sampled projects, the product and
  BSO lines needed by sample orders, and the linked production and stock records. Keep representative additional
  rows for the screens and empty lists where staging has no records. Guided actions can simulate changes to
  staged references within that walkthrough. Application defaults and client-provided references keep their own
  sources. Source: [staging dump notes](../app-source/data/brief.md).
- **Prototype Product Master catalog (2026-12-07).** Use staged panel and accessory examples that support sample
  orders, planning, and BC mapping. List panel dry weight in kg/m² and accessory unit weight with the saved unit of measure. In
  Import From BC, link accessories directly by their Product Master external key. Link a new panel length
  to the existing Product Master when its normalized code matches and preserve the master's length range.
- **BC Production reference (2026-12-08).** Add selected verified production items and their UOMs to the prototype
  BC catalog. The T45 examples exercise Product Master import using the catalog and BC compatibility rules. Use active
  items on open Production BSO lines for the linked mock orders. Include other verified panel and wire combinations.
- **Guided journeys Sample Data tab (2026-12-18).** `#/journeys?view=samples` lists staged records by area with a
  read-only Preview dialog. It does not change transactions, seed data or BC data. Scenario, search, filters and
  Start remain unchanged. Cases without staging records are shown as local simulations with a short reason.
- **Journey 1 staging walkthrough (2026-12-07).** Use a staging project, its BSO items, shipping details, truck,
  and configured yard to create a local sample order in 1.1. Carry that order through approval, planning,
  Cutting List, Packing List, Stock In, lane validation, and Stock Out. Standalone chapters prepare the same
  prerequisites through the mock APIs. Simulated records stay within the walkthrough.

**Why sync is partial today: every rule is hard-coded** (`backend-feat-166`, read 2026-12-06). A BC item is
`SKIPPED` when any rule below fails (`resolveLocalStatus`, `buildPanelPreviewIdentity` in
`src/usecases/bcIntegration/item/SearchBcItemsUseCase.ts`):

| # | Rule | Hard-coded in | Skip when |
|---|---|---|---|
| R1 | Panel type from the first 2 letters of the Item No (PC/PS → XS, PW → XS_WATERPROOF, ZC/ZS → X3, YC/YS → X2, XC/XS → X1, UC/US → UL, … 25 prefixes) | `BC_PANEL_PREFIX_TO_TYPE`, `SearchBcItemsUseCase.ts` | Prefix not in the map |
| R1a | *(added 2026-12-07, user)* BC panel code (`tb_bc_items.panel`: G2R1, G8T10, U2002, U8003, U8004, U3004) → panel type and groove count; wins over R1 | not in code today: backend ignores the BC panel code | (not a skip; PG lintel items fall back to R1) |
| R2 | Wire type from the Item No tail: literal tails first, longest match (`N0V`, `N00`, `NV` today, plus the 13 tails seen in staging logs: N0A, N0B, N0C, N45, NW00, W3A, W4A, W3D, W4D, R3B, R4B, R3C, R4C), then letter + 2 digits: W = wired, V = V-shape, T = twelve, F = rear | `resolvePanelWire`, `BC_PANEL_PATTERN_WIRE_PREFIX_TO_TYPE`, same file | Tail matches none |
| R3 | Wire thickness code (the 2 digits): 30, 45, 54, 60 | `PANEL_WIRE_THICKNESS_CODES`, `src/helpers/ProductWireHelper.ts:23` (copied again in `src/schemas/ProductMasterSchema.ts:28`) | Any other number |
| R4 | Accessory = Item No `2` + 7 digits | `BC_ACCESSORY_ITEM_NO_PATTERN`, same file | Not a panel (thickness ≤ 0 or empty) and not this pattern |
| R5 | Panel = BC `thickness` > 0; thickness, diameter, hollow, width, length must be whole mm | `isPanelSearchRow`, `toInteger`, same file | A dimension empty or not whole |
| R6 | Standard lengths 3000, 3300, 5200, 6000 → standard item prefix, other lengths → custom | `ITEM.PX_STANDARD_LENGTHS`, `src/constants/AppConstants.ts:459` | (not a skip; sets the item code) |
| R7 | A Product Master that was deleted is never re-imported | `resolveLocalStatus` step 3 | Product soft-deleted |

Notes from the code check:
- The rules above are the **import preview** (Product → Import from BC). The worker that pulls items and writes
  products (`BC_MASTER_PULL_SYNC` queue, daily `BC_MASTER_ITEM_SYNC_CRON` 01:00, `src/jobs/BcPullSyncJob.ts`) is
  **not in `backend-feat-166`**; the preview comment says it mirrors the worker's rules. Verify the worker uses the
  same catalog and compatibility rules described below.
- The letter **T is already mapped** (T = twelve, R2), so "T45" is no longer skipped for its letter; confirm on BC UAT
  that "twelve" is the right meaning for T and that 45 is the thickness code.
- `fe-feat-166` only explains a skip with one generic tooltip (`bc-item-import-modal.tsx:72`); the row does not say
  which rule failed.

Required (revised 2026-12-08 by the user):
- Panel catalog Standard Prefix and Custom Prefix identify BC panel types (R1). The Wire Types catalog supplies wire letters and fixed tails (R2). Import preview and sync use the same interpretation.
- Keep known BC panel codes and groove counts (R1a) and known literal tail aliases as compatibility rules. Preserve BC tails such as `N0B` and groove counts such as U8004 → 4. Keep validation for wire codes, accessory patterns, dimensions and deleted products (R3–R5, R7) in the import flow.
- **Panel Types → Standard lengths (mm)** is the editable R6 setting. Seed 3000, 3300, 5200 and 6000 from `ITEM.PX_STANDARD_LENGTHS`. Listed lengths use the Standard Prefix when generating item codes. Other lengths use the Custom Prefix. Keep saved lengths when upgrading from the former BC Mapping page.
- The failed rule and value remain visible in Import From BC and BC Integration Logs. R1 and R2 can direct Admin to the relevant catalog. Fix dimensions in BC and restore deleted products before retrying. Synced product fields remain read-only except for status.

Acceptance: register a type with its BC prefixes and verify matching items are recognized. Verify F30 and T45 use the wire catalog and `N0B` retains its original tail. Add 4300 to standard lengths and verify new codes at that length use the Standard Prefix. An unknown or inactive type shows the reason in the import results or sync log.

### MD-02 BC master data clean-up — Data

Source: `[27:51]`–`[33:21]`. Wrong product limits in BC (e.g. max length 7,710 instead of 5,200) are fixed in BC, then
re-synced; out-of-range items are removed in BC. Review skipped records (and their reason) in BC Integration Logs
regularly.

Acceptance: after the BC fix and a re-sync, product 164 shows max 5,200 mm; every skipped record in BC Integration
Logs shows a reason.

### MD-03 Project under Customer, with load cap — Change

Source: `[20:07]`, `[1:42:42]`.

- Projects are available from **Master Data → Project Management** and **Customer Management → customer → Projects**. The customer path opens that customer’s projects. **Clarified 2026-12-06 (user).**
- Each project has **Max number of loads per order** (ORD-03), editable by admin/sales only.
- **Prototype staging data (2026-12-07).** Customer Management shows the owners of sampled projects, matched by
  `tb_project.CustomerId`. Preserve the saved customer postal code and fill a blank from its BC record or a stable
  sample of staging BC postal codes. ~~On the mock Create Order screen, a blank project postal code defaults to the
  customer's code and remains editable in Shipping Address. The user can clear it (ORD-10). This default is mock only.~~
  Struck 2026-12-19 (owner decision): the customer's code can be wrong for a new site, so Create Order stays blank (ORD-10).

Acceptance: both paths open the same project details and editor. Customer-scoped import and sync are available from Customer → Projects. The cap field is visible and editable to admin/sales.

### MD-04 Menu regrouping — Change

Source: `[1:42:42]`. Group menus by the process, not by screen type (`js/menu.js`). The move from the current
sidebar is in §0; this table is the full target.

| Group | Menus |
|---|---|
| Order Management | Order List & Tracking, Create Order, Order Replacement |
| Plan Management | Sales Order Planning Monitor, Production Planning, Production Plan Report, Cutting List (new) |
| Inventory Management | Stock Management (QR scan in/out), Adjustment (repack, recut, broken). QR access is set in Role Management (open question 10) |
| Master Data | Customer (with its Projects inside), Project Management, User, Role, Product, Product Settings (Panel Types and Wire Types), Truck, Yard Configuration |
| Reports | Order Volume & Trend, Product Contribution, Customer Activity, Customer Complaint / Panel Replacement (all kept) |
| Settings | Delivery Calendar, BC Integration Logs, User Guide (admin: upload / manage), auto-save interval |
| Customer sidebar | Projects (Order History, Create Order, Order Replacement), **User Guide** (own item, not under Settings; MD-07) |

Acceptance: the sidebar shows these groups. Project Management is reachable from Master Data and from the customer’s
Projects tab with the same project permissions. Product Settings is a single sidebar item beside Product and links
to its three configuration pages. The Product header shows Import From BC, Sync From BC and BC Integration Logs
for users with the existing permission. The Journeys use these app entry points.

### MD-05 Auto-save interval — Gap

Source: notes. Settings holds the auto-save interval (minutes) used by Production Planning drafts (PRD-06).
Default: 1 minute. Acceptance: changing it changes the planning auto-save cadence.

### MD-06 Concrete density per panel type — Gap

Source: user decision 2026-12-05 (open question 7). The m³ on plans, the plan report and the cutting list is
weight ÷ density (PRD-08). Today the density is **hard-coded** in the backend
(`PRODUCTION_PLANNING.CONCRETE_DENSITY_KG_PER_M3_BY_PANEL_TYPE`, `AppConstants.ts`): XS 2370, X1 900, X2 1300,
X3 1600 (and their L / T shapes); waterproof and UL have none, so volume falls back to an estimated 1,000 kg/m³.

- **Master Data → Product Settings → Panel Types** holds **Density (kg/m³)** on the same editor as the type and its prefixes (MD-09).
  **Confirmed 2026-12-19 (owner, WA feedback #3):** one density per panel type.
  The current rule stays and Admin can still change the value. Products of the same panel type use the same density.
  Admin can set or clear density when adding or editing a type. **Planning defaults** on the same page holds the fallback and shift limit.
- The backend reads density from this setting. A panel type with no row keeps the current "estimated, confirm
  density" warning.
- **Decided 2026-12-06 (user), same as MD-01: today's hard-coded values become the seeder's initial data.** A backend
  seeder (B15) fills the table with `PRODUCTION_PLANNING.CONCRETE_DENSITY_KG_PER_M3_BY_PANEL_TYPE`
  (`AppConstants.ts:584`): XS / XS_L_SHAPE / XS_T_SHAPE 2370, X1 (+ L / T) 900, X2 (+ L / T) 1300, X3 (+ L / T) 1600.
  The fallback for a type with no row, `ESTIMATED_DENSITY_KG_PER_M3` = 1000 (`ProductionPlanningConstants.ts:30`), is
  seeded as the **fallback density** setting (confirmed by the user 2026-12-06), editable like the rest.
  The seeder only inserts missing rows, never overwrites Admin's values; the constants are then removed from code.
- A changed density applies to new and edited plans; processed plans keep the density they were saved with
  (`densityUsedKgPerM3`).

Acceptance: set `XS_WATERPROOF = 2370` in Product Settings → Panel Types → a new plan with that product shows m³ without the estimate
warning; change X2 to 1350 → the next plan uses 1350, an existing processed plan still shows its old m³. Change the fallback density to 1100 → a
plan with a UL product (no row) uses 1100 and still shows the estimate warning.

---

### MD-07 User Guide for customers — Change

Source: client feedback `feedback/client#1.md` 11:46 ("Under Customer Login platform - User guide to be available. Not put under Setting";
screenshot 11:46:26). **Decided 2026-12-06 (user, following client feedback):**

- A customer user sees **User Guide** as its own sidebar item (not under Settings) and can open, watch and download
  the guides whose "Visible to" includes their role. Upload, edit and delete stay with admins (Settings → User Guide).
- Today the customer sidebar already has this item (`js/menu.js:12`, `settings.user_guide.read`, audience BOTH), but
  the seeded customer roles (Customer Creator, Customer Approver; `SEEDED_ROLE_PERMISSION_CODE_MAP`) do not have
  `settings.user_guide.read`, so customers never see it. Required: give both customer roles that permission (backend
  seed B19).

Acceptance: log in as Customer Creator and as Customer Approver → **User Guide** shows in the sidebar outside
Settings; only guides visible to that role are listed; no Upload / edit / delete actions.

### MD-08 Product no longer in BC becomes inactive — Gap

Source: user 2026-12-06. Today nothing happens to a product that BC no longer has: it stays orderable in the app.
`ProductMaster.status` already has `INACTIVE` (`PRODUCT_MASTER.STATUS`, `AppConstants.ts:153`), but no sync sets it.

- After a **complete, successful** item pull sync, every Product Master sourced from BC (has a BC external key) whose
  BC item was not returned is set to **INACTIVE**. Products made in the app (no BC key) are not touched.
- A sync that failed or stopped part-way changes no status (a BC outage must not disable the catalogue).
- Each change is listed in the run's BC Integration Log (product code, old status → INACTIVE).
- INACTIVE products cannot be ordered or planned; existing orders, plans and stock keep them.
- If the item comes back in BC, the next sync sets the product back to the status it had before (**decided
  2026-12-06, user**). The old status is kept with the product when it is set to INACTIVE, so an Admin's own
  INACTIVE (set by hand) is not undone by a sync.

Acceptance: remove an item in BC UAT (or filter it out) → after the next full sync the product shows INACTIVE and is
not in the order product list; a failed sync run changes nothing; the item returns in BC → the product is back to
its old status.

### MD-09 Manage Panel Types — Change

Source is the user's 2026-12-06 request to manage the Panel Type list in Master Data.

- **Master Data → Product Settings → Panel Types** is the shared catalog for Product Master, BC item prefix detection and planning density.
  Seed the existing type codes, labels and prefixes from the Product Master and item code rules.
- Admins use System Setting Manage to register types and edit names, descriptions and status. The management page uses System
  Setting Read. A new entry has a unique type code and two-letter Product Master prefix. If standard and custom
  items require different prefixes, supply both. Otherwise both item codes use the Product Master prefix, which
  appears in both the Standard Prefix and Custom Prefix columns. BC import reads these prefixes from the catalog.
  Every explicitly configured Product, Standard and Custom prefix is
  unique across all three fields and across active and inactive types. On 2026-12-08 the user removed G8T10
  from the catalogue. The `PG` prefix resolves to G2R1 for items carrying either BC panel code.
- The type code and output prefixes are fixed once saved so references and issued codes stay valid. An inactive
  type is excluded from new selections and imports. Existing products and density rows retain it, and
  linked BC products with the same type can still refresh. Reactivation makes the type available again.
- A configured Panel Type Description supplies the Product Master name for all products of that type. Saving a
  change updates existing names. A blank Description uses the original BC name.
- **Import Product From BC** accepts a Product Prefix and searches the configured Standard and Custom Prefixes.
  For example, `PX` searches `PS` and `PC` Item Nos. Direct BC Item No. search also remains available.
- The editor has an optional **Dry Weight (kg/m²)** reference per panel type. Order weight and concrete volume
  continue to use the product-level dry weight from BC. The configured **Density (kg/m³)** is used for planning (MD-06).
- Admins can delete user-added types that have no products or production plans using them. Delete removes the type's weight and density settings after confirmation. Built-in types can be set to Inactive.

Acceptance starts by registering a type using available prefixes. The new type appears in Product Master and is available to BC import. A new panel uses those prefixes for the Product Master and item codes, and its
density is available to planning. Deactivate it and verify that new selections exclude it while existing
records and codes remain valid, then reactivate it. Journey 0 uses the same editor.

### MD-11 Manage Wire Types — Change

Source: user decision 2026-12-07 ("jangan di hardcode, perlu ada confignya"). The wire types (Wired, V Shape, Twelve,
Rear, Non Wire, Non Wire - V Edge, Non Wire - V Groove) were a fixed list in the front end and the backend enum.

- **Master Data → Product Settings → Wire Types** is the catalog for Product Master and BC import (wire letters and fixed tails). Seed the 7 existing types.
- A type has a code, a name and a product tail (one letter followed by the 2-digit wire code, e.g. F → F30, or a fixed
  tail, e.g. N0V). Code and tail are fixed once saved; name and status stay editable. An inactive type is hidden from new selections and imports. Existing products keep it.
- The editor presents the two product tail formats as **Wired, Wire Code** (`F30`, `F45`) and
  **Non Wire, Fixed Tail** (`N00`, `N0V`).
- Admins can delete user-added wire types that have no products using them. Built-in wire types can be set to Inactive.
- Backend (B21): `tb_product_master.wireType` stops being an enum (varchar or FK to the wire type table); the code
  tail, BC preview and worker read the catalog.

Acceptance: add a wire type with its tail and import a BC item that uses it. Deactivate the type and confirm existing products keep it while new matching items show R2.

### MD-12 Product image — Gap

Source: WA feedback #3, 2026-12-19.

- **Edit Product** has an optional image field (PNG or JPEG, max 5 MB). A user with
  `master_data.product_master.update` can add, replace and remove the image, for BC products too.
- The image shows in the product list and on product detail. Other fields that come from BC stay locked, and a BC sync
  keeps the image. An Inactive product still allows a status change only.
- Needed in FE / BE: allow `ImageUploadId` next to `status` when updating a BC-linked product. Omitted = unchanged,
  `null` = removed, new upload = replaced.

Acceptance: upload an image to a BC product, reopen the page → list and detail show it. Replace and remove it, with the
same result after reopening. Product name and dimensions cannot be edited.

### MD-13 Lane capacity can be 0 — Change

Source: WA feedback #3, 2026-12-19.

- Yard Configuration accepts a lane capacity from ~~0.001~~ **0** to 9999.999 m, with at most 3 decimals. Blank and
  negative values are rejected.
- A lane with 0 m is **Configured** and counts as 0 in Yard Capacity. It shows **No capacity** in Auto Lane and the
  Production Plan Report and cannot be used in a plan. It is different from a lane without a saved capacity.
- Needed in FE / BE: lower the minimum in the form, API validation and any database check. Keep `null` (not configured)
  separate from `0`, and reject a 0 m lane in plan allocation.

Acceptance: save 0 on one lane → the yard is complete, its total excludes that lane's length, and the lane cannot be
selected in Auto Lane. Blank, -1 and 0.0001 are rejected.

### ~~MD-10 Configure dry panel weight by profile — Change~~ (removed 2026-12-07)

**Removed 2026-12-07 (user): "hapus aja karena semua product wajib dari BC".** Staging has no local product (186 of 186
active Product Masters carry a BC `externalKey`), so every product uses BC's `kgPerM2` and a profile table has nothing
to apply to. Product creation in E-Ordering is removed too: **Add Product** shows that products come from BC, as
**Add Project** does, and a product edit changes ~~only its status~~ its status and image (changed 2026-12-19, MD-12). `Panel weight for E Order System.xlsx` stays as a
**reference** only: use it to cross-check BC Mapping and Panel Types (e.g. its standard lengths `Sheet1!D52:D55`
corroborate R6), not as stored data. The text below is kept for history.


Source: user decision 2026-12-07 and `Panel weight for E Order System.xlsx`, Sheet1.
The workbook supplies the initial profile weights. Administrators manage subsequent values in
**Master Data → Product Settings → Panel Weight**. The application has no workbook upload or update workflow.

- A profile identifies panel type (including shape), thickness, hollow diameter, hollow count, width and
  NW/Wired category. Store dry weight in kg/m². A blank workbook value does not create a profile.
- Local Product Masters can use a configured weight for an exact match or enter their own weight. Changes
  to a profile apply to the local products that use it. BC-linked products still use BC's `kgPerM2`.
- New orders and planning without an SO use the applied Product Master weight. Planning from an SO uses
  the saved order item weight. Processed plans retain the recorded inputs for reports and Cutting List.

Acceptance: edit a profile in Product Settings, check the next order and non-SO plan for a local product
linked to that profile, and confirm previously saved order and processed plan values. Journey 0 uses the
same settings screen.

---

## 9. Non-functional requirements

| Area | Requirement |
|---|---|
| Printing | Cutting list and packing list print on A4, readable on the yard floor; lanes 1–20 on one page. |
| Data safety | Planning drafts survive back navigation and browser close (PRD-06). |
| Usability | Each role sees only what it needs; the cutting list is a plain table with no planner jargon. |
| Access | Load cap, QR adjustment and QR authorization are limited to authorized roles. |
| Consistency | The system matches BC after every sync; skipped records are logged with a reason. |
| Web ↔ app | Web and mobile app read and write the same QR, stock and adjustment records; a count shown on one equals the other (§3.2 SYNC-08). |

---

## 10. Delivery plan

| When | What | Source |
|---|---|---|
| Week of 2026-12-08 | Wednesday: progress update. Friday: review. | `[1:47:13]` |
| Every Friday, 16:00 SGT, 1 h | Weekly review with Joe, Akhma, Farzana until closed | `[1:53:08]` |
| December 2026 | **Milestone:** Order → Planning → Operation → Inventory flow complete on the web (§0). Reports fine-tuned after. | `[1:42:42]` |
| ~1 week after changes | Live trial: internal team keys in 1–2 real projects, logs issues | `[10:58]` |
| Then | Pilot with 2–3 customers, collect feedback | `[10:58]` |
| From 2027-01-02 | All new projects use e-ordering; customers educated | `[10:58]` |
| After this meeting | Send outstanding-items summary (e-order, planning, inventory/QR) to Joe & Akhma; share mockups of planning UI and cutting list | `[1:52:51]` |

Work concurrently with the QR mobile app developer (Chita), who liaises with Farzana on the QR app (client feedback `feedback/client#1.md` 11:55), on inventory items: the app changes in §3.2 (B11–B13:
scan plan QR, list plans, adjustment on plan bundles, quantity change) are part of the December milestone. The app's
Production environments must be opened before the live trial (open question 27). Farzana's earlier QR app feature
requests were put on hold until this web work is done; review them after the planning flow is final `[1:47:13]`.

Before rollout, train the storemen, packers and logistics team on scan in / scan out discipline; the logistics
supervisor owns finished goods, the production supervisor makes sure everything produced is scanned
`[1:20:11]–[1:42:42]`.

---

## 11. Out of scope (later)

- CO2 / EPD reporting from concrete volume; wastage % from weighed waste `[1:46:12]`
- Machine allocation per lane, bundle storage location (C125, F403) `[1:20:11]`
- Production output feedback screen for the coordinator (paper first; the difference is seen from QR scans)

---

## 12. Open questions

1. ~~Notes list "Replacement, Repacking" without detail: is anything new needed beyond Order Replacement and
   Adjustment → Repacking?~~ **Decided 2026-12-06 (user):** no new screen, but both terms are covered explicitly under their own names (§4 floor terms, ORD-09, INV-04).
2. ~~Unused QR: reuse next day, or cancel and reissue? The meeting allowed either; pick one (INV-03).~~ **Decided 2026-12-05 (user):** cancel (Validate lane) plus quantity change at scan; see INV-03.
3. ~~Bulk load cap: one number per project, or per month per project (e.g. 30–60 loads / month)? (ORD-03)~~ **Decided 2026-12-05 (user):** one cap per project, per order (ORD-03).
4. ~~"Block earlier date, configurable" (notes): is the existing lead time + Delivery Calendar enough, or is a
   per-project setting needed? (ORD-01)~~ **Decided 2026-12-06 (user, recommendation):** enough; no per-project setting (matches ORD-07).
5. ~~INV-02: is QR quantity edit in the mobile app in this release, or only cancel-and-reprint? (Today the app can
   only repack to a new QR through Adjustment.)~~ **Decided 2026-12-05 (user):** both: the app at scan and the web, one backend action (INV-02, SYNC-05).
6. ~~INV-05: is the DO / picking list produced in BC or in this system?~~ **Decided 2026-12-05 (user):** the DO and picking list come from BC (INV-05).
7. ~~PRD-08: confirm the concrete volume formula (density per product) for the m³ total.~~ **Decided 2026-12-05 (user):** volume = weight ÷ density; density configurable in Settings per panel type, not hard-coded (PRD-08, MD-06).
8. ~~"Production Plan Report" is empty in the notes: is PRD-09 enough?~~ **Decided 2026-12-06 (user, recommendation):** yes.
9. ~~PRD-11: what % range counts as "Optimal"? Is lane length fixed at 100 m, or set per lane in Yard Configuration?~~ **Decided 2026-12-06 (user, recommendation):** Under < 95%, Optimal 95–100%, Over > 100%; lane length per lane from Yard Configuration (open question 22).
10. ~~INV-06: is QR authorization its own screen under Inventory Management, or a link to Role Management (where the
    stock-in/out permissions already live)?~~ **Decided 2026-12-05 (user):** existing Role Management, plus a seeded Warehouse role for app users (INV-06).
11. ~~Not discussed in the meeting: if closing SO lines in BC fails when a plan is confirmed, is the plan rolled back,
    or kept and retried?~~ **Decided 2026-12-05 (user):** by sync: an SO closed in BC becomes Closed here, hidden from processing, kept for audit (PRD-02).
12. ~~Not discussed in the meeting: are QR labels printed by the old QR generator, and plans made before PRD-03, still
    valid to scan?~~ **Decided 2026-12-05 (user):** yes, old QR-batch labels still scan (SYNC-02).
13. ~~ORD-07: which lead time for panels?~~ **Decided 2026-12-05:** panels use the Delivery Calendar block date
    (Delivery lead time + Blackout Dates); accessories in self collection can be collected today.
14. ~~ORD-07: an order with both panels and accessories has two collection dates. Is it one order with two dates, or
    split into two orders (one per date), like Bulk Order?~~ **Decided 2026-12-05 (user):** one order with two dates; only self collection may set accessories to today (ORD-07).
15. ~~ORD-05: under-load and over-load. The meeting says under-load cannot be ordered and over-load continues to
    review; the code does the opposite (under-load allowed with a charge warning, over-load blocked). Which is right?~~ **Decided 2026-12-05 (user):** the current code is right: under-load needs the summary checkbox, over-load blocks Next on Select Panel (ORD-05).
16. ~~PRD-07: does a manual QR path ("plan B", the old QR Generator) stay for lanes that do not follow the plan, or is
    it removed (owner decision 2026-11-30 skipped the legacy QR Generator)?~~ ~~2026-12-05: admin-only plan B.~~ **Decided 2026-12-11 (user):** production plans are created on the web. Mobile Planning opens and prints QR labels from web plans (PRD-07, SYNC-01).
17. ~~ORD-05: is Repeat Delivery (same delivery every Day/Week × R, one PO, from the October design) still needed, or
    do Duplicate loads + Bulk Order cover it?~~ **Decided 2026-12-06 (user, recommendation):** not needed; Duplicate loads + Bulk Order + project cap cover it.
18. ~~PRD-05: keep "M1 Extra" as a yard for loose / spare pieces? Related: can the planner plan standard sizes for
    stock without an SO (`[35:59]`: Akhma produces standard 2.5 / 2.6 m)?~~ **Decided 2026-12-06 (user, recommendation):** keep; stock plans without an SO allowed (`WITHOUT_SO`, `EXTRA` PO already in the backend).
19. ~~INV-03: planned vs scanned QR report: in Production Plan Report (planner) or Stock Management (prototype)?~~ **Decided 2026-12-06 (user, recommendation):** Production Plan Report, next to Validate lane.
20. ~~MD-04: the meeting put customers, projects, users and product configuration under ordering ("e-ordering is all
    customer, project management, user management… product configuration") but also said master data can be its
    own group. This document keeps Master Data separate; confirm.~~ **Decided 2026-12-06 (user, recommendation):** Master Data stays its own group.
21. ~~PRD-08: the Excel is a matrix (order lines as rows, lanes as columns). Keep the matrix on the printout because the
    floor knows it, or switch to one block per lane (easier to read, fewer empty cells)? This document assumes the
    meeting's **row per lane** layout; the Excel is reference only.~~ **Decided 2026-12-06 (user, recommendation):** row per lane, as the meeting said; show the mock to Akhma at the next review because the floor knows the matrix.
22. ~~PRD-08 / MD: lane net casting length is 99.25 m on M1 but 109.75–122.2 m on M3. Is the net casting length set per
    lane in Yard Configuration (line length − extruder − start − break − finish), and who maintains it?~~ **Decided 2026-12-06 (user, recommendation):** per lane in Yard Configuration (today `capacityMeters`), maintained by admin / planner.
23. ~~PRD-08: the floor fills in actual, reject lifting, reject storing and storing row by hand. Should the web also let
    the planner or admin key these in from the returned form (until the mobile app captures them)?~~ **Decided 2026-12-06 (user, recommendation):** not now; actual output comes from QR scans; reject detail goes to INV-07 later.
24. ~~PRD-07 / G9: there are two ways to make QR today. The web plan makes QR from SO lines (and closes them in BC);
    the app's Planning tab makes a QR batch from Product + Length with no SO and creates a BC Production Order. Does
    the web plan also create a BC Production Order? Do web plans show in the app's Planning list? Is the app's create
    kept as "plan B" for stock / extra pieces, or removed? (Related: 16, 18.) *Default per the meeting: the web plan
    is the only QR source; the app create is hidden (SYNC-01).*~~ ~~2026-12-05: retain the admin-only app create fallback.~~ **Decided 2026-12-11 (user):** all Production Plan creation moves to the web. Mobile keeps access to web plans and their QR print actions (SYNC-01, SYNC-03).
25. ~~INV-05: the app's Stock Out is a manual scan with no DO. Keep it that way for the milestone (DO stays in BC), or
    link each scan out to a DO number? *Default: no DO for the milestone (SYNC-07).*~~ **Decided 2026-12-05 (user):** yes, no DO for the milestone (SYNC-07).
26. ~~INV-02 / INV-04: app Adjustment asks no reason and returns nothing to the SO. Are a reason and the SO return
    needed for repack-to-fewer-pieces and crush?~~ **Decided 2026-12-05 (user):** as proposed: reason required, missing pieces back to the SO (INV-04, SYNC-04).
27. ~~Rollout: the app's Production environments (SG / MY / ID) are locked. When are they opened for the live trial and
    the 2027-01-02 rollout?~~ **Decided 2026-12-05 (user):** the end-to-end flow first; Production environments opened after it works, before the live trial.
28. ~~PRD-07 / PRD-08: for web plans, are QR labels printed as an A4 PDF from the web, or on NIIMBOT label printers
    from the app (Android M2 verified; iOS not yet)?~~ **Decided 2026-12-05 (user):** NIIMBOT first, ~~from the app and the web~~ (PRD-07, SYNC-03). **Decided 2026-12-06 (user):** NIIMBOT in the app only; the web monitors live quantities and data.
29. ~~PRD-08 / INV-01: where is a **Special** packing instruction entered: on the order line by sales / customer, or
    by the planner on the plan? Default: by the planner on the plan line; Standard comes from the bundle rule.~~ **Decided 2026-12-06 (user, recommendation):** by the planner on the plan line; Standard from the bundle rule. **Updated 2026-12-21:** The planner now sets Packing Instruction per lane in Auto Lane. Summary is read-only.

---

## Appendix A. What the meeting said, in plain words

The transcript (`transcript.md`) is an automatic recording of mixed English, Malay and Indonesian, and many words are
misheard. Common mishearings: "bug order" = bulk order, "qubit" = cubic metre (m³) of concrete, "yacht" = yard,
"E4" = A4 paper, "PC" / "VC" = BC (Business Central), "SIF" / "sieve" = shift, "lane" / "land" = lane. The table
below restates each point, in order, and links it to its requirement.

| Time | What was said (plain words) | Decision | Req |
|---|---|---|---|
| 0:19–3:53 | A new BC product (200 solid, code T45) cannot be added. The system only knows W (wire) and N (non-wire), so sync skips anything else. | Add a config page to map new code letters, then re-sync. Create the missing masters. | MD-01 |
| 3:53–10:58 | Products are locked because they come from BC. The only edit allowed here is publish/unpublish. | Keep products read-only. | MD-01 |
| 3:53–10:58 | Testing the order: an over-loaded order "still can be next, the final happens on the review"; an under-loaded order "cannot" be made. A missing postal code in an address was put down to development data. | Under/over-load rule; conflicts with the code. Postal code: check in UAT data. | ORD-05, Q15 |
| 10:58 | The internal team should key in 1–2 real projects themselves, then hand the system to 2–3 customers. From 2 January, every new project uses it. | Live trial, then pilot, then rollout. | §10 |
| 10:58–20:07 | Bulk order: with **duplicate**, you enter one load and every load is the same. With **individual**, each load can differ. The load count is stuck at 20, which is too low (a month of daily loads is 26–60). | The load cap is set per project at kickoff from the delivery pattern. Admin or sales raise it; otherwise the customer makes a new PO. | ORD-03, ORD-05 |
| 20:07 | Users set the cap from Customer Management → customer → project. | Add the customer-scoped path. The standalone Project Management menu was retained by user clarification on 2026-12-06. | MD-03 |
| 27:51 | Ordering 20 loads of the same item should be eye-catching. | Highlight the load count so the customer is aware (clarified 2026-12-05: not red). | ORD-04 |
| 27:51–33:21 | One product allowed lengths up to 7,710 mm when the real maximum is 5,200 mm. The value came from BC. | Fix it in BC and re-sync. Never edit it here. | ORD-06, MD-02 |
| 33:21 | "Panel line" in the planning monitor is confusing. It means the lines of one SO (same item at different lengths, different products). | Rename to "Order line". Full = nothing left to plan; Partial = some left. | PRD-01 |
| 35:59 | Producing standard sizes for stock. The monitor only shows open SOs from BC. An SO closed in BC disappears here after sync. Planning here closes the SO lines in BC, so nobody keys it into BC by hand. | BC owns SO status. | PRD-02 |
| 35:59 | "Debug" and the plan generator mean nothing to the planner. | Hide them. | PRD-10 |
| 35:59 | Production date due: the planner can pick any SO due by that date, including earlier ones. Akhma usually produces standard sizes (2.5, 2.6 m) too. | Source SO lines include earlier due dates. Planning for stock without an SO is unclear. | PRD-05, Q18 |
| 35:59–48:20 | Lanes 1 to 6 were selected, but the system filled lane 4 first and skipped lanes 2–3. | Fill lanes in the order selected. | PRD-04 |
| 48:20–51:33 | Wire and non-wire panels landed in the same lane, which is impossible on the machine. Type, thickness, hollow/solid and wire cannot mix. | One product ID per lane. Lengths may differ: same length together, longest first. | PRD-03 |
| 51:33 | The cutter may cut in any order and may lose a metre to a defect. The plan is for the planner to see how full a lane is. | The planner sees lane fill. The cutter is free. | PRD-03, PRD-11 |
| 51:36–54:44 | One plan covers one yard. The planner finishes M1, then plans the balance in M2 or M3 as a separate plan. | One yard per plan. | PRD-05 |
| 55:15 | Pressing Back or closing the browser loses the whole plan. | Save draft on every step, plus auto-save at an interval set in Settings. | PRD-06, MD-05 |
| 55:15–1:01:41 | QR labels are made right after planning but are not stock yet. Stock in happens only when the packer scans the packed bundle. The old QR generator is merged into planning, which saves 2–3 hours a day. | QR is generated on plan confirm. Scan = stock in. | PRD-07, INV-01, SYNC-01, 02 |
| 1:01:41–1:20:11 | The plan detail is "too messy" and shows one lane at a time. The yard needs one simple table per yard per shift: lane, product, length, pieces, and total m³ (so the supervisor can decide on overtime: about 80 m³ a shift is the limit). It must print on A4, readable on the floor. | New Cutting List. The plan report becomes a one-page summary. | PRD-08, PRD-09 |
| 1:01:41–1:20:11 | 6 pieces planned in a bundle but only 5 packed. Best: the authorised scanner changes the QR to 5, and the missing piece returns to the SO. Fallback: cancel the QR and print a new 5-piece label. | Adjustable QR quantity. | INV-02, SYNC-05 |
| 1:01:41–1:20:11 | 10 QR planned, 9 used. The planner must know which QR was never scanned, then reuse it or cancel it. | The planner sees unused QR. | INV-03, SYNC-06 |
| 1:20:11–1:42:42 | Planned 100, cast 99, packed 98: the three numbers differ, and that is normal. Planners add 3–4 extra pieces for breakage. | Record plan, output and finished goods separately. | §4, INV-07 |
| 1:20:11–1:42:42 | Repack (take a piece from another bundle), recut, and breakage at loading are inventory adjustments, not production. | Keep them under Inventory → Adjustment. | INV-04, SYNC-04 |
| 1:20:11–1:42:42 | Logistics creates a DO and a picking list. The forklift picker scans bundles onto the trailer, which is stock out. Without discipline in scanning, stock is wrong. | Scan out = stock out. | INV-05, SYNC-07 |
| 1:01:41–1:20:11 | The old QR generator is called "plan B, the manual one", because lanes do not always come out as planned (e.g. 20 planned, 18 made). The worker marks the shortfall on paper and Akhma updates the system. | Manual QR path: open. Shortfall goes through INV-02 / INV-03. | PRD-07, Q16 |
| 1:20:11 | Machine per lane and bundle location (C125, F403) are not needed now. | Out of scope. | §11 |
| 1:20:11–1:42:42 | Storemen and logistics must be trained; the logistics supervisor manages finished goods, the production supervisor makes sure output is scanned. A report of planned m³, raw material used, output and reject % goes to Suryani; unproduced lines go back to Farzana. | Training before rollout. Report later. | §10, INV-07 |
| 1:42:42 | Group the menus: Order Management (customers, projects, users, product config), Production/Plan (SO to QR), Inventory (QR, scan in/out, repack, recut, authorisation). | Three process groups. | §0, MD-04, SYNC-09 |
| 1:46:12 | Concrete m³ can later feed CO2 and EPD reports for auditors, and wastage %. | Later. | §11 |
| 1:47:13 | The QR app's scan in/out does not change now. Farzana's earlier QR app requests wait until the planning flow is final. | Review the app requests after this milestone. | §10, NFR, SYNC-02 |
| 1:47:13–1:53:08 | Three weeks to close. Wednesday progress update, Friday 4 pm SGT review (1 hour). Send the outstanding-items list and the planning and cutting-list mockups. | Weekly cadence. | §10 |

---

## Appendix B. notes.md → requirement

Every line of `notes.md` and where it is covered.

| notes.md (line) | Covered by | Note |
|---|---|---|
| User self create order (1) | ORD-01 | |
| Day = order 1x, Week = many orders that week (2–3) | ORD-01 | |
| Block earlier date, configurable (4) | ORD-01 | Decided 2026-12-06: lead time + Delivery Calendar are enough, no per-project setting (open question 4) |
| 1. Customer PO mandatory, placeholder `COMPANY-PROJECT-XXX` (10–11) | ORD-02 | |
| 2. Configuration to handle new BC products (12) | MD-01 | |
| 3. Number of loads configured per project, now limited to 20 (13) | ORD-03, MD-03 | |
| 4. Highlight number of orders on bulk (14) | ORD-04 | |
| 5. Rule: same Product ID per lane, group by length, longest first (15) | §4, PRD-03 | |
| SO monitor 1. Panel Line → Production Line (18) | PRD-01 | **Differs:** meeting said "Order Line". Document uses Order Line |
| SO monitor 2. SO closed in BC must disappear (19) | PRD-02 | |
| SO monitor 3. Auto-save as draft, duration in Settings (20) | PRD-06, MD-05 | |
| Production Plan Report 1. (empty) (22–23) | PRD-09 | Content taken from the meeting; PRD-09 is enough (open question 8, decided 2026-12-06) |
| Replacement, Repacking (25) | INV-04 (repacking) | Covered by name: §4 floor terms, ORD-09, INV-04 (open question 1, decided 2026-12-06) |
| Cutting List → Packing List (27) | PRD-08 | |
| Flow: Order → Planning → Operation → Inventory (29) | §0 | |
| Menu grouping: Order / Plan / Inventory Management (31–34) | §0, MD-04 | |
| Self Collection 1. Split date for panels, using the block date / lead time like e-order (37) | ORD-07 | Decided: Delivery Calendar block date |
| Self Collection 2. Accessory date can be today (38) | ORD-07 | |
