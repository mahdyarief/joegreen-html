# Journey 0 · Master data setup

Part of [Guided journeys](README.md). Added 2026-12-06 (user: start from master data setup: what is synced from BC
and what is configured when BC changes). Runs before Journey 1: orders need customers, projects, products and yards.

### Catalog setup and item review · 0.1–0.5

| # | Chapter | Signed in as | Ends when |
|---|---|---|---|
| 0.1 | Manage the panel type catalog | Admin | Admin walks through Add panel type (verifying duplicate `XS` is blocked without saving), then deactivates and reactivates built-in X2. Delete applies to user-added, unused types (MD-09) |
| 0.2 | Manage the wire type catalog | Admin | Admin walks through Add wire type (verifying duplicate `REAR` is blocked without saving), then deactivates and reactivates built-in Rear. Delete applies to user-added, unused types (MD-11) |
| 0.3 | Set standard item lengths | Admin | 4300 mm is added to the standard lengths (MD-01) |
| 0.4 | Review a BC groove variant | Admin | `PC10040046000100N0B` is reviewed in BC import (MD-01) |
| 0.5 | Set concrete density for planning | Admin | XS Waterproof, X2 and the fallback values are saved (MD-06) |

### Product import and sync · 0.6–0.9

| # | Chapter | Signed in as | Ends when |
|---|---|---|---|
| 0.6 | Find and link a T45 BC variant | Admin | `PX` returns both `PS` and `PC`. Admin links `PS20000006003000T45` to its existing Product Master and verifies Imported after re-search (MD-01) |
| 0.7 | Investigate a skipped BC item | Admin | Admin follows R1 to Panel Types, reactivates G2R1 and verifies the PG item now shows New (MD-01, MD-02) |
| 0.8 | Recover a skipped wire type and publish | Admin | Admin follows the R2 skip for `PC20040042000700F45` to Wire Types, reactivates Rear, re-syncs and publishes the Draft F45 product (MD-01) |
| 0.9 | Check product removal, failed pulls, and return | Admin | Failed pull keeps `PX1004002200XXXXF30` Published; omitted pull marks it Inactive; return restores Published (MD-08) |

### Customer, project and yard · 0.10–0.12

| # | Chapter | Signed in as | Ends when |
|---|---|---|---|
| 0.10 | Review a BC customer, users, and projects | Admin | Admin opens the customer linked to the staged order, checks Customer Users, and opens its Projects tab |
| 0.11 | Inspect a project, allowed products, and users | Admin | Admin checks the staged project's BSO overview, Allowed Products (Self Collection), and assigned Customer Users |
| 0.12 | Inspect a configured yard and lane capacity | Admin | Admin opens Edit on the staged yard, reviews net lane capacity (m), and hands off to Journey 1 (`order-create`) |

~~Configure dry weight for a panel profile~~ was removed 2026-12-07 with Panel Weight (MD-10.4).

All chapters are Web. Starting a chapter from the list loads its staging sample. **Next chapter** carries the current session settings and imports forward, including the handoff to Journey 1.1. The chapters follow the three
setup phases above: **Catalog setup and item review** (`0.1`–`0.5`) → **Product import and sync** (`0.6`–`0.9`) → **Customer, project and
yard** (`0.10`–`0.12`). The `#/journeys` list shows the same three phase groups above the chapters, and searching a phase name
such as "catalog" keeps that group. Use the same Panel Types, Wire Types, Import From BC and BC Integration Logs controls in guided and Free use sessions.

Chapter 0.6 uses the settings already in the session to find and link a verified BC variant. Chapters 0.7 and 0.8 demonstrate how inactive catalog entries cause BC skips and how to reactivate the type. Chapter 0.9 simulates an interrupted pull, an omitted `PC10040022000100F30` item and its return.

## End-to-end setup workflow

Source Mermaid: [`journey-0-workflow.mmd`](journey-0-workflow.mmd). The table above lists the guided steps in order. This diagram shows the operational dependencies and decisions, including Delete and BC skip outcomes.

- **0.1–0.5** siapkan katalog panel dan wire, aturan panjang untuk Item No., serta density dan fallback untuk planning. Tipe bawaan dikelola lewat Edit dan status. Delete tersedia untuk tipe tambahan pengguna dan memerlukan tipe yang belum dipakai.
- **0.6–0.9** gunakan katalog saat import atau sync BC. Panjang baru yang cocok dengan Product Master akan terhubung ke master yang sama. Master baru masuk sebagai Draft sebelum Publish. R1 dan R2 mengarah ke katalog yang sesuai, lalu item dicek ulang. Sync gagal mempertahankan status produk. Full pull yang berhasil bisa menonaktifkan item yang hilang dan memulihkan status sebelumnya ketika kembali.
- **0.10–0.12** periksa customer, BSO dan produk yang diizinkan, akses customer, serta kapasitas lane. Buat order pada Journey 1.1. Production Planning kemudian memerlukan SO yang sudah dirilis, yard dan lane aktif, serta pengaturan concrete.

```mermaid
flowchart TD
    START(["Journey 0 · Master data setup"])

    subgraph CONFIG["Catalog setup and item review · 0.1–0.5"]
        PT["0.1 Panel Types\nProduct, Standard and Custom Prefixes\nDescription, dry weight and density"]
        WT["0.2 Wire Types\nWired with wire code or Non Wire with fixed tail"]
        LENGTHS["0.3 Standard lengths in Panel Types\nListed length → Standard Prefix\nOther length → Custom Prefix"]
        GROOVE["0.4 Review staging U8004 / N0B in Import From BC\nKnown BC variants are recognized automatically"]
        DENSITY["0.5 Edit density per Panel Type\nPlanning defaults: fallback and shift limit"]
        REMOVE{"Need to remove a catalog type?"}
        SEEDED{"Built-in type?"}
        USED{"Still referenced?"}
        EDIT["Use Edit to set Inactive\nExisting references remain"]
        DELETE["Delete user-added type after confirmation"]
    end
    START --> PT & WT
    PT --> LENGTHS & DENSITY & REMOVE
    WT --> GROOVE & REMOVE
    PT --> GROOVE
    REMOVE -->|Yes| SEEDED
    SEEDED -->|Yes| EDIT
    SEEDED -->|User-added| USED
    USED -->|Yes| EDIT
    USED -->|Unused| DELETE

    subgraph BC["Product import and sync · 0.6–0.9"]
        IMPORT["Import From BC / Sync From BC\nProduct Prefix PX searches PS and PC\nExact BC Item No is also supported"]
        RESULT{"What did the import find?"}
        R1["0.7 R1 · Activate G2R1 in Panel Types\nSearch again to verify the PG item shows New"]
        R2["0.8 R2 · Check Wire Types\nActivate Rear and re-sync the new F45 item"]
        FIX["Verify Item No, wire code or dimensions in BC\nCorrect the source and retry"]
        CONFLICT["Review a conflicting BC identity before linking"]
        DELETED["R7 · Skip the locally deleted Product Master\nReview the record before another import"]
        LINKED["Already linked · keep the existing Product Master"]
        MATCH{"Existing Product Master with the same code?"}
        MERGE["0.6 Link eligible lengths to the existing master\nExample PS20000006003000T45 → PX2000000600XXXXT45"]
        DRAFT["New Product Master is Draft\nUse Panel Type Description when set, otherwise use the BC name"]
        PUBLISH["0.8 Review and publish Rear F45"]
        LIFE{"0.9 F30 lifecycle · was the full pull successful?"}
        KEEP["Failed pull · keep product status"]
        PRESENT{"Item present in BC?"}
        AUTO_INACTIVE{"Marked inactive by sync?"}
        RETAIN["Keep current product status"]
        MISSING["Item missing · mark Inactive"]
        RETURN["Item returned · restore previous status"]
    end
    LENGTHS & GROOVE --> IMPORT
    IMPORT --> RESULT
    RESULT -->|Panel type missing or inactive| R1 --> IMPORT
    RESULT -->|Wire type missing or inactive| R2 --> IMPORT
    RESULT -->|R3–R5 invalid source| FIX --> IMPORT
    RESULT -->|R7 local deleted product| DELETED
    RESULT -->|Conflicting identity| CONFLICT
    RESULT -->|Already linked| LINKED
    RESULT -->|Valid item| MATCH
    MATCH -->|Yes| MERGE
    MATCH -->|No| DRAFT --> PUBLISH
    MERGE & PUBLISH --> LIFE
    LIFE -->|No| KEEP
    LIFE -->|Yes| PRESENT
    PRESENT -->|Missing| MISSING -->|Later pull finds it| AUTO_INACTIVE
    PRESENT -->|Present| AUTO_INACTIVE
    AUTO_INACTIVE -->|Yes| RETURN
    AUTO_INACTIVE -->|No| RETAIN

    subgraph READY["Customer, project and yard · 0.10–0.12"]
        CUSTOMER["0.10 Find the synced customer\nReview Customer Users and Projects"]
        PROJECT["0.11 Open the project and review its BSO"]
        BSO{"Project active and BSO In Progress?"}
        WAIT["Resolve project or BSO status before ordering"]
        ACCESS["Review published Allowed Products\nSelf Collection and assigned Customer Users"]
        ORDERABLE{"Active project with a published product allowed by its BSO?"}
        REVIEW_ORDER["Review the Product Master status and the BSO lines"]
        YARD["0.12 Open Yard Configuration"]
        LANE{"Active yard and configured BC lanes?"}
        CAPACITY["Set net casting capacity on available lanes\nLanes missing from BC are excluded"]
        OPS["Truck and Delivery Calendar settings\nLocal settings · no guided chapter"]
    end
    START --> CUSTOMER & YARD & OPS
    CUSTOMER --> PROJECT --> BSO
    BSO -->|No| WAIT --> BSO
    BSO -->|Yes| ACCESS
    ACCESS & LINKED & MERGE & PUBLISH --> ORDERABLE
    ORDERABLE -->|Needs review| REVIEW_ORDER --> ACCESS
    YARD --> LANE
    LANE -->|Needs setup| CAPACITY --> LANE

    ORDER(["Journey 1.1 · Create Order\nActive project, allowed products and delivery settings"])
    PLAN(["Journey 1 · Production Planning\nReleased SO, active yard lanes and concrete settings"])
    ORDERABLE -->|Yes| ORDER
    OPS --> ORDER
    ORDER & DENSITY --> PLAN
    LANE -->|Ready| PLAN
```

## What comes from BC and what is set here

The cron times below are reference from `backend-feat-166/.env.example`. The mock runs manual pulls and
selected imports against local fixtures.

| Cron | BC → app | Set in the app |
|---|---|---|
| 00:30 | Customer details | Status, other details, customer users |
| 01:00 | Items → Product Master via Panel Types and Wire Types | Product and item prefixes, wire letters and fixed tails, Standard lengths in Panel Types, publication status |
| 02:30 | Blanket Sales Order (BSO) → project and allowed products | Project status, address, contact, load cap, self collection and users |
| 03:00 | Resources → yard membership | Yard status and net lane capacity in metres |
| 03:00 | Released production orders | Addressed in Plan Management |
| — | Local settings | Truck, calendar, concrete density, roles and access |

- For a skipped BC item, read the rule in Import From BC or BC Integration Logs. R1 directs Admin to Panel Types and R2 to Wire Types. Update the relevant catalog or correct the source data in BC, then retry. Product 164's actual BC length correction is a BC UAT data task.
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

- [x] **0-23** (2026-12-08) Align the chapters and workflow with seeded type protection, Standard lengths in Panel Types, direct BC prefix search and item linking, and catalog recovery with a verified retry. Keep the Journey 1.1 handoff. Run `node scripts/journeys-check.mjs --master-data-chain` with the web server on port 5599.
- [x] **0-24** (2026-12-09) Show the setup phases as groups in the `#/journeys` list: a `phase` on each chapter
  (`js/tour/journeys.js`), one group row per phase (`js/pages/journeys.js`), and the phase name in the list search
  (`js/tour/filter-chapters.js`), so the 12 chapters read as catalog → import/sync → customer/project/yard. Split the
  chapter table below into the same three groups and re-checked every chapter number and branch of
  `journey-0-workflow.mmd` against `js/tour/journeys.js` (chained `next` 0.1 → … → 0.12 → `order-create`, and local
  settings marked as not a chapter). Check: `node scripts/journeys-check.mjs` filter assertions and the
  `#/journeys?journey=0` render at 1440×900.
