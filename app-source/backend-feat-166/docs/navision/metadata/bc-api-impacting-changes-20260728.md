# BC API Impacting Changes - 2026-07-28

Dokumen singkat ini hanya mencatat endpoint BC yang berubah dan berdampak ke E-Ordering.

Update note 2026-08-04:
- Dokumen ini adalah historical change log.
- Untuk source terbaru, baca `bc-metadata-findings.md` dan `bc-metadata-summary.md`.
- Beberapa runtime behavior SO terbaru hanya dicatat di `bc-metadata-findings.md`, terutama retry/carry-over staging rows dan kebutuhan actual SO readback.

Update note 2026-08-11:
- BSO-as-Project mapping berubah lagi setelah BC menambahkan/menegaskan `projectcode` dan ship-to fields.
- Source of truth terbaru untuk fitur ini adalah `../features/bso-as-project.md`.
- Section BSO di bawah dipertahankan sebagai historical impact note, bukan kontrak final.

Update note 2026-09-22:
- Bagian Production Entry di bawah adalah historical behavior dan sudah superseded oleh runtime UAT terbaru.
- Production Entry sekarang wajib menerima `entryNo` positif dan unik yang dialokasikan E-Ordering sebelum POST.
- Gunakan `../contracts/production-entry.contract.md` sebagai kontrak final.

## 0. BSO as Project Source

Endpoint:

```http
GET /api/appCentric/actJGP/v2.0/companies({companyId})/actJGPBSOs
```

Metadata change:

| Field | Change | Impact |
|---|---|---|
| `projectName` | Baru di `actJGPBSO`, `Edm.String`, max length 50 | Dipakai sebagai Project Name. Jika kosong, fallback ke BSO `no`. |
| `projectcode` | Baru/confirmed di `actJGPBSO`, `Edm.String`, max length 20 | Dipakai sebagai local `Project.code`. |
| `shipToAddress`, `shipToAddress2`, `shipToContact`, `shipToPostCode` | Baru/confirmed di `actJGPBSO` | `shipToAddress2` dipakai untuk populate Project site address; `shipToAddress` disimpan sebagai audit/reference; `shipToContact` dan `shipToPostCode` dipakai saat import/sync. |

Business change:
- BSO sekarang menjadi source untuk Project.
- Project Code = BSO `projectcode`.
- BSO No = BSO `no`, disimpan sebagai `Project.bcBlanketOrderNo`.
- Project Name = BSO `projectName`, fallback ke `projectcode`, lalu BSO `no` jika kosong.
- Customer = BSO `sellToCustomerNo`.
- Site Address = `shipToAddress2`, Postal Code = `shipToPostCode`, Ship-to Contact = `shipToContact`.
- Site Address, Postal Code, dan Ship-to Contact editable untuk MVP, tapi import/sync berikutnya overwrite dari BC.
- Notes tetap local-owned dan tidak dioverwrite oleh import/sync.

Search/import target:
- `startswith(projectcode, '<codePrefix>')`
- `startswith(no, '<bsoNoPrefix>')`
- `projectName eq '@*<projectNameSearch>*'` for case-insensitive partial search
- `startswith(sellToCustomerNo, '<customerNoPrefix>')`

Sample notes:
- UAT pernah mengembalikan `projectName` dengan double quote, misalnya `2 DRAYCOTT PARK " HAMPTON COURT"`.
- Treat value sebagai JSON string biasa; parser JSON standar sudah aman.

## 1. SO Staging

Endpoint:

```http
POST /api/appCentric/actJGP/v2.0/companies({companyId})/actJGPSOEntries
GET  /api/appCentric/actJGP/v2.0/companies({companyId})/actJGPSOEntries
```

### Payload Changes

| Field | Change | Impact |
|---|---|---|
| `entryNo` | Baru / sekarang wajib | E-Ordering harus generate dan kirim non-zero integer. |

Notes:
- Type `entryNo` adalah `Edm.Int32`.
- Duplicate `entryNo` akan ditolak BC.
- Gunakan `entryNo` sebagai idempotency key untuk staging row.
- `customerPoNo` dan `externalDocumentNo` bukan unique key saat POST staging.

### Response Changes

| Field | Change | Impact |
|---|---|---|
| `entryNo` | Baru | Bisa dipakai untuk trace staging row. |
| `created` | Baru | Menandakan staging row sudah berhasil diproses atau belum. |
| `createdDocumentNo` | Baru | Berisi nomor SO jika staging row berhasil diproses. |

Notes:
- Jika gagal process, row bisa tetap `created=false`.
- Saat ini belum ada `errorMessage` per staging row di response.

### Unique / Duplicate Behavior

| Field | Stage | Behavior |
|---|---|---|
| `entryNo` | POST staging | Unique. Duplicate insert ditolak BC. |
| `customerPoNo` | POST staging | Tidak ditolak saat insert staging. |
| `customerPoNo` | Process to SO | Bisa ditolak jika sudah ada di Sales Order. |
| `externalDocumentNo` | POST staging | Tidak ditolak saat insert staging. |

Observed process error for duplicate customer PO:

```text
Customer PO No. {customerPoNo} already exist in Sales Order {salesOrderNo}
```

## 2. SO Process Function

Endpoint:

```http
POST /ODataV4/JGPIntegrationMgt_CreateSOFromStaging?company={companyId}
```

### Payload Changes

Tidak ada perubahan payload.

```json
{}
```

### Response Changes

Function sekarang mengembalikan text/OData string.

| Case | Example Response |
|---|---|
| Success | `SO-JGP26-00696` |
| No pending staging | `No staging sales order entries to create.` |
| Failed | `You cannot ship more than 0 units.` |

Notes:
- HTTP `200` belum tentu sukses. E-Ordering harus baca isi response.
- Function masih tidak menerima parameter `entryNo`, jadi belum bisa process staging row tertentu saja.
- Duplicate `customerPoNo` bisa muncul sebagai failed response saat process, bukan saat POST staging.

## 3. Production Entry

Endpoint:

```http
POST /api/appCentric/actJGP/v2.0/companies({companyId})/actJGPProductionEntries
GET  /api/appCentric/actJGP/v2.0/companies({companyId})/actJGPProductionEntries
```

### Payload Changes

| Field | Change | Impact |
|---|---|---|
| `entryNo` | Dikembalikan oleh BC create response dan perlu di-track | E-Ordering harus menyimpan entry no hasil create untuk post production entry. |
| `lineNo` | Tidak dipakai lagi | Gunakan `orderLineNo`. |

Notes:
- Untuk Production Entry, jangan disamakan dengan SO staging `entryNo`.
- BC create response mengembalikan `entryNo`; nilai itu dipakai saat memanggil `JGPIntegrationMgt_PostProductionEntry`.

### Response Changes

| Field | Change | Impact |
|---|---|---|
| `Posted` | Baru | Bisa dipakai untuk cek apakah production entry sudah diposting. |
| `lineNo` | Removed | Jangan dipakai untuk mapping. |
| `orderLineNo` | Tetap ada | Tetap menjadi referensi line production order. |

## 4. Production Post Function

Endpoint:

```http
POST /ODataV4/JGPIntegrationMgt_PostProductionEntry?company={companyId}
```

### Payload Changes

Payload tetap memakai `entryNo`.

```json
{
  "entryNo": 123
}
```

### Response Changes

| Case | Example Response |
|---|---|
| Success | `Posted Successfully` |
| Failed | Error message from BC |

Notes:
- Gunakan `Posted` dari `actJGPProductionEntries` untuk cek status retry/posting.

## 5. Create Production Order

Update note 2026-09-16:

- BC added Create Production Order staging API for the Generate QR / pre-production flow.
- This endpoint is different from Production Entry / Stock In.

Endpoint:

```http
POST /api/appCentric/actJGP/v2.0/companies({companyId})/actJGPProdOrderEntries
GET  /api/appCentric/actJGP/v2.0/companies({companyId})/actJGPProdOrderEntries
POST /ODataV4/JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging?company={companyId}
```

### Payload / Response Fields

| Field | Change | Impact |
|---|---|---|
| `sourceType` | New endpoint field | E-Ordering MVP uses `Item`. |
| `sourceNo` | New endpoint field | E-Ordering sends selected panel BC Item No. |
| `quantity` | New endpoint field | PM confirmed intended value is PCS; smoke validation still needed. |
| `unitOfMeasureCode` | New endpoint field | Present in metadata; behavior still needs confirmation. |
| `dueDate` | New endpoint field | Generate QR form input; current FE default is H-1. |
| `locationCode` | New endpoint field | Fixed `MAIN` for E-Ordering. |
| `created` | New response/readback field | Candidate status after trigger. |
| `createdDocumentNo` | New response/readback field | Candidate BC document no after trigger. |
| `errorMessage` | New response/readback field | Candidate error details after trigger. |

Notes:

- Trigger function metadata exposes no row-specific parameter.
- Treat concurrency/retry/readback behavior as pending BC confirmation.
- Do not confuse `actJGPProdOrderEntries` with `actJGPProductionEntries`.
