# PL-161 FE Integration Notes

Ringkasan perubahan API untuk integrasi FE terkait PO number pada order dan replacement claim.

## 1. Replacement Claims List

Endpoint:

```http
GET /v1/replacement-claims
```

### Query Param Baru

| Param | Type | Nullable | Fungsi |
| --- | --- | --- | --- |
| `poNumber` | string | yes | Filter claim berdasarkan customer PO number order. Partial match. |

### Search Behavior

| Param | Search ke |
| --- | --- |
| `search` | `Order.orderCode` |
| `poNumber` | `Order.customerPoNumber` |

Contoh:

```http
GET /v1/replacement-claims?poNumber=PO-2026
```

```http
GET /v1/replacement-claims?search=CODEZERO/2026/05
```

### Response PO Number

PO number sudah tersedia di nested order:

```json
{
  "data": {
    "records": [
      {
        "Order": {
          "orderCode": "CODEZERO/2026/05/000031",
          "customerPoNumber": "PO-2026-001"
        }
      }
    ]
  }
}
```

## 2. Orders Dropdown

Endpoint:

```http
GET /v1/dropdown/orders
```

### Search Behavior

`search` sekarang mencari ke:

| Param | Search ke |
| --- | --- |
| `search` | `orderCode` OR `customerPoNumber` |

Contoh:

```http
GET /v1/dropdown/orders?search=CODEZERO/2026/05
```

```http
GET /v1/dropdown/orders?search=PO-2026
```

### Response Field Baru

Setiap item dropdown sekarang punya:

```json
{
  "id": 31,
  "orderCode": "CODEZERO/2026/05/000031",
  "customerPoNumber": "PO-2026-001",
  "ProjectId": "project-id",
  "status": "order_confirmed",
  "CreatedByAccountId": "account-id",
  "createdAt": "2026-02-26T02:00:00.000Z"
}
```

## FE Wiring Notes

- Untuk replacement claim list, pakai `poNumber` sebagai filter PO khusus.
- Jangan gabungkan PO ke `search` pada replacement claim list.
- Untuk dropdown order, cukup pakai `search` yang sama untuk input keyword order code atau PO number.
- Tampilkan `customerPoNumber` di label dropdown jika dibutuhkan, misalnya:

```txt
CODEZERO/2026/05/000031 - PO-2026-001
```
