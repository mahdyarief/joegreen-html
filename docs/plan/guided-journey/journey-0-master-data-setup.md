# Journey 0 · Master data setup

Part of [Guided journeys](README.md). Added 2026-12-06 (user: start from master data setup: what is synced from BC
and what is configured when BC changes). Runs before Journey 1: orders need customers, projects, products and yards.

| # | Chapter | Signed in as | Ends when |
|---|---|---|---|
| 0.1 | Manage the panel type catalog | Admin | Admin walks through Add panel type (verifying duplicate `XS` is blocked without saving), then deactivates and reactivates X2 (MD-09) |
| 0.2 | Manage the wire type catalog | Admin | Admin walks through Add wire type (verifying duplicate `REAR` is blocked without saving), then deactivates and reactivates Rear (MD-11) |
| 0.3 | Configure and verify a BC mapping | Admin | The staged Rear item passes R2 and F → Rear is saved (MD-01) |
| 0.4 | Map a BC panel code and literal tail | Admin | `U8004` (groove 4) and literal tail `N0B` are mapped and verified on `PC10040046000100N0B` (MD-01.9) |
| 0.5 | Set concrete density for planning | Admin | XS Waterproof, X2 and the fallback values are saved (MD-06) |
| 0.6 | Configure a new panel type end to end | Admin | `XS_WATERPROOF` and `REAR` are added, mapped in BC Mapping, verified, and given density `2370` (MD-01, MD-06, MD-09, MD-11) |
| 0.7 | Investigate a skipped BC item | Admin | The PG item is traced from the R1 skip to the BC reference in the editor (MD-01, MD-02) |
| 0.8 | Add a BC mapping from BC Integration Logs and publish | Admin | Admin opens a skipped Rear item in BC Integration Logs, clicks Add mapping from the error row, saves `F → Rear`, re-syncs to Draft, and publishes `PX1004002200XXXXF30` (MD-01) |
| 0.9 | Check product removal, failed pulls, and return | Admin | Failed pull keeps `PX1004002200XXXXF30` Published; omitted pull marks it Inactive; return restores Published (MD-08) |
| 0.10 | Review a BC customer, users, and projects | Admin | Admin opens the customer linked to the staged order, checks Customer Users, and opens its Projects tab |
| 0.11 | Inspect a project, allowed products, and users | Admin | Admin checks the staged project's BSO overview, Allowed Products (Self Collection), and assigned Customer Users |
| 0.12 | Inspect a configured yard and lane capacity | Admin | Admin opens Edit on the staged yard, reviews net lane capacity (m), and hands off to Journey 1 (`order-create`) |
| ~~—~~ | ~~Configure dry weight for a panel profile~~ | Admin | Removed 2026-12-07 with Panel Weight (MD-10.4) |

All chapters are Web and start from staging data. Use Free use: Web for a continuous session. The chapters follow
the real setup order: **Product Settings** (`0.1`–`0.6`) → **Product sync & lifecycle** (`0.7`–`0.9`) → **Customer,
Project & Yard** (`0.10`–`0.12`). Chapter 0.3 starts with its own copy of BC Mapping with F omitted so the Admin can
test the same real item before and after restoring the rule.

The guided overlay uses the same pages and actions as Free use. **Sync From BC** and BC Integration Logs
are available on Product. Chapters 0.1–0.6 use **Product Settings** to reach **Panel Types**, **Wire Types**,
**BC Mapping**, and **Concrete Density**. Chapter 0.7 uses **Import From BC** to open **Add mapping** with the
actual PG skip and G2R1 reference. Chapter 0.8 opens **Add mapping** directly from a skipped row in **BC Integration
Logs**, re-syncs, and publishes the Draft product. Chapter 0.9 simulates an interrupted pull, an omitted item
(`PC10040022000100F30`), and its return against the staged `PX1004002200XXXXF30` product.

## End-to-end setup workflow (by data dependency)

Source Mermaid terpisah: [`journey-0-workflow.mmd`](journey-0-workflow.mmd).

Urutan dimulai dari **Level 0 (data independen yang tidak punya relasi ke master data lain)**:
- **Level 0 (Independen / Root):** Panel Types (`0.1`), Wire Types (`0.2`), Customer (`0.10`), Yard Resources (`0.12`), serta Local Settings (Truck, Delivery Calendar, Roles).
- **Level 1 (Butuh Level 0):** BC Mapping (`0.3`, `0.4` ← Panel + Wire Types), Concrete Density (`0.5` ← Panel Types), Customer Users (← Customer + Roles), Yard Lane Capacity (← Yard Resources).
- **Level 2 (Butuh Level 1):** Product Master Sync & Lifecycle (`0.7`, `0.8`, `0.9` ← BC Mapping).
- **Level 3 (Butuh Level 0/1 + Level 2):** Project & BSO (`0.11` ← Customer + Customer Users + Published Product Master).
- **Level 4 (Transaksi / Journey 1):** Sales Order (← Project + Truck + Calendar) & Production Planning (← Released SO + Product Density + Active Yard Lanes).

```mermaid
flowchart TD
    START(["Start: Master Data Setup (Admin)"])

    %% Level 0: Independent root data (no dependency on other master data)
    subgraph L0["Level 0: Data Independen (Tanpa Relasi)"]
        PT["0.1 Panel Types\n(Product Settings)"]
        WT["0.2 Wire Types\n(Product Settings)"]
        CUST["0.10 Customer\n(BC Cron 00:30 / Import)"]
        YARD["0.12 Yard Resources\n(BC Cron 03:00 / Sync)"]
        OPS["Local Settings\n(Truck, Delivery Calendar, Roles)"]
    end

    START --> PT
    START --> WT
    START --> CUST
    START --> YARD
    START --> OPS

    %% Level 1: Depends on Level 0
    subgraph L1["Level 1: Konfigurasi Turunan"]
        D_PT{"Panel family / groove\nsudah ada?"}
        ADD_PT["Add / Activate Panel Type\n(Name, Prefix, Groove)"]
        D_WT{"Wire family\nsudah ada?"}
        ADD_WT["Add / Activate Wire Type"]
        MAP["0.3 & 0.4 BC Mapping\n(R1a, R1, R2, R3, R6)"]
        CHK_MAP{"Check BC Item\nlolos semua rule?"}
        DEN["0.5 Concrete Density\n(Per Panel Type + Fallback + Shift Limit)"]
        E2E["0.6 Verify Product Settings E2E"]
        CUSER["Customer Users\n(Status & Akun Customer)"]
        D_YARD{"Status Yard?"}
        YARD_CAP["Set Net Lane Capacity (m)\n-> Active"]
        YARD_HIDE["Hidden from Planning\n(MISSING_FROM_BC)"]
    end

    PT --> D_PT
    D_PT -->|Belum| ADD_PT --> MAP
    D_PT -->|Sudah| MAP
    D_PT -->|Sudah| DEN
    ADD_PT --> DEN

    WT --> D_WT
    D_WT -->|Belum| ADD_WT --> MAP
    D_WT -->|"Sudah / Literal tail"| MAP

    MAP --> CHK_MAP
    CHK_MAP -->|"Catalog kurang"| D_PT
    CHK_MAP -->|"Rule belum cocok"| MAP
    CHK_MAP -->|Pass| E2E
    DEN --> E2E

    CUST --> CUSER
    OPS --> CUSER

    YARD --> D_YARD
    D_YARD -->|"NEW / NEEDS_CONFIGURATION"| YARD_CAP
    D_YARD -->|"MISSING_FROM_BC"| YARD_HIDE
    D_YARD -->|"CONFIGURED"| READY_PLAN

    %% Level 2: Product Sync & Lifecycle (depends on BC Mapping)
    subgraph L2["Level 2: Product Master (BC Items Cron 01:00)"]
        PSYNC["Import / Sync From BC"]
        D_RES{"Hasil validasi\nBC Item?"}
        FIX_BC["Fix data di Business Central\n(R5: dimensi tidak valid)"]
        PSKIP["0.7 / 0.8 Investigate Skipped Item\n(Import Preview or BC Integration Logs -> Add Mapping)"]
        PREST["Restore lokal\n(R7: soft-deleted diblok BC)"]
        PDRAFT["0.8 Imported as Draft\n& Cek BC Integration Logs"]
        PPUB["0.8 Review & Publish Product\n(Status: Published)"]
        PLIFE{"0.9 Lifecycle Sync"}
        PKEEP["Interrupted pull:\nStatus tetap"]
        PINACT["Item hilang di pull penuh:\nAuto Inactive"]
        PAUTO["Item kembali:\nAuto Published"]
    end

    E2E --> PSYNC
    PSYNC --> D_RES
    D_RES -->|"R5: Bad BC data"| FIX_BC --> PSYNC
    D_RES -->|"R1/R1a/R2/R3: Unmapped"| PSKIP --> MAP
    D_RES -->|"R7: Soft-deleted"| PREST --> PPUB
    D_RES -->|"Valid & Mapped"| PDRAFT --> PPUB
    PPUB --> PLIFE
    PLIFE -->|"Interrupted"| PKEEP
    PLIFE -->|"Omitted"| PINACT -->|"Returns"| PAUTO

    %% Level 3: Project & BSO (depends on Customer + Published Products)
    subgraph L3["Level 3: Project & BSO (BC Cron 02:30)"]
        PRJ["0.11 Sync / Import Project (BSO)\n(Customer -> Projects)"]
        D_BSO{"BSO status\nIN_PROGRESS?"}
        WAIT_BSO["Update status BSO di BC"]
        PRJ_CFG["Set Max Loads, Address & Contact\nAllowed Products & Self Collection\nAssign Customer Users"]
    end

    CUSER --> PRJ
    PPUB --> PRJ
    PRJ --> D_BSO
    D_BSO -->|No| WAIT_BSO --> PRJ
    D_BSO -->|Yes| PRJ_CFG

    %% Level 4: Ready for Journey 1
    subgraph L4["Level 4: Siap untuk Journey 1 (Order to Delivery)"]
        READY_ORD(["Sales Order Creation\n(Customer + Project/BSO + Allowed Products + Truck/Calendar)"])
        READY_PLAN(["Production Planning\n(Released SO + Concrete Density + Active Yard Lanes)"])
    end

    PRJ_CFG --> READY_ORD
    OPS --> READY_ORD
    READY_ORD --> READY_PLAN
    DEN --> READY_PLAN
    YARD_CAP --> READY_PLAN
```

## What comes from BC and what is set here

The cron times below are reference from `backend-feat-166/.env.example`. The mock runs manual pulls and
selected imports against local fixtures.

| Cron | BC → app | Set in the app |
|---|---|---|
| 00:30 | Customer details | Status, other details, customer users |
| 01:00 | Items → Product Master, via BC mapping | Panel type catalog, wire type catalog, mapping, publication status |
| 02:30 | Blanket Sales Order (BSO) → project and allowed products | Project status, address, contact, load cap, self collection and users |
| 03:00 | Resources → yard membership | Yard status and net lane capacity in metres |
| 03:00 | Released production orders | Addressed in Plan Management |
| — | Local settings | Truck, calendar, concrete density, roles and access |

- For a new or corrected BC item, find the item in the import preview, fix the named mapping rule or correct the source data in BC, then pull again. Integration Logs shows the row outcome. Product 164's actual BC length correction is a BC UAT data task.
- For a missing or returned BC item, a complete pull records status changes and restores automatically inactivated products on return. An interrupted pull leaves product statuses alone. R7 still blocks bringing back a soft-deleted Product Master by importing it.
- For a new or changed BSO, import the customer, then import or sync from its Projects tab. The global Project Management menu gives a second path to the same project details. The BSO lines drive availability. Active local settings such as account assignments, cap and self collection survive a refresh.
- New and returning lanes need capacity. Production Planning takes its yard choices from active Yard Configuration records and hides lanes missing from BC. Each plan assigns a Product ID to a lane for its date and shift.

## Tasks

- [x] 0-1 Chapter list (this doc, `js/tour/journeys.js`).
- [x] 0-2 MD-01 BC mapping page + skip reason in the import preview (2026-12-06; see `master-data/product.md`).
- [x] 0-3 (2026-12-06) MD-03 project under Customer + load-cap field (closes the admin side of ORD-03): "Max Loads per
  Order" on project edit, saved by `api.projects.update`, shown on project detail; the field is on the
  `master_data.project.update` route. Customer → Projects links to the project detail / edit (MD-03.3 verified).
- [x] 0-4 (2026-12-06) Walked 0.1–0.5 in the mock as Admin at 1440×900. Fixed: the tour overlay is removed with the
  import dialog (emit close after `modal.close()`); `/journeys` redirected signed-in users away, so Exit never landed;
  the end card crashed when a chapter has no next.
- [x] 0-5 (2026-12-06) Steps of 0.1–0.5 in `js/tour/journeys.js`, `data-tour` targets on the screens they point at,
  and the events they wait for (`mapping:saved`, `bc:import-opened`, `bc:searched`, `customer:imported`,
  `product:imported`, `bc:import-closed`, `product:published`, `project:saved`, `yard:saved`).
- [x] 0-6 (2026-12-06, user: "stepnya kurang detail … belum ngisi udah submit") 0.1 walks the edit step by step:
  BC Mapping → Add row under R1 → type QX → choose its panel type → Save. Example = `QX07064076003000W30`, the
  unmapped-prefix row in `js/mock/bc-items.js`. Steps wait on `mapping:row-added` / `mapping:key-set` /
  `mapping:value-set` with `done.match` (engine.md), so Save before filling never ends the chapter.
- [x] 0-7 (2026-12-06, user: "pastikan semua journey 0 detail") 0.2–0.5 one action per step, on real seed rows:
  0.2 C-00015 (type, Search, tick, Import, Close); 0.3 QX search shows the R1 skip, then PC07064076003000W30 → "BC
  Panel 1", search, Edit, Published, Save; 0.4 C-00001 → PRJ-0001: load cap, Save, Allowed Products, self collection,
  Customer Users; 0.5 view, Edit, lane capacity, Save. Each chapter walked headless to "complete" doing the real
  actions (no Skip). 0.4 shows the users instead of assigning one: every active user of C-00001 is already on PRJ-0001
  and PRJ-0002 in the seed, and other C-00001 projects have no allowed products.

- [x] **0-8** (2026-12-06) Replace the queue-only master-data pulls with simulated data updates and integration run details. Guide the QX recovery through the same product, customer onboarding through the BSO, and the yard handoff to planning.
- [x] **0-9** (2026-12-06) Add the MD-08 lifecycle and MD-06 density chapters. Cover API edge cases in `scripts/journey-0-integration-check.mjs`.

- [x] **0-10** (2026-12-06) Share the same app controls in the guide and Free use. Stage lifecycle responses in the demo feed and use the real Sync, Lane Usage, Create Order and Concrete Density screens.

- [x] **0-11** (2026-12-06) Move Concrete Density to Product alongside BC Mapping and guide the user through that normal entry point.
- [x] **0-12** (2026-12-06) Guide Admin through the Panel Types editor, explain the item prefix fields, then
  deactivate and reactivate X2 using the same controls as Free use.
- [x] **0-13** (2026-12-06) Point chapters 0.1, 0.7 and 0.8 at the Product Settings sidebar menu and its index.
- [x] **0-14** (2026-12-07) Restore editable BC Mapping in 0.1 with the staged F30 Rear item.
  Use the actual PG lintel/stiffener skip and its G2R1 reference in 0.3.
- [x] **0-15** (2026-12-07) Add the complete Add mapping → Save mapping → Sync From BC → BC Integration Logs
  walkthrough in 0.10. Its isolated session presents the real Rear item as a new arrival.
- [x] **0-17** (2026-12-07) Removed chapter 0.9 (Panel Weight) with MD-10; 0.10 keeps its number so links stay valid.
- [x] **0-16** (2026-12-07) PG now imports through panel code G2R1, so 0.3 and 0.10 start from an isolated copy
  without the G2R1 and PG rows and Add mapping opens the G2R1 panel code.
- [x] **0-18** (2026-12-07) Add chapter 0.11 (`wire-types`, MD-11) for the Wire Types catalog in Product Settings,
  align 0.3 step 4 copy with the G2R1 mapping key, and cover Wire Types and product variant merging in `journey-0-integration-check.mjs`.
- [x] **0-19** (2026-12-07) Enter 0.1 through Product Settings; restore 0.6 (`product-lifecycle`) using staged item
  `PC10040022000100F30` (`PX1004002200XXXXF30`); add 0.12 (`bc-mapping-groove-tail`, R1a `U8004` + R2 `N0B`) and
  0.13 (`product-settings-e2e`, Panel Types → Wire Types → BC Mapping → Concrete Density).
- [x] **0-20** (2026-12-08) Reorder Journey 0 chronologically from Product Settings (`0.1` Panel Types → `0.2` Wire
  Types → `0.3` BC Mapping → `0.4` Groove & Tail Mapping → `0.5` Concrete Density → `0.6` Product Settings E2E) to
  Product Sync & Lifecycle (`0.7` Skipped Item → `0.8` Recovery Sync → `0.9` Lifecycle) and Customer/Project/Yard
  (`0.10`–`0.12`), keeping all chapter `id`s stable and updating `bc-mapping-guide.js` link (`Journey 0.8`). Added
  end-to-end Mermaid setup workflow diagram with branches.
- [x] **0-21** (2026-12-08) Add chapter `0.9` (`bc-mapping-from-log`) to walk through opening **Add mapping** directly
  from a skipped item row in **BC Integration Logs** (`data-tour="bc-log-add-mapping-<itemNo>"`), saving `F → REAR`,
  re-syncing, and verifying the Draft import in logs. Updated `0.1` and `0.2` to walk through the Add form and
  duplicate-code rejection without saving.
- [x] **0-22** (2026-12-08) Audited Journey 0 (`0.1`–`0.12`) against `journey-0-workflow.mmd`, eliminated redundancy
  by merging BC Integration Logs recovery + Draft→Published into `0.8` (`bc-mapping-recovery`), replaced the 1-step
  stubs in `0.10` (`customer-sync`), `0.11` (`project-setup`), and `0.12` (`yard-setup`) with interactive multi-step
  flows, and connected `0.12` `next: "order-create"` to hand off cleanly into Journey 1.
