# Code & Sequence Reference

Dokumen ringkas untuk melihat semua kode otomatis/manual dan cara nomor urutnya dihitung.

## Ringkasan

| Kode Untuk | Field DB | Nomor Urut Disimpan Di | Reset / Scope Nomor Urut | Format | Contoh Kode | Cara Naik Nomor | Status |
|---|---|---|---|---|---|---|---|
| Customer | `tb_customer.registrationNumber` | `tb_sequence.customer_registration` | Tidak reset, global | `CUST-{0000}` | `CUST-0001` | +1 tiap customer baru | Aktif |
| Project | `tb_project.code` | `tb_sequence.project_code` | Reset tiap tahun | `PRJ-{yyyy}-{0000}` | `PRJ-2026-0001` | +1 tiap project baru | Legacy, sekarang project code manual |
| Order | `tb_order.orderCode` | `tb_sequence.order_code:{ProjectId}` | Reset tiap bulan per project | `{ProjectCode}/{yyyy}/{mm}/{000000}` | `CODEZERO/2026/05/000001` | +1 tiap order baru di project dan bulan yang sama | Aktif |
| Accessory Product | `tb_product_master.productCode` | `tb_sequence.product_master_accessory` | Tidak reset, global | `2{0000000}` | `20000001` | +1 tiap accessory product baru | Aktif |
| QR Batch | `tb_qr_batch.batchCode` | `tb_sequence.batch_code` | Reset tiap bulan | `BATCH-{yymm}{0000}` | `BATCH-26050001` | +1 tiap QR batch baru | Aktif |
| QR Bundle | `tb_qr_bundle.bundleCode` | `tb_sequence.bundle_code:{ItemId}` | Tidak reset, per item | `{ItemCode}-{0000}` | `PS10064076003000W30-0001` | Reserve range sesuai jumlah bundle yang dibuat | Aktif |
| Repacking | `tb_repacking.code` | `tb_sequence.repacking_code` | Reset tiap bulan | `RPK-{yymm}-{0000}` | `RPK-2605-0001` | +1 tiap repacking baru | Aktif |
| Stock Movement | `tb_stock_movement.movementCode` | `tb_sequence.stock_movement_code` | Monthly, global within the database; APP_TZ | `MOV-{yymm}-{00000}` | `MOV-2610-00001` | Reserve a range per writer transaction/month; includes compensation | Active; legacy null codes use bounded backfill |
| Replacement Claim | `tb_order_replacement_claim.code` | `tb_order_replacement_claim.approvalSequence` | Reset per order | `RPLC-{OrderCode}-{n}` | `RPLC-CODEZERO/2026/05/000001-1` | Ambil approvalSequence terakhir per order, lalu +1 | Aktif, bukan `tb_sequence` |

## Catatan

- `tb_sequence.period = '0'` berarti global dan tidak reset.
- `tb_sequence.period = 'YYYY'` berarti reset tahunan.
- `tb_sequence.period = 'YYYY-MM'` berarti reset bulanan.
- `Order` memakai sequence name per project: `order_code:{ProjectId}`.
- `QR Bundle` memakai sequence name per item: `bundle_code:{ItemId}`.
- `Order` dan `QR Bundle` bisa menambah jumlah row `tb_sequence` mengikuti jumlah project/item dan periodenya.
- `Replacement Claim` tidak memakai `tb_sequence`; nomor urutnya disimpan langsung di `approvalSequence`.
- Stock Movement uses period `YYYY-MM`; five digits are minimum padding, not a maximum. Codes are permanent identities, not a guarantee of chronology after historical backfill. See [Stock Movement Undo](../stock_movement/undo.md#numbering-and-backfill) for allocation/backfill invariants.
