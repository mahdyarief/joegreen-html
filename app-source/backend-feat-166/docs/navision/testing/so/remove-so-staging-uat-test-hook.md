# Remove SO Staging UAT Test Hook

Legacy cleanup guide: do not execute the PO/payload cleanup below against current
outboxes or local order POs without a separate approved cleanup policy. PO
metadata remains local; `customerPoNo` is not sent to BC. UAT hooks are disabled by config,
not removed for this feature. Use [SO Staging](../../features/so-staging.md) for
current behavior and obtain a separately approved cleanup policy before data edits.

Panduan singkat untuk menghapus temporary UAT hook test error BC duplicate Entry No setelah manual testing selesai

## Tujuan Hook

- Hook dipakai sementara untuk membuat real BC error dari FE tanpa edit env
- Trigger lewat `customerPoNumber`
- Error BC dipancing dengan override `entryNo` hanya pada payload POST ke BC
- Hook bukan behavior production permanen

## Marker Cleanup

Cari marker ini di worker:

```txt
BC SO STAGING UAT TEST HOOK
```

Command:

```bash
rg "BC SO STAGING UAT TEST HOOK" D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\soStagingPush
```

## Cleanup Level

Ada dua level cleanup:

- Minimal runtime cleanup: mematikan hook test supaya trigger Customer PO tidak lagi memengaruhi payload BC
- Full cleanup: menghapus semua tambahan pendukung hook, termasuk metadata payload, parser worker, dan docs temporary hook

Untuk production release, gunakan full cleanup jika hook sudah tidak dibutuhkan sama sekali

## Marked Runtime Hook

Repo:

```txt
D:\Work\Nusantech\JoeGreen\QR\integration
```

File temporary yang dihapus:

```txt
src\handlers\bc\soStagingPush\soStagingUatTestHook.ts
```

File yang diubah:

```txt
src\handlers\bc\soStagingPush\handler.ts
```

Yang perlu dihapus dari `handler.ts`:

- Import `applySoStagingUatTestHook`
- Block marker `BC SO STAGING UAT TEST HOOK`

Setelah hook dihapus, POST BC harus kembali langsung memakai payload normal:

```ts
bcApiService.post(SO_STAGING_ENTRY_ENDPOINT, buildBcStagingEntryPayload(entry))
```

## Unmarked Supporting Changes

Beberapa tambahan pendukung tidak memakai marker comment, jadi jangan hanya mengandalkan marker jika ingin clean total

### Backend Payload Metadata

Repo backend:

```txt
D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping
```

Jika metadata `customerPoNumber` tidak dibutuhkan lagi di outbox payload, hapus dari:

```txt
src\usecases\order\helpers\OrderBcSoStagingOutboxHelper.ts
```

Yang dihapus:

- `customerPoNumber` dari `OrderBcSoStagingOrderRow`
- `customerPoNumber` dari `SoStagingOutboxPayload`
- SELECT `customerPoNumber` di `loadOrderForSoStaging`
- root payload `customerPoNumber` di `buildSoStagingPayload`

### Worker Payload Contract

Repo worker:

```txt
D:\Work\Nusantech\JoeGreen\QR\integration
```

Jika metadata root juga mau dibersihkan dari worker contract, hapus dari:

```txt
src\handlers\bc\soStagingPush\types.ts
src\handlers\bc\soStagingPush\handler.ts
```

Yang dihapus:

- `customerPoNumber?: string` dari `SoStagingOutboxPayload`
- parser optional `customerPoNumber`
- return root `customerPoNumber` dari `parseSoStagingPayload`

## Data Cleanup UAT

Jika ada order UAT yang masih punya trigger test, bersihkan manual sebelum confirm normal:

```sql
SET @orderId = 6;

UPDATE tb_order
SET customerPoNumber = NULL,
    updatedAt = NOW()
WHERE id = @orderId
  AND customerPoNumber IN (
      'BC_TEST_ENTRYNO_EXISTS',
      'BC_TEST_PARTIAL_ENTRYNO_EXISTS'
  );

UPDATE tb_bc_integration_outbox
SET requestPayload = JSON_REMOVE(requestPayload, '$.customerPoNumber'),
    updatedAt = NOW()
WHERE flowType = 'SO_STAGING'
  AND sourceType = 'ORDER'
  AND CAST(sourceId AS UNSIGNED) = @orderId;
```

Catatan:

- Jangan hapus success entry log partial jika row tersebut sudah masuk BC
- Worker memakai `SUCCESS + bcStagingId` untuk skip row lama dan mencegah duplicate insert ke BC
- Jika BC punya dirty row `created=false`, review/cleanup BC dulu sebelum mencoba happy flow

## Docs Yang Perlu Dirapikan

Hapus atau tandai selesai bagian temporary hook di:

```txt
docs\navision\features\so-staging.md
docs\navision\ai-handoff\so-staging-table-flow-note.md
docs\navision\features\so-staging-bc-error-test-hook-plan.md
```

## Verification

Setelah cleanup:

- Pastikan `rg "BC SO STAGING UAT TEST HOOK"` tidak menemukan hasil
- Pastikan `BC_TEST_ENTRYNO_EXISTS` dan `BC_TEST_PARTIAL_ENTRYNO_EXISTS` tidak tersisa di code runtime
- Pastikan metadata `customerPoNumber` sudah dibersihkan dari backend/worker jika melakukan full cleanup
- Run worker build/typecheck
- Run backend build/typecheck jika metadata backend ikut dibersihkan
- Test happy flow SO staging normal tanpa trigger
