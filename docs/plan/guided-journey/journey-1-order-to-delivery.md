# Journey 1 · Order to delivery

Part of [Guided journeys](README.md). The [workflow](#end-to-end-workflow) maps the main path and its decisions to the chapters below. Order and stock chapters use the staged references in `js/tour/order-to-delivery-setup.js`. Chapter 1.27 uses the separate BC Production reference plan. See [requirements](../../../workflow/requirement.md) for the acceptance criteria.

| # | Chapter | Persona · signed in as | App | Ends when | Source |
|---|---|---|---|---|---|
| 1.1 | Customer creates an order | Customer Creator | Web | Day delivery for project H038/04 is submitted with its ship-to details, 500 and 3,300 mm panels, a BSO accessory, and the under-load confirmation | ORD-01–06, ORD-08 |
| 1.2 | Customer approver reviews the order | Customer Approver | Web | Approved order is sent to Sales/Admin | §3 step 1, Order History |
| 1.3 | Confirm the order and plan its released lines | Sales / Planner · Admin | Web | Confirm the submitted order, then allocate its 3,300 mm and 500 mm panels to A1 lane 00 on the Day shift, with one QR per length | PRD-01–08, SYNC-01 |
| 1.4 | Review the Production List and bundle QR codes | Planner · Admin | Web | Review the two lengths in Production List, then find their QR codes in the plan's Bundles tab | PRD-03, PRD-08 |
| 1.5 | Scan a plan bundle into stock | Packer · Loading Team | Mobile | Find the web plan, scan one bundle, then close its completed receipt | INV-01, SYNC-01, SYNC-02 |
| 1.6 | Validate the lane and return unused pieces | Planner · Admin | Web | Review the stock-in count, invalidate the other QR and return its pieces to the SO | PRD-09, INV-03, SYNC-06 |
| 1.7 | Scan the plan bundle out for delivery | Picker · Loading Team | Mobile | The cancelled QR is declined and the stocked bundle has a completed Stock Out receipt | INV-05, SYNC-07, SYNC-08 |
| 1.8 | Validate and submit a weekly Duplicate Order (Bulk Order before 2026-12-19) | Customer Creator | Web | Correct the date, PO, load cap, panel length and overload, then submit three separate orders | ORD-01–06, ORD-08 |
| 1.9 | Bulk Order (Duplicate loads before 2026-12-19) | Customer Creator | Web | The system multiplies the entered quantities across three loads and saves one order | ORD-03–05 |
| 1.10 | Individual loads | Customer Creator | Web | One order preserves the combined quantities entered for three loads | ORD-03–05 |
| 1.11 | Collect panels and accessories on different dates | Customer Creator | Web | See Panel selection lock when only the accessory date exists, enter the panel dates, then submit one order with both dates | ORD-07 |
| 1.12 | Request a correction | Customer Approver | Web | Revise records a reason and returns the order for correction | §3 |
| 1.13 | BC quantity shortage | Admin | Web | Review the shortage and leave the order pending confirmation | PRD-01 |
| 1.14 | BC line mapping required | Admin | Web | See the BSO line mapping issue before a confirmation can proceed | PRD-01 |
| 1.15 | BC availability check unavailable | Admin | Web | See the retryable availability error | PRD-01 |
| 1.16 | BC confirmation fails | Admin | Web | See the failed confirmation status without releasing the order | PRD-01 |
| 1.17 | Save and reopen a plan draft | Admin | Web | Reopen the draft from the list with the Day shift and released SO lines selected | PRD-06 |
| 1.18 | Stock in a short bundle | Loading Team | Mobile | Complete the receipt for two of three planned pieces with a reason, then continue to 1.23 on the same SO | INV-02, SYNC-05 |
| 1.19 | Stock in a bundle with extra pieces | Loading Team | Mobile | Complete the receipt for four of three planned pieces with a reason. The original SO allocation is unchanged | INV-02, SYNC-05 |
| 1.20 | Reject unknown and duplicate QR codes | Loading Team | Mobile | Reject an unknown code and a repeat of an eligible code before submitting a stock movement | INV-01, SYNC-02 |
| 1.21 | Retry failed BC production output | Admin | Web | Post the existing output entry to its Production Order without a repeat stock movement | INV-01, SYNC-10 |
| 1.22 | Undo an incorrect scan | Admin | Web | Undo a mistaken Stock Out with a reason and a compensating movement | INV-01, §7.1 |
| 1.23 | Trace a shortfall in Planning Monitor | Admin | Web | Expand the allocation from 1.18 and see one piece returned to the same SO. Direct Start prepares the shortfall | INV-02, PRD-02 |
| 1.24 | Review a closed SO audit record | Admin | Web | Find the order under Closed and open its audit history | PRD-02 |
| 1.25 | Trace a bundle in Scan History | Admin | Web | Find the exact bundle, actor, quantity and plan reference. Date and user filters are available | INV-01 |
| 1.26 | Reject a web Stock In adjustment without a reason | Admin | Web | Confirm two packed pieces without a reason and inspect the failed receipt. Stock and SO quantities are unchanged | INV-02, SYNC-05 |
| 1.27 | Review a multi-customer production plan with T45 | Planner · Admin | Web | Trace a T45 line split across two lanes from the Production List through the report and the plan's Bundles tab | PRD-02, PRD-03, PRD-08, PRD-09 |
| 1.28 | Submit a claim for damaged delivered panels | Customer Creator | Web | Submit a three-piece damage claim on one of the dispatched order's two panel lines | ORD-09 |
| 1.29 | Claim the missing panels from a short delivery | Customer Creator | Web | Submit the two missing pieces recorded on the sample delivery note | ORD-09, INV-04 S8 |
| 1.30 | Approve or reject replacement claims | Admin | Web | Approve the two missing pieces and reject the damage claim with a reason | ORD-09 |
| 1.31 | Trace the replacement claims in the complaint report | Admin | Web | Find both claim IDs, quantities and statuses under the same order | ORD-09 |

The `#/journeys` list groups these chapters by the five stages of the [workflow](#end-to-end-workflow): **Create order**
(1.1, 1.8–1.11), **Approval and Sales Order confirmation** (1.2, 1.12–1.16, 1.24), **Production planning** (1.3, 1.4,
1.17, 1.27), **Stock In and monitoring** (1.5, 1.18–1.23, 1.25, 1.26) and **Lane validation to Stock Out** (1.6, 1.7,
1.28–1.31). Each chapter is listed once, in the stage where most of its walkthrough runs; the list follows the stage
order, so chapter numbers are not sequential down the page. The table above keeps chapter order.

Use **Next chapter** through 1.1–1.7 and 1.28–1.31 to carry the same order, plan and stock movements in one browser tab across roles and apps. Continue from 1.18 to 1.23 to trace the actual shortfall from Mobile to Web. **Start** opens each chapter independently and prepares its prerequisites through the mock APIs. The walkthrough uses the Free Use screens and validation.

## End-to-end workflow

Solid arrows show the decisions and handoffs in each stage. Dotted arrows show related actions, optional reviews and external inputs. Chapter numbers identify walkthroughs. The coverage table maps the other branches to Free Use, automated checks and external handoffs. [Mermaid source](journey-1-workflow.mmd).

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 26, "rankSpacing": 30}}}%%
flowchart TD
    J0(["Journey 0 selesai<br/>Project, BSO aktif, produk Published, user, kalender, truck, density, dan yard"])
    J0 --> A
    A -->|Order disubmit| B
    B -->|SO open berisi panel| C
    C -->|Bundle diproduksi| D
    D -->|Stock In tercatat| E

    subgraph A["Tahap 1 · Buat order"]
        ORDER["1.1 · Create Order · Customer Creator atau Admin"]
        FULFIL{"Fulfillment method?"}
        DELIVERY["Delivery · pilih truck dan periode<br/>Day 1.1 · Week 1.8 · Month tersedia di form"]
        LOADS{"Pembagian load?"}
        DUP["1.8 · Duplicate Order<br/>N order untuk N load"]
        BULK["1.9 · Bulk Order<br/>1 order, kuantitas × N"]
        IND["1.10 · Individual loads<br/>1 order, kuantitas gabungan"]
        COLLECT{"Izin Self Collection proyek dan produk?"}
        PANEL["Panel only · isi Collection Period for Panel"]
        ACCESSORY["Accessory only · isi Collection Period for Accessories"]
        BOTH["1.11 · Both · isi periode panel, aksesori, atau keduanya<br/>Kategori tanpa tanggal tetap terkunci"]
        CHECK{"PO, tanggal, produk, panjang dan jumlah valid?"}
        FIX["Koreksi PO wajib/duplikat, lead time, blackout,<br/>batas load, panjang, atau kategori tanpa tanggal<br/>1.8 memperagakan validasi Duplicate Order"]
        WEIGHT{"Berat delivery per load?"}
        UNDER["1.1 / 1.8–1.10 · Setujui biaya under-load di Review<br/>lalu Proceed Anyway"]
        SUBMIT["Submit · simpan order dan riwayat"]
        ORDER --> FULFIL
        FULFIL -->|Delivery| DELIVERY --> LOADS
        LOADS --> BULK --> CHECK
        LOADS --> DUP --> CHECK
        LOADS --> IND --> CHECK
        FULFIL -->|Self Collection| COLLECT
        COLLECT -->|None| FULFIL
        COLLECT --> PANEL --> CHECK
        COLLECT --> ACCESSORY --> CHECK
        COLLECT --> BOTH --> CHECK
        CHECK -->|Gagal| FIX --> ORDER
        CHECK -->|Self Collection valid| SUBMIT
        CHECK -->|Delivery valid| WEIGHT
        WEIGHT -->|Overload| FIX
        WEIGHT -->|Under-load| UNDER --> SUBMIT
        WEIGHT -->|Dalam toleransi| SUBMIT
    end

    subgraph B["Tahap 2 · Approval dan konfirmasi Sales Order"]
        SUBMITTED{"Order dikirim oleh?"}
        CUSTOMER{"1.2 · Customer Approver"}
        REVISE["1.12 · Revise dengan alasan<br/>Creator perbaiki dan simpan order yang sama"]
        SALES{"1.3 · Sales/Admin · review order terkirim"}
        CANCEL(["Cancelled · audit tersimpan"])
        PRECHECK{"Hasil cek BSO?"}
        SHORTAGE["1.13 · Saldo kurang<br/>review requested dan available"]
        MAPPING["1.14 · Mapping line kurang<br/>perbaiki data Item/BSO lalu sync"]
        UNAVAILABLE["1.15 · Cek availability gagal<br/>retry saat tersedia"]
        PENDING["BC confirmation Pending / Processing"]
        FAILED["1.16 · BC confirmation gagal<br/>order tetap terkirim"]
        RELEASED["Confirmed · SO Number tersedia"]
        REOPEN["Edit yang mengubah SO atau cancel setelah Confirmed diblokir<br/>koreksi SO di BC"]
        OPEN{"Status SO dan order line?"}
        PLAN_SO(["SO open berisi panel → tahap 3"])
        CLOSED(["1.24 · BC sync → Closed<br/>audit read-only"])
        NONPANEL(["Accessory-only · SO tetap tercatat<br/>proses fulfillment di BC"])
        SUBMITTED -->|Customer| CUSTOMER
        SUBMITTED -->|Admin| SALES
        CUSTOMER -->|Approve| SALES
        CUSTOMER -->|Revise| REVISE --> CUSTOMER
        SALES -->|Reject dengan alasan| REVISE
        SALES -->|Cancel sebelum confirmed| CANCEL
        SALES -->|Confirm| PRECHECK
        PRECHECK -->|Kuantitas kurang| SHORTAGE --> SALES
        PRECHECK -->|Line belum dipetakan| MAPPING --> SALES
        PRECHECK -->|Tidak tersedia| UNAVAILABLE --> SALES
        PRECHECK -->|Lolos| PENDING
        PENDING -->|Gagal| FAILED --> SALES
        PENDING -->|Berhasil| RELEASED --> OPEN
        RELEASED -.-> REOPEN
        OPEN -->|Closed oleh BC| CLOSED
        OPEN -->|Accessory-only| NONPANEL
        OPEN -->|Open dan berisi panel| PLAN_SO
    end

    subgraph C["Tahap 3 · Production Planning"]
        SOURCE["1.3 · Sales Order Planning Monitor"]
        BALANCE{"Saldo SO yang bisa direncanakan?"}
        FULL["Full · alokasi dapat ditinjau"]
        OPTIONS["Select Sources · tanggal + shift<br/>Regular: jatuh tempo s.d. tanggal plan · Urgent: setelahnya"]
        STOCK_PLAN["Without SO untuk stok<br/>Extra untuk cadangan"]
        DRAFT["1.17 · Save / auto-save Draft<br/>reopen tanpa reservasi"]
        RESET["Draft stale · tinjau perubahan<br/>reset kalkulasi lane bila diperlukan"]
        BUNDLE["Auto Bundle · pieces per bundle<br/>satu Product ID per lane, panjang terbesar dulu"]
        CAP{"Yard aktif, lane tersedia, kapasitas dan density cukup?"}
        REPLAN["Pilih lane atau yard lain, lengkapi Concrete Density,<br/>kurangi kuantitas, atau buat plan untuk saldo"]
        PROCESS["Process plan · alokasi SO tersimpan<br/>satu QR per bundle dan BC PO per lane"]
        SHEET["1.4 · Production List dan bundle QR<br/>1.27 · BSO Production T45, split lane, report usage"]
        PDF["Production List A3<br/>untuk supervisor dan cutter"]
        PRINT{"Cetak label QR?<br/>PDF atau NIIMBOT di Mobile"}
        PRINTED["Tandai QR Printed<br/>status terlihat di Web dan Mobile"]
        FLOOR["Cast, cut, pack · gunakan QR yang sama"]
        SOURCE --> BALANCE
        BALANCE -->|Full · saldo nol| FULL
        BALANCE -->|Partial / Not Planned| OPTIONS
        OPTIONS --> BUNDLE --> CAP
        STOCK_PLAN --> BUNDLE
        OPTIONS -.-> DRAFT -.-> OPTIONS
        DRAFT -->|Resource berubah| RESET --> BUNDLE
        CAP -->|Belum cukup| REPLAN --> OPTIONS
        CAP -->|Valid| PROCESS --> SHEET --> PRINT
        SHEET -.-> PDF
        PRINT -->|Batal atau gagal| SHEET
        PRINT -->|Konfirmasi| PRINTED --> FLOOR
        SHEET -->|QR digital tersedia| FLOOR
    end

    subgraph D["Tahap 4 · Stock In dan pemantauan"]
        SCAN{"1.5 · Scan Stock In · Mobile / Web<br/>QR eligible dan user berizin?"}
        BAD["1.20 · QR unknown / duplicate / invalid<br/>perbaiki scan tanpa perubahan stok"]
        PACKED{"Kuantitas aktual?"}
        LESS["1.18 · Short bundle + alasan<br/>actual masuk stok, selisih kembali ke SO"]
        MORE["1.19 · Extra bundle + alasan<br/>actual masuk stok, SO tetap"]
        REJECT["1.26 · Web: perubahan tanpa alasan ditolak<br/>permission / range juga divalidasi"]
        RELABEL["Fallback requirement · batalkan dan terbitkan QR baru<br/>tinjau validasi lane dan replan di tahap 5"]
        IN["Stock In sukses · receipt, movement dan saldo"]
        TRACE["1.18 → 1.23 · Trace Shortfall pada SO yang sama<br/>saldo kembali ke Planning Monitor di tahap 3"]
        HISTORY["1.25 · Scan History<br/>filter tanggal dan user"]
        OUTPUT{"BC production output untuk plan bundle?"}
        RETRY["1.21 · Retry output untuk movement yang sama"]
        POSTED(["BC production output tercatat"])
        UNDO{"Koreksi scan terakhir?"}
        REVERSE["1.22 · Undo yang eligible + alasan<br/>movement kompensasi"]
        LOCKED["Undo diblok bila output sudah diproses BC, lane terkunci, scan tidak terakhir,<br/>stok kurang, atau shortfall sudah direncanakan ulang"]
        ADJUST(["Repack / recut / broken panel → Journey 2"])
        ACCESS(["Role / akses scanner → Journey 3"])
        SCAN -->|QR tidak eligible| BAD --> SCAN
        SCAN -->|Tidak berizin| ACCESS
        SCAN -->|Eligible| PACKED
        PACKED -->|Sesuai| IN
        PACKED -->|Kurang| LESS --> IN
        PACKED -->|Lebih| MORE --> IN
        PACKED -->|Perubahan tidak valid| REJECT --> SCAN
        REJECT -.->|Koreksi qty tidak tersedia| RELABEL
        IN -.->|Short bundle| TRACE
        IN -.-> HISTORY
        IN --> OUTPUT
        OUTPUT -->|Gagal| RETRY --> OUTPUT
        OUTPUT -->|Posted| POSTED
        IN -.-> UNDO
        UNDO -->|Bisa| REVERSE --> SCAN
        UNDO -->|Terkunci| LOCKED
        IN -.-> ADJUST
    end

    subgraph E["Tahap 5 · Validasi lane sampai Stock Out"]
        AUDIT{"1.6 · Stock In per lane?"}
        WAIT["Tunggu Stock In lalu cek ulang<br/>lanjutkan scan pada tahap 4"]
        VALIDATE["Sebagian masuk · Validate lane dengan alasan<br/>QR sisa INVALID, pcs kembali ke SO"]
        REBALANCE["Planning Monitor pada tahap 3<br/>buat plan baru untuk saldo"]
        READY["Bundle IN_STOCK siap dipilih<br/>lane penuh sudah Completed"]
        BC_DO["DO dan picking list berasal dari BC"]
        PICK{"1.7 · Scan Stock Out<br/>bundle masih IN_STOCK?"}
        INVALID["Tolak QR INVALID, belum masuk, atau sudah keluar"]
        END(["Receipt Stock Out · stok berkurang"])
        DO["Catatan pengiriman simulasi<br/>pesanan, qty dikirim, dan short"]
        DAMAGE["1.28 · Customer klaim panel rusak"]
        SHORT["1.29 · Customer klaim kekurangan kirim"]
        REVIEW_CLAIM{"1.30 · Admin review klaim"}
        APPROVE_CLAIM["Approve · kuantitas disetujui tercatat"]
        REJECT_CLAIM["Reject · alasan tercatat"]
        COMPLAINT(["1.31 · Customer Complaint / Panel Replacement Report"])
        AUDIT -->|Nol atau produksi masih berjalan| WAIT --> AUDIT
        AUDIT -->|Sebagian, tutup lane| VALIDATE --> READY
        VALIDATE --> REBALANCE
        AUDIT -->|Semua| READY
        BC_DO -.-> READY
        READY --> PICK
        PICK -->|Tidak| INVALID --> PICK
        PICK -->|Ya| END
        END --> DO
        DO --> DAMAGE --> REVIEW_CLAIM
        DO --> SHORT --> REVIEW_CLAIM
        REVIEW_CLAIM -->|Approve| APPROVE_CLAIM --> COMPLAINT
        REVIEW_CLAIM -->|Reject| REJECT_CLAIM --> COMPLAINT
    end
```

## Sample references

| Data | Reference used in the guide |
|---|---|
| Project and company | H038/04 and its staging customer, used to compose the sample delivery |
| Shipping | Ship-to contact, company, address and postal code from the staged project and order |
| Truck and dates | Standard 30 t, with its saved tolerances; first eligible date from the Delivery Calendar |
| Customer PO | H038/04 as local walkthrough input. The staging order has no Customer PO. |
| Panel | `PX1500000600XXXXW60` with staging items `PC15000006000500W60` at 500 mm and `PS15000006003300W60` at 3,300 mm |
| Accessory | One `20000002` (JOE Green Panel Part - AC-CS0005-02), linked to the same staging BSO |
| Planning | A1 lane 00, 100 m, Day shift |

The guide orders two pieces at 500 mm and four at 3,300 mm. The same local order flows through customer
approval, mock BC confirmation, planning, cutting, packing, Stock In, lane validation, and Stock Out.
Stock In records the four-piece bundle. Lane validation returns the remaining two pieces to the SO and
invalidates their QR. Stock Out rejects that QR, then records the four-piece bundle.

Opening a chapter directly prepares its prerequisites through the mock APIs. Error and inventory variations
use local orders and plan bundles derived from the same staged master records. The historical plan
`PP-20261202-001` is the separate mock A1 stock plan. Its four bundles use the reference panel and scan scenario.

Chapter 1.27 uses the simulated plan `PP-20261230-010` for M2 Night on 31 December 2026. The plan uses active XS, X1, X2 and X3 items from BC Production and spans five Sales Orders, eight lanes, 76 pieces and 20 bundles. The 4,600 mm T45 line for Cheng Ji Builder is split across lanes 01 and 02. The report shows 224.1 m planned for the shift. [Production sample source](../inventory-planning/production-planning.md#bc-production-order-sample-2026-12-08).

## Acceptance coverage

| Decisions and outcomes | Guided walkthrough | Other coverage |
|---|---|---|
| Delivery and load validation | 1.1, 1.8–1.10 cover Day and Week, the three load modes, blocking validation and the under-load confirmation | Acceptance checks cover blackout overlap and one, two, maximum and over-cap loads. Month is available in Free Use |
| Self Collection | 1.11 uses different dates for panel and accessory and checks the panel date gate | Order checks cover None, Panel only, Accessory only and Both |
| Approval and Sales Order release | 1.2–1.3, 1.12–1.16 and 1.24 cover approve, revise, release, three pre-check failures, asynchronous failure and Closed audit | Free Use has Admin create, edit and pre-confirmation cancellation. Order checks cover rejection of cancellation after confirmation. Acceptance checks cover Closed SOs leaving planning and audit idempotency |
| Planning sources and allocation | 1.3, 1.17 and 1.23 cover released SO balance, draft reopen and the returned shortfall | Free Use has Urgent and stale draft recalculation. Inventory and acceptance checks cover Without SO, Extra, lane reuse across slots, capacity, density estimates and exclusion of fully planned SOs from source selection |
| Production List, bundle QR, printing and report | 1.4 reviews both bundle QR codes in the plan. 1.27 follows a split line across the worksheet, report and Bundles tab | Inventory checks compare allocation totals. A3 worksheets and QR label PDFs are available in Free Use. NIIMBOT printing requires the physical printer |
| Stock In, retry, undo and audit | 1.5 and 1.18–1.23, 1.25–1.26 cover expected, short, excess, unknown and duplicate QR, missing reason, BC output retry, undo, the SO shortfall and scan history | Acceptance checks cover quantity permission, upper limit, failure without stock mutation, a single movement after output retry, and role-scoped history. Cancelling and reissuing the label when quantity adjustment is unavailable is a requirement fallback |
| Lane completion and Stock Out | 1.6–1.7 validate a partly stocked lane, return unused pieces, reject its invalid QR and stock out an eligible bundle | Free Use shows both the pre-scan and fully stocked lane states. Acceptance checks cover Stock Out of an unstocked bundle and repeat Stock Out |
| Order Replacement | 1.28–1.31 cover damage, short delivery, approval, rejection and complaint reporting on the same order from 1.7 | The simulated delivery note reflects the actual mock Stock Out. The 3,300 mm line ships four pcs and the 500 mm line is short by two pcs. |
| Related flows | Repack, recut and breakage sit in Journey 2. Scanner role setup sits in Journey 3 | Business Central owns the Delivery Order and picking list. The walkthrough displays a simulated delivery note. |

Run `node scripts/journeys-check.mjs --chain --auto` for 1.1–1.7 → 1.28–1.31 and 1.18 → 1.23, `node scripts/journeys-check.mjs --auto <scenario-id>` for individual browser flows, and `node scripts/journey-1-acceptance-check.mjs` for their shared mock records. `scripts/orders-check.mjs`, `scripts/orders-parity-check.mjs` and `scripts/inventory-check.mjs` cover additional form and planner variants.

**Prototype scope, confirmed 2026-12-08.** BC confirmation, close sync, production output and retry use the local
mock. The walkthrough uses BC records as references for representative products and transactions. A live BC
connection and staging BC acceptance are outside the prototype acceptance criteria.

## Tasks

- [x] 1-1 (2026-12-06) Write the steps of 1.1–1.7 from the menu docs and the built screens and add `data-tour` attributes.
- [x] 1-2 (2026-12-06) Prepare an order, plan or stocked bundle when opening a chapter independently.
- [x] 1-3 (2026-12-06) Carry the mock state through Next chapter, including 1.4 → Mobile, 1.5 → Web and 1.6 → Mobile.
- [x] 1-4 (2026-12-06) Use the shared stock movement API from Mobile and restore the shared bundle references used by
  Production Plan Report and Stock Management.
- [x] 1-5 (2026-12-06) Add 1.8–1.26 and verify the variants on the same screens and mock APIs used by Free Use.
- [x] 1-6 (2026-12-06) Verify order modes, shared inventory quantities, history, BC retry and closed SO audit against the resulting records.
- [x] ~~1-7 (2026-12-06) Review the cutting and packing lists with five sourced Product IDs and keep printing out of the walkthrough.~~ Superseded 2026-12-07 by the same Sales Order carried through chapters 1.1–1.7.
- [x] 1-8 (2026-12-07) Reconnect 1.1–1.7 to the same local order created from staging master data, and use
  exact product lengths, shipping defaults, the staging truck and A1 lane.
- [x] 1-9 (2026-12-07) Restore the 1.8–1.26 variants with staging references and simulated outcomes.
- [x] 1-10 (2026-12-07) Check that the order, two QR codes, stock movements and released pieces survive
  the web and scanner handoff.
- [x] 1-11 (2026-12-08) Map transaction branches and existing or external coverage, audit 1.1–1.26, link
  the actual Stock In shortfall from 1.18 to 1.23, and add the BC Production reference review as 1.27.
- [x] 1-12 (2026-12-09) Group the `#/journeys` list by the five workflow stages (`orderToDeliveryStages` in
  `js/tour/journeys.js`, shown with the same `phase` row as Journey 0), one stage per chapter, in the stage where most
  of its walkthrough runs. Module load fails if a stage omits or repeats a chapter. Check: `journeys-check` filter
  assertions (31 chapters, five stages in workflow order) and the `#/journeys?journey=1` render at 1440×900.
- [x] 1-13 (2026-12-19) Rename 1.8 to Duplicate Order and 1.9 to Bulk Order (ORD-05). Steps, modes and chapter ids
  (`order-bulk-week`, `order-duplicate-loads`) are unchanged, so saved progress and links still work.
