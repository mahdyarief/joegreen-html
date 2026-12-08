# Journey 2 · Stock correction

Part of [Guided journeys](README.md). Chapter data goes in `js/tour/journeys.js` ([engine.md](engine.md#data-shape)).

| # | Chapter | Persona · signed in as | App | Ends when | Source |
|---|---|---|---|---|---|
| 2.1 | Recut bundles on Mobile | Repacking Team · Repacking Team | Mobile | Adjustment created for `PP-20261218-008-B1` (3000 mm → 2 × 1500 mm, 0 mm waste) | J6, INV-04 |
| 2.2 | Recut and crush bundles on Web | Repacking Team · Admin | Web | Adjustment created for `PP-20261218-008-B3` (3000 mm → 1 × 6 pcs × 2000 mm + 6000 mm crushing warning confirmed) | J6, INV-04 |
| 2.3 | Record a broken product | Logistics · Admin | Web | Broken product report saved for `PP-20261218-008-B2` (3 pcs, `CRACK_BROKEN_PANEL`) | INV-04 |
| 2.4 | Repack a short Sales Order bundle | Repacking Team · Repacking Team | Mobile | Original QR rejected and replacement QR stocked in with 5 pcs | SYNC-04, INV-04 |
| 2.5 | Trace a repack in stock and Sales Order planning | Planner · Admin | Web | Same adjustment shows −6 and +5 pcs, with 1 pc returned to the original SO | SYNC-04, INV-04 |

- Source: §3 step 6, J6, INV-04.
- Implemented in `js/tour/stock-correction.js` using existing staging `IN_STOCK` bundles (`PP-20261218-008-B1`, `PP-20261218-008-B3`, and `PP-20261218-008-B2`).

## End-to-end workflow (connecting from Journey 1)

Source Mermaid terpisah: [`journey-2-workflow.mmd`](journey-2-workflow.mmd).

- **Titik koneksi dari Journey 1:**
  - **Journey `1.5` Stock In** (`IN_STOCK` bundle) → menjadi input untuk **`2.1` Mobile Adjustment**, **`2.2` Web Adjustment**, **`2.3` Broken Product**, dan **`2.4` Repack a short Sales Order bundle**.
  - **Journey `1.4` Print QR** (`QR_GENERATED` bundle) → juga diterima khusus di **`2.2` Web Adjustment**.
- **Output kembali ke stok / Journey 1:**
  - Bundle hasil recut (`2.1` / `2.2`) masuk stok dan siap dipakai untuk **Journey `1.7` Stock Out** atau order berikutnya.
  - Chapter 2.4 menolak QR lama dan menerima QR pengganti berisi 5 pcs. Pilih **Next chapter** untuk membuka 2.5 dengan adjustment yang sama.
  - Chapter 2.5 mengikuti referensi Repacking dari riwayat stok ke SO Planning Monitor. Kolom **Returned to SO** menampilkan 1 pc.
  - Off-cut crushing (`2.1` / `2.2`) dan barang rusak (`2.3`) tercatat di riwayat Adjustment & Broken Product Report.

```mermaid
flowchart TD
    %% Pointing Input: Connection from Journey 1 (Order to Delivery)
    subgraph J1["Input dari Journey 1: Order to Delivery"]
        J1_QR(["Journey 1.4: Print QR\n(Bundle Status: QR_GENERATED)"])
        J1_IN(["Journey 1.5: Stock In\n(Bundle Status: IN_STOCK)"])
    end

    J1_QR -->|"Hanya Web Adjustment"| W_SCAN
    J1_IN --> START{"Kebutuhan Koreksi Stok\n(Journey 2: Stock Correction)"}

    %% Branch A: Adjustment (Recutting / Crushing)
    START -->|"Recut / Crush di Lapangan\n(Repacking Team · Mobile)"| M_OPEN["2.1 Mobile Adjustment\n(Tab Adjustment -> + Add Adjustment)"]
    START -->|"Recut / Crush di Back Office\n(Admin · Web)"| W_OPEN["2.2 Web Adjustment\n(/inventories/adjustment -> + Add Adjustment)"]
    START -->|"Barang Rusak / Pecah\n(Logistics / Admin · Web)"| B_OPEN["2.3 Broken Product\n(/inventories/broken-product -> + Add Broken Product)"]

    START -->|"Repack dengan jumlah lebih sedikit"| P_OPEN["2.4 Repack bundle Sales Order"]

    %% 2.1 Mobile Recut Flow
    subgraph S21["2.1 Recut Bundles on Mobile (Repacking Team)"]
        M_OPEN --> M_SCAN["Scan / Input Bundle IN_STOCK\n(e.g. PP-20261218-008-B1: 6 pcs x 3000 mm)"]
        M_SCAN --> M_CFG{"Tambah New Bundle\natau Crushing Only?"}
        M_CFG -->|"Add New Bundle"| M_DIM["Isi Length (mm), # Bundles, Pcs/Bundle\n(e.g. 1500 mm x 2 x 6 pcs = 0 mm off-cut)"]
        M_CFG -->|"Kosongkan"| M_CRUSH["Crushing Only\n(Source bundle dimusnahkan)"]
        M_DIM --> M_CHK{"Total length <= source\n& lolos fit check?"}
        M_CHK -->|Tidak| M_DIM
        M_CHK -->|Ya| M_CONF["Save -> Confirm Adjustment (Submit)"]
        M_CRUSH --> M_CONF
        M_CONF --> M_DONE["Adjustment Created\n(Source bundle dikonsumsi, New bundle terbentuk)"]
    end

    %% 2.2 Web Recut / Crush Flow
    subgraph S22["2.2 Recut & Crush Bundles on Web (Admin)"]
        W_OPEN --> W_SCAN["Scan / Input Bundle IN_STOCK / QR_GENERATED\n(e.g. PP-20261218-008-B3: 6 pcs x 3000 mm)"]
        W_SCAN --> W_CFG["CONFIRM -> + Add New Bundle\n(e.g. 2000 mm x 1 x 6 pcs = 12,000 / 18,000 mm)"]
        W_CFG --> W_OFF{"Ada sisa off-cut\n(offcutLengthMm > 0)?"}
        W_OFF -->|"Ya (e.g. 6,000 mm)"| W_WARN["Warning Modal:\nRemaining material recorded as Crushing"]
        W_WARN -->|"REVIEW AGAIN"| W_CFG
        W_WARN -->|"PROCEED"| W_DONE["Adjustment Created\n(New bundle + Crushing tercatat)"]
        W_OFF -->|"Tidak (0 mm)"| W_DONE
    end

    %% 2.3 Broken Product Flow
    subgraph S23["2.3 Record a Broken Product (Logistics / Admin)"]
        B_OPEN --> B_SCAN["Scan / Input Bundle IN_STOCK\n(e.g. PP-20261218-008-B2: 6 pcs)"]
        B_SCAN --> B_FORM["CONFIRM -> Isi Broken Quantity (contoh 3 pcs),\nReason (Panel / Accessory), Remarks & Attachment"]
        B_FORM --> B_DONE["CONFIRM -> Broken Product Report Saved\n(Status: Reported / Approved / Replacement Issued / Closed)"]
    end

    subgraph S24["2.4 Repack a short Sales Order bundle"]
        P_OPEN --> P_COUNT["Scan QR lama 6 pcs dan isi hasil repack 5 pcs"]
        P_COUNT --> P_REASON{"Alasan diisi?"}
        P_REASON -->|Tidak| P_COUNT
        P_REASON -->|Ya| P_DONE["QR lama INVALID dan QR pengganti diterbitkan"]
        P_DONE --> P_OLD["Coba scan QR lama · ditolak"]
        P_OLD --> P_SCAN["Stock In QR pengganti · 5 pcs"]
    end

    subgraph S25["2.5 Trace a repack in stock and Sales Order planning"]
        P_AUDIT["Buka adjustment yang sama di Web"]
        P_AUDIT --> P_HISTORY["Stock Management · Repacking −6 pcs dan +5 pcs"]
        P_HISTORY --> P_PLAN["Planning Monitor · 1 pc kembali ke SO asal"]
    end
    P_SCAN --> P_AUDIT

    %% Output / Handoff back to Stock & Journey 1
    subgraph OUT["Output ke Inventory & Journey 1"]
        OUT_STOCK(["New Recut Bundles tersedia di Stok\n(Siap untuk Journey 1.7: Stock Out / Order berikutnya)"])
        OUT_LOG(["Riwayat Adjustment & Broken Product\n(Tercatat untuk audit stok & laporan)"])
    end

    M_DONE --> OUT_STOCK
    W_DONE --> OUT_STOCK
    M_DONE --> OUT_LOG
    W_DONE --> OUT_LOG
    B_DONE --> OUT_LOG

    P_SCAN --> OUT_STOCK
    P_DONE --> OUT_LOG
```

## Tasks

- [x] **2-1** (2026-12-08) Write the steps of 2.1–2.3 (`js/tour/stock-correction.js`); add `data-tour` attributes and events on `mobile/screens/adjustments.js`, `mobile/screens/adjustment-create.js`, `js/pages/inventories/adjustment-list.js`, `js/pages/inventories/adjustment-add-modal.js`, `js/pages/inventories/scan-input.js`, and `js/pages/inventories/broken-product-list.js`.
- [x] **2-2** (2026-12-08) Verified staging seed (`js/mock/stock.js`) already includes 16 `IN_STOCK` bundles; wired `PP-20261218-008-B1` (2.1 Mobile), `PP-20261218-008-B3` (2.2 Web with crushing confirmation), and `PP-20261218-008-B2` (2.3 Broken Product).

- [x] **2-3** (2026-12-08, mock) Verify the reason, old and replacement QR, and one piece returned to the SO in Journey 2.4.

- [x] **2-4** (2026-12-08, mock) Verify Mobile Stock In and the Web audit via `node scripts/journeys-check.mjs --repack-chain`.
