# SO Staging Qty Recovery Reset

Panduan ini untuk UAT/manual recovery ketika SO staging gagal karena qty/availability race condition, lalu order perlu diedit qty-nya dan di-confirm ulang dari E-Ordering

## Kapan Dipakai

- BC checkout gagal karena qty tidak cukup
- Qty order perlu dikecilkan di E-Ordering
- Order perlu confirm ulang sebagai attempt baru
- Payload lama tidak boleh dipakai ulang

## Syarat Sebelum Reset DB

- SO side-effect di BC sudah dihapus/cancel jika sempat terbentuk
- Dirty staging row di BC untuk order/external document terkait sudah dibersihkan oleh BC/Navision
- Worker tidak sedang memproses order yang sama

## Kenapa Fresh Reset

- Qty berubah berarti allocation perlu dihitung ulang
- Availability perlu dicek ulang ke BC
- Entry No perlu generate baru
- Outbox/log lama tidak boleh dipakai ulang
- Edit qty bisa keblock kalau SO staging outbox history masih ada

## Query Fresh Reset

Ganti `@orderId` sesuai order yang ingin direcovery

```sql
SET @orderId := 123;

START TRANSACTION;

-- 1. Lock dan cek order
SELECT id, orderCode, status
FROM tb_order
WHERE id = @orderId
FOR UPDATE;

-- 2. Cek outbox SO staging order ini
SELECT id, status, bcDocumentNo, idempotencyKey, requestPayload
FROM tb_bc_integration_outbox
WHERE flowType = 'SO_STAGING'
  AND sourceType = 'ORDER'
  AND CAST(sourceId AS UNSIGNED) = @orderId
ORDER BY id DESC
FOR UPDATE;

-- 3. Terminal-kan run aktif supaya tidak ada proses yang dianggap masih jalan
UPDATE tb_bc_integration_runs
SET status = 'FAILED',
    errorCode = 'UAT_MANUAL_FRESH_RESET',
    errorMessage = 'Fresh reset for UAT SO staging qty recovery',
    finishedAt = COALESCE(finishedAt, NOW()),
    updatedAt = NOW()
WHERE domain = 'SO_STAGING'
  AND sourceType = 'ORDER'
  AND sourceId = CAST(@orderId AS CHAR)
  AND status IN ('PENDING', 'PROCESSING', 'RETRY_SCHEDULED');

-- 4. Hapus item-level SO staging logs lokal
DELETE logs
FROM tb_bc_so_staging_entry_logs logs
JOIN tb_bc_integration_outbox outbox
  ON outbox.id = logs.BcIntegrationOutboxId
WHERE outbox.flowType = 'SO_STAGING'
  AND outbox.sourceType = 'ORDER'
  AND CAST(outbox.sourceId AS UNSIGNED) = @orderId;

-- 5. Hapus outbox SO staging lokal
DELETE FROM tb_bc_integration_outbox
WHERE flowType = 'SO_STAGING'
  AND sourceType = 'ORDER'
  AND CAST(sourceId AS UNSIGNED) = @orderId;

-- 6. Balikkan order agar bisa edit qty dan confirm ulang
UPDATE tb_order
SET status = 'order_sent',
    updatedAt = NOW()
WHERE id = @orderId;

COMMIT;
```

## Setelah Reset

1. Edit qty di E-Ordering
2. Confirm ulang dari E-Ordering
3. Backend cek availability ulang ke BC
4. Backend allocation ulang dan generate Entry No baru
5. Worker POST staging ulang dan checkout ulang ke BC

## Catatan Penting

- Jangan pakai reset ini untuk production tanpa cleanup resmi dari BC/Navision
- Jangan retry payload lama kalau qty order berubah
- Jangan checkout ulang jika dirty staging BC belum dibersihkan
- Jika BC sempat create SO tapi function return error, treat sebagai side-effect dan minta BC cleanup dulu
