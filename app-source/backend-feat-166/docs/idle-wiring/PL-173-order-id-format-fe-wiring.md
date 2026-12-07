# PL-173 FE Wiring - Order ID Format

Ringkasan endpoint FE yang terdampak perubahan Order ID.

Format order ID baru:

```text
ProjectCode/yyyy/mm/000001
```

Contoh:

```text
CODEZERO/2026/05/000001
```

## 1. Project Create / Update

Endpoint:

```text
POST /v1/projects
PUT /v1/projects/:id
```

Field terdampak:

```text
code
```

Aturan baru:

- Max 15 karakter.
- Backend auto `trim + uppercase`.
- Hanya boleh `A-Z`, `0-9`, `_`, `-`.
- Tidak boleh slash `/`, spasi, dot `.`, atau simbol lain.
- Project code tidak bisa diubah jika project sudah punya order.

Contoh valid:

```text
CODEZERO
CODE_ZERO
PRJ-001
```

Contoh invalid:

```text
CODE ZERO
CODE/ZERO
CODE.ZERO
CODE@ZERO
```

Error saat code dikunci:

```text
ProjectCodeImmutableAfterOrder
```

FE note:

- Validasi input project code di FE.
- Disable/readonly field `code` jika FE tahu project sudah punya order.
- Tetap handle error backend `ProjectCodeImmutableAfterOrder`.

## 2. Order Create

Endpoint:

```text
POST /v1/orders
```

Response terdampak:

```text
orderCode
```

Perubahan:

- `orderCode` sekarang memakai format `ProjectCode/yyyy/mm/000001`.
- Nomor urut scoped per project dan bulan.
- FE jangan assume format lama `ORD-YY-MM-XXXXXX`.

FE note:

- Tampilkan `orderCode` apa adanya dari backend.
- Pastikan UI bisa menampilkan string dengan slash `/`.

## 3. Order List / Detail / Dropdown / Search

Endpoint:

```text
GET /v1/orders
GET /v1/orders/:id
GET /v1/dropdown/orders
```

Field terdampak:

```text
orderCode
```

Perubahan:

- `orderCode` lebih panjang dan mengandung slash `/`.
- Search order code tetap lewat query param `search`.

Contoh search:

```text
GET /v1/orders?search=CODEZERO%2F2026%2F05
GET /v1/dropdown/orders?search=CODEZERO%2F2026%2F05
```

FE note:

- URL encode query value.
- Jangan split/parse berdasarkan format lama.
- Pastikan table, detail, dan dropdown bisa wrap atau truncate rapi.

## 4. Order Print PDF

Endpoint:

```text
GET /v1/orders/:id/print/pdf
GET /v1/orders/:id/print/pdf?download=true
```

Perubahan:

- Request tidak berubah.
- Filename download sudah disanitize backend.

Contoh filename:

```text
CODEZERO_2026_05_000001.pdf
```

FE note:

- Pakai response header `Content-Disposition` dari backend.
- FE tidak perlu membuat filename sendiri kecuali ada kebutuhan custom.

## 5. QR Order Scan

Endpoint rekomendasi:

```text
GET /v1/qr/order?code=CODEZERO%2F2026%2F05%2F000001
```

Endpoint lama:

```text
GET /v1/qr/order/:code
```

Perubahan:

- Untuk order code baru, gunakan query param.
- Path param lama tetap ada untuk backward compatibility, tapi tidak direkomendasikan.

FE note:

- Selalu URL encode `code`.
- Jangan kirim order code baru sebagai path segment karena mengandung `/`.

## 6. QR Image

Endpoint rekomendasi:

```text
GET /v1/qr-image/order.svg?code=CODEZERO%2F2026%2F05%2F000001
```

Endpoint lama:

```text
GET /v1/qr-image/:type/:code.svg
```

Perubahan:

- Untuk order QR image, gunakan query param.
- Route lama tetap ada untuk backward compatibility.

FE note:

- Pakai `type = order`.
- Selalu URL encode `code`.

## 7. Replacement Claim

Endpoint terdampak:

```text
GET /v1/replacement-claims
GET /v1/replacement-claims/:replacementClaimId
POST /v1/replacement-claims/:replacementClaimId/approval
```

Field terdampak:

```text
code
Order.orderCode
```

Format replacement claim code:

```text
RPLC-{orderCode}-{approvalSequence}
```

Contoh:

```text
RPLC-CODEZERO/2026/05/000001-1
```

FE note:

- Tampilkan replacement claim `code` apa adanya dari backend.
- UI harus siap string lebih panjang dan mengandung slash `/`.
- Jangan parse berdasarkan format lama.
