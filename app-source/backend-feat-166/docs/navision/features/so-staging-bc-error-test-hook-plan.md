# SO Staging BC Error Test Hook Plan

Historical plan, superseded for current PO/UAT behavior by
[SO Staging](so-staging.md). Current hooks match saved final `customerPoNumber`
with an optional valid suffix, using shortened partial trigger
`BC_TEST_PARTIAL_DUP`, and an explicit non-production opt-in. Do not apply old
PO/root metadata removal instructions to current outboxes.

Tujuan: menyediakan cara test error asli dari Business Central lewat FE tanpa edit env, tanpa mengubah business logic SO staging utama, dan mudah dihapus setelah UAT selesai

## Scope

- Trigger test memakai `customerPoNumber` dari order
- Error yang dihasilkan harus berasal dari response BC saat POST staging entry
- Tidak mengirim `customerPoNumber` sebagai Customer PO ke BC
- Tidak mengubah allocation, qty validation, retry flow, queue behavior, atau kontrak FE normal
- Hook bersifat temporary untuk UAT/manual testing
- Temporary hook logic diisolasi di satu module worker agar gampang dilepas setelah test selesai

## Removal Strategy

- Backend metadata `customerPoNumber` bisa dihapus dari root payload jika sudah tidak dibutuhkan
- Worker hook ditempatkan di file khusus, sehingga cleanup cukup hapus file, import, dan satu callsite
- Tidak ada env baru dan tidak ada hardcode trigger yang tersebar di handler utama
- Comment di kode harus jelas: temporary UAT-only hook
- Search marker cleanup: `BC SO STAGING UAT TEST HOOK`

## Manual Recovery Notes

- Order yang gagal karena trigger hook tidak otomatis bisa dibuat sukses dari FE normal
- Selama `customerPoNumber` masih berisi trigger test, confirm ulang akan gagal lagi dengan error BC duplicate Entry No
- Setelah outbox `SO_STAGING` pernah dibuat, edit `customerPoNumber`, item, qty, dan fulfillment method diblok oleh BC staging edit guard
- Recovery test order bersifat manual UAT/admin-only, bukan flow user normal
- Opsi recovery:
  - update `tb_order.customerPoNumber` agar tidak lagi berisi trigger test
  - update root `customerPoNumber` di `tb_bc_integration_outbox.requestPayload` jika payload lama masih membawa trigger
  - reset outbox/log sesuai kebutuhan test sebelum enqueue ulang
  - jika ada partial staging row di BC, lakukan review/cleanup manual di BC sebelum mencoba membuat SO sukses
- Jangan lakukan recovery manual di production tanpa prosedur resmi dan approval

## Trigger Yang Didukung

- `BC_TEST_ENTRYNO_EXISTS`
  - Semua staging row tetap valid secara lokal
  - Worker override `entryNo` pada BC POST payload menjadi existing BC entry no
  - Expected: BC reject insert staging dengan error duplicate `Entry No`

- `BC_TEST_PARTIAL_ENTRYNO_EXISTS`
  - Row pertama dikirim normal
  - Row kedua dan seterusnya override `entryNo` pada BC POST payload menjadi existing BC entry no
  - Expected: minimal satu row bisa `SUCCESS`, row berikutnya `FAILED` dari BC
  - Butuh minimal dua final staging row agar partial success terlihat
  - Catatan: scenario ini bisa meninggalkan partial staging row di BC UAT

## Batch 1 - Backend Payload Metadata

- [x] Tambahkan `customerPoNumber` sebagai root metadata di SO staging outbox payload
- [x] Ambil field dari `tb_order.customerPoNumber`
- [x] Pastikan field ini tidak masuk ke entry payload
- [x] Pastikan field ini tidak dikirim ke BC
- [x] Pastikan payload tetap allocation-based

Hasil Batch 1:

- Backend hanya menambahkan metadata pasif `customerPoNumber` di root outbox payload
- Entry payload tetap allocation-based dan tidak berubah
- Worker belum memakai metadata ini sampai Batch 2/3 dikerjakan

Expected payload root:

```json
{
  "orderId": 123,
  "orderCode": "JG-EO-2026-000123",
  "customerPoNumber": "BC_TEST_ENTRYNO_EXISTS",
  "entries": [],
  "processAfterPost": true
}
```

## Batch 2 - Worker Payload Contract

- [x] Tambahkan optional `customerPoNumber` di `SoStagingOutboxPayload`
- [x] Parse `customerPoNumber` secara defensif
- [x] Jangan ubah `assertUniqueEntries`
- [x] Jangan ubah local `entryNo` yang dipakai log matching
- [x] Jangan ubah outbox/log payload di DB

Hasil Batch 2:

- Worker mengenali root metadata `customerPoNumber` dari outbox payload
- Payload lama tetap kompatibel karena field optional
- Belum ada override payload BC atau behavior test hook aktif

## Batch 3 - Worker BC POST Test Hook

- [x] Tambahkan constant trigger value di worker
- [x] Tambahkan helper kecil untuk build BC payload dengan optional test override
- [x] Untuk `BC_TEST_ENTRYNO_EXISTS`, override `entryNo` di payload yang dikirim ke BC saja
- [x] Untuk `BC_TEST_PARTIAL_ENTRYNO_EXISTS`, override mulai row kedua saja
- [x] Local log tetap mencari dan update memakai original `entry.entryNo`
- [x] Tambahkan comment jelas bahwa hook temporary untuk UAT/manual testing

Hasil Batch 3:

- Temporary hook diisolasi di `soStagingUatTestHook.ts`
- Handler utama hanya punya satu callsite sebelum POST ke BC
- Hapus hook nanti cukup hapus file, import, dan callsite
- Original local `entryNo` di outbox/log tidak berubah

Default existing BC entry no:

```txt
900000001
```

## Batch 4 - Documentation

- [x] Update doc test/handoff bahwa hook ini hanya temporary UAT
- [x] Jelaskan trigger `customerPoNumber`
- [x] Jelaskan expected error dan risiko dirty row untuk partial test
- [x] Jelaskan cara menghapus hook setelah testing selesai

Hasil Batch 4:

- `so-staging.md` menambahkan section temporary UAT error test hook
- `../ai-handoff/so-staging-table-flow-note.md` menambahkan catatan ringkas dalam bahasa Indonesia
- Plan ini tetap menjadi checklist eksekusi detail untuk hook sementara

## Batch 5 - Verification

- [x] User run backend build/typecheck jika diperlukan
- [x] User run worker build/typecheck jika diperlukan
- [x] Test 1 happy flow normal tanpa trigger
- [x] Test 2 qty shortage confirm-time
- [x] Test 3 reuse order Test 2 dengan `customerPoNumber = BC_TEST_ENTRYNO_EXISTS`
- [x] Verify Log Center menampilkan error BC duplicate Entry No
- [x] Test 4 partial error dengan `customerPoNumber = BC_TEST_PARTIAL_ENTRYNO_EXISTS` hanya jika siap menerima partial staging row di BC UAT
- [x] Verify DB outbox/log tetap memakai original local `entryNo`
- [x] Pastikan happy flow tanpa trigger tetap aman

Recommended FE test data:

- Project / BSO: `BSO-JGMPL25-00010`
- Project name: `BUKIT BATOK CENTRAL CC`
- Customer BC: `C-00425 - Ramo Industries Pte Ltd`
- Test sebagai admin/internal dan pilih project manual

Product untuk test:

| Use | Product Master / Product Code | Product Name | Item | Length | Qty |
|---|---|---|---|---:|---:|
| Panel 1 | `PX1006407600XXXXW30` | Joe Green Wall Panel - Custom Hollow (W) | `PC10064076002650W30` | `2650 mm` | `1 pc` |
| Panel 2 | `PX1006407600XXXXW30` | Joe Green Wall Panel - Custom Hollow (W) | `PC10064076003400W30` | `3400 mm` | `1 pc` |
| Accessory optional | `20000001` | Other Cement with J.O.E Green Panel OEM @ 40kg/bag | - | - | `1 BAG` |

Test case detail:

1. Happy flow normal
   - Buat order baru dengan Panel 1 qty `1 pc`
   - `customerPoNumber` kosong atau normal
   - Expected: confirm sukses, outbox `SUCCESS`, order `order_confirmed`, `bcSalesOrderNo` muncul

2. Qty shortage confirm-time
   - Buat order baru dengan Panel 1 qty `161 pc` atau lebih
   - Expected: confirm gagal `ORDER_BSO_QUANTITY_INSUFFICIENT`
   - Expected: outbox belum dibuat, worker tidak jalan, BC staging row tidak dibuat
   - Order ini masih aman diedit karena belum pernah enqueue SO staging

3. Reuse Test 2 untuk safe duplicate Entry No error
   - Edit order Test 2 menjadi Panel 1 qty `1 pc`
   - Isi `customerPoNumber = BC_TEST_ENTRYNO_EXISTS`
   - Confirm ulang
   - Expected: worker POST ke BC, BC reject duplicate `Entry No`
   - Expected: outbox `FAILED`, order tetap `order_sent`, tidak ada partial success
   - Jika confirm ulang lagi tanpa edit, expected run baru dibuat dan outbox attempt bertambah
   - Catatan Log Center: item-level SO staging rows bisa tampil gabungan dari attempt lama dan attempt baru karena detail saat ini dibaca per outbox, bukan per run

4. Partial duplicate Entry No error
   - Buat order baru
   - Tambahkan Panel 1 qty `1 pc`
   - Tambahkan Panel 2 qty `1 pc`
   - Isi `customerPoNumber = BC_TEST_PARTIAL_ENTRYNO_EXISTS`
   - Confirm
   - Expected: row pertama bisa `SUCCESS`, row kedua `FAILED` dari BC duplicate `Entry No`
   - Expected: checkout tidak dipanggil karena tidak semua row sukses
   - Expected: outbox `FAILED`, order tetap `order_sent`
   - Catatan: order ini disposable karena bisa meninggalkan partial staging row di BC UAT

Data yang perlu dikirim ke verifier setelah FE test:

- `orderId`
- `orderCode`
- trigger `customerPoNumber` yang dipakai
- screenshot/message error FE jika ada

## Acceptance Criteria

- Tanpa edit env
- Bisa ditrigger dari FE lewat Customer PO
- Error berasal dari BC response
- Tidak mengubah behavior order normal
- Tidak mengubah allocation dan qty validation
- Tidak mengirim Customer PO ke BC
- Mudah dihapus setelah testing selesai
