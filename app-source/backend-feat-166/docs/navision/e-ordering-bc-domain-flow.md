# E-Ordering x BC/Navision Domain Flow

Dokumen ini mengelompokkan poin N-SOW-005 berdasarkan domain yang sudah ada di JoeGreen E-Ordering.
Gunakan file ini sebagai overview arsitektur domain, bukan kontrak field-level.

Detail source of truth per domain:

| Domain | Source of truth |
| --- | --- |
| Customer BC sync | `docs/navision/features/customer-bc-sync.md` |
| BSO as Project | `docs/navision/features/bso-as-project.md` |
| Item/Product Master BC sync | `docs/navision/features/item-product-master-bc-sync.md` |
| SO staging | `docs/navision/features/so-staging.md` |
| Production output | `docs/navision/features/production-output.md` |
| Yard / Resource Sync | [Yard guide](../production-planning/yard-configuration.md) |

## Current Implementation Snapshot

| Area | Current status |
| --- | --- |
| Customer | Implemented. BC is source of truth; sync/import creates or updates local Customer and preserves local-owned fields. |
| Item/Product Master | Implemented. BC Item sync/import maps supported PANEL and ACCESSORY rows into Product Master/Item according to current classifier rules. |
| BSO/Project | Implemented. BC BSO header is Project source; BSO lines generate Project allowed products. |
| SO staging | MVP implemented via outbox/staging flow; Order derives BSO context from Project and mapped BSO lines. |
| Production Output | Flag-gated MVP implemented and happy-path tested. Final location/resource setup and ambiguous-write retry remain pending BC confirmation. |
| Inventory Balance | Still future/needs final endpoint confirmation unless a later feature doc supersedes this note. |

## Company Routing

- Sales company is used for Customer, Item/Item UOM, BSO/Project, and SO staging.
- Production company is used for production-domain flows such as Released Production Order / Production Output when applicable.
- See `docs/navision/ai-handoff/foundation-summary.md` for the exact current environment keys and company routing.

## Ringkasan Domain

| Domain | Isi di E-Ordering | Peran BC/Navision | Peran E-Ordering |
| --- | --- | --- | --- |
| Master Data | Customer, Product Master, Project, Project Allowed Product, UOM/mapping | Source of truth data master, expose ODATA | Pull data dari BC lalu simpan/mapping ke data lokal |
| Order | Order, Order Item, status order | Source of truth SO resmi dan BSO/kontrak | Customer-facing order app, push order intent ke BC |
| QR / Stock | Item, QR Batch, QR Bundle, Stock Movement | Source of truth inventory official dan prod order, expose ODATA | Operational QR/stock execution, kirim output qty barang selesai produksi ke BC |
| Integration | Scheduler, credential, mapping, retry, log/status | Menyediakan ODATA/API, staging table, dan processing function | Menjalankan sync, push, retry, dan audit integrasi |

## 1. Master Data

### SOW terkait

| SOW Point | Arah | Makna sederhana |
| --- | --- | --- |
| Create API in BC for Master Card for E-Ordering to come pull data | BC -> E-Ordering | E-Ordering ambil customer/product/master lain dari BC via ODATA |
| Integration setup - mandatory | Cross-domain | Setup credential, endpoint, mapping, scheduler, dan konfigurasi integrasi |

### Flow

```text
BC expose ODATA master data
-> E-Ordering pull terjadwal
-> E-Ordering mapping/simpan ke tabel lokal
-> Data lokal dipakai untuk order dan QR/stock
```

### Catatan

- BC menjadi sumber data resmi untuk master.
- E-Ordering menyimpan copy lokal agar aplikasi tetap cepat dan bisa melakukan validasi.
- Customer sync/import sudah implemented dengan BC Customer No sebagai key.
- Item/Product Master sync/import sudah implemented:
  - PANEL masuk Product Master dan Item.
  - ACCESSORY dengan pattern `2` + 7 digit masuk Product Master saja.
  - Non-scope BC Item tidak masuk reference/core dan hanya dihitung sebagai summary.
  - ACCESSORY `displaySpecification` mengikuti BC Item `description2`.
  - Special panel prefixes seperti `PW`, `PL`, `PT`, dan `YW` sudah supported; `PG`, `YG`, dan `*G` masih deferred.
- BSO header/line menjadi sumber Project dan Project Allowed Product.
- Resource reference uses standalone BC_RESOURCE_PULL_SYNC for Yard and existing Generate QR/Production Entry consumers. Full PO Pull is retired; targeted Create PO readback and shared helpers remain. Location remains environment-configured for this MVP.

## 2. Order

### SOW terkait

| SOW Point | Arah | Makna sederhana |
| --- | --- | --- |
| Provide API for E-Ordering to pull Blanket Sales Order | BC -> E-Ordering | E-Ordering ambil BSO header/line sebagai kontrak/kuota order via ODATA |
| API for E-Ordering to push SO to BC staging table | E-Ordering -> BC | E-Ordering kirim create/update/cancel order ke inbox/staging BC |
| BC to create SO and update related BSO | Internal BC + status balik | BC buat SO resmi dan mengurangi/update BSO terkait |

### Flow

```text
BC expose ODATA BSO header/line
-> E-Ordering pull BSO
-> Admin memilih 1 BSO saat create/update Project
-> E-Ordering generate Project Allowed Product dari BSO lines
-> Customer membuat/update/cancel order di E-Ordering berdasarkan Project
-> E-Ordering push SO ke BC staging table
-> BC function memproses staging
-> BC create SO resmi
-> BC update/consume BSO
-> E-Ordering pull/simpan status staging, error, dan nomor SO BC jika tersedia
```

### Catatan

- BSO mirip kontrak/kuota payung, bukan order aktual.
- SO adalah order aktual customer.
- Keputusan MVP saat ini: BSO dipasang di Project, bukan dipilih di Order.
- Project/BSO lifecycle detail mengikuti `features/bso-as-project.md`.
- BSO line menjadi sumber generated Project Allowed Product.
- Setelah Project punya Order, BSO Project tidak boleh diganti dari E-Ordering.
- Order/SO staging berikutnya harus derive BSO header dari Project dan BSO line dari mapping `tb_project_bso_line_product`.
- Staging table adalah area sementara di BC sebelum jadi SO resmi.
- Customer-facing UI tidak expose detail teknis BSO/BC, raw payload, atau retry teknis.
- SO staging status/error/log dikelola melalui outbox dan integration log flow.
- Contoh mapping ke app: `tb_order`, `tb_order_item`, status/log integrasi order.

## 3. QR / Stock

### SOW terkait

| SOW Point | Arah | Makna sederhana |
| --- | --- | --- |
| Provide API for Release Prod. Order | BC -> E-Ordering | E-Ordering ambil Released Production Order header/line via ODATA |
| Provide API for E-Ordering to pull inventory balance | BC -> E-Ordering | E-Ordering ambil saldo stok official dari BC |
| Create API to receive output quantity from E-Ordering | E-Ordering -> BC | E-Ordering kirim qty barang selesai produksi/stock-in ke BC staging output |
| Auto post Prod Order when received output update from E-Ordering | Internal BC | BC post output ke prod order, masuk Item Ledger Entries, dan stok BC bertambah |

### Flow

```text
E-Ordering sync BC Resources through standalone BC_RESOURCE_PULL_SYNC
-> Produksi/warehouse generate QR Batch/Bundle and select Actual Resource
-> E-Ordering optionally creates a BC Production Order through outbox/worker
-> E-Ordering stock-in secara operasional
-> E-Ordering push Output Quantity barang selesai produksi ke BC staging output
-> BC function auto post output ke Prod Order
-> Posting tercatat di Item Ledger Entries
-> Inventory BC bertambah
-> E-Ordering pull Inventory Balance untuk sinkronisasi/monitoring
```

### Catatan

- Prod Order bukan domain terpisah atau halaman tersendiri di app saat ini.
- Di E-Ordering, Prod Order paling dekat ke flow QR Batch, QR Bundle, dan Stock Movement IN.
- Create Production Order and Production Entry writes are optional, flag-gated, and processed through outbox/worker rather than directly from request handlers.
- Actual Resource is selected during Generate QR, stored on QR Batch, and reused during Stock In.
- Output Quantity adalah laporan qty barang yang sudah selesai diproduksi.
- Scope BC yang tertulis di SOW adalah stock-in/production output, bukan stock-out/delivery.
- Dari dokumen vendor, output quantity masuk staging `Released Production Order Output` yang terhubung ke Output Journal.
- Hasil auto-posting output akan tercatat di `Item Ledger Entries`, yaitu riwayat stok resmi di BC.
- Inventory Balance ada di SOW awal, tetapi masih future/need final endpoint confirmation jika belum ada feature doc yang mengubah statusnya.
- Stock-out tetap ada di E-Ordering untuk operasional QR/warehouse, tetapi integrasi stock-out ke BC perlu klarifikasi jika dibutuhkan.
- Contoh mapping ke app: `tb_item`, `tb_qr_batch`, `tb_qr_bundle`, `tb_stock_movement`, `tb_repacking`.

## 4. Integration

### SOW terkait

| SOW Point | Arah | Makna sederhana |
| --- | --- | --- |
| Integration setup - mandatory | Cross-domain | Semua konfigurasi teknis agar integrasi stabil |

### Flow

```text
Setup endpoint/credential BC
-> Setup scheduler pull ODATA
-> Setup mapping BC code/id ke E-Ordering id
-> Setup push transaction ke BC staging
-> Setup pull/check status staging
-> Simpan integration status/log
-> Retry jika gagal
```

### Catatan

- Ini bukan domain bisnis, tapi fondasi semua integrasi.
- Minimal perlu status, retry, idempotency, dan audit log.
- Transaksi real-time seperti SO dan Output Quantity harus aman untuk retry agar tidak double-posting.
- Pull dari BC memakai ODATA; push dari E-Ordering masuk ke staging table BC.
- Processing resmi dilakukan oleh function di BC, bukan langsung oleh E-Ordering.

## Simple End-to-End Flow

```text
1. Master Data
   BC ODATA -> E-Ordering
   Customer/product/project mapping masuk ke app.

2. Order
   BC ODATA -> E-Ordering: BSO/kontrak
   E-Ordering -> BC staging: SO create/update/cancel
   BC function: create SO resmi dan update BSO.
   E-Ordering: pull/simpan staging status, error, dan nomor SO BC jika tersedia.

3. QR / Stock
   BC ODATA -> E-Ordering: Released Prod Order
   E-Ordering: generate QR/stock-in
   E-Ordering -> BC staging: Output Quantity barang selesai produksi
   BC function: post output ke Prod Order, masuk Item Ledger Entries, dan update inventory.
   Catatan: inventory balance masih future/need final endpoint confirmation.

4. Integration
   Scheduler, mapping, retry, idempotency, dan log menjaga semua flow di atas.
```
