# FE Handoff - Available Products ProjectId

## Summary

Endpoint available products sekarang wajib menerima `ProjectId` dari query.

```http
GET /v1/orders/available-products?ProjectId=<projectId>
```

Endpoint ini dipakai untuk mengambil product yang allowed pada project tertentu.

## FE Internal/Admin

Untuk admin edit order:

1. Ambil detail order.
2. Pakai `ProjectId` dari order detail.
3. Call available products dengan `ProjectId` tersebut.

Example:

```http
GET /v1/orders/available-products?ProjectId=01942b3a-4444-7def-8abc-projectidxx
```

Admin/internal tidak butuh active project session untuk endpoint ini.

## FE External/Customer

Untuk customer create/edit order:

1. Ambil active project yang sedang dipilih user.
2. Kirim `ProjectId` dari active project tersebut.

Example:

```http
GET /v1/orders/available-products?ProjectId=<activeProjectId>
```

External tetap wajib punya active project session.

## Validation Behavior

- `ProjectId` kosong: `400 ProjectIdRequired`
- `ProjectId` format tidak valid: `422`
- external kirim `ProjectId` beda dari active project: `403 InvalidProjectSelection`
- project tidak ditemukan: `404`

## Existing Filters

Filter lama tetap bisa dipakai:

```http
GET /v1/orders/available-products?ProjectId=<projectId>&category=PANEL
GET /v1/orders/available-products?ProjectId=<projectId>&fulfillmentMethod=SELF_COLLECTION
GET /v1/orders/available-products?ProjectId=<projectId>&search=Panel
GET /v1/orders/available-products?ProjectId=<projectId>&page=1&pageSize=10
```

## Notes

- `ProjectId` secara FE harus dianggap required.
- Untuk external, jangan pakai project dari tempat lain selain active project.
- Untuk admin edit order, sumber `ProjectId` paling aman adalah dari detail order yang sedang diedit.
