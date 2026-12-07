# BC OData Filter Notes

Catatan singkat opsi filter Business Central (BC) yang relevan untuk JoeGreen E-Ordering.

## Opsi Filter Umum

| Opsi | Fungsi | Contoh | Catatan |
|---|---|---|---|
| `eq` | Exact match | `no eq 'C-00094'` | Paling aman untuk key/code. |
| `ne` | Not equal | `status ne 'Closed'` | Dipakai jika perlu exclude status tertentu. |
| `gt`, `ge`, `lt`, `le` | Perbandingan angka/tanggal | `remainingQuantity gt 0` | Cocok untuk qty/date/status numeric. |
| `startswith` | Prefix search | `startswith(no,'C-000')` | Lebih terarah untuk code/no. |
| `contains` | Partial search | `contains(name,'GREEN')` | Fleksibel, tapi lebih berat dan bisa case-sensitive. |
| `@` pattern | Case-insensitive BC pattern match | `name eq '@GREEN'` | Confirmed by BC vendor for custom API text filters. |
| `*` wildcard | Wildcard for BC pattern match | `name eq '@*green*'` | Use with `@` for case-insensitive contains-style search. |
| `endswith` | Suffix search | `endswith(no,'001')` | Jarang dipakai karena kurang selective. |
| `and` | Semua kondisi harus match | `sellToCustomerNo eq 'C-00094' and contains(no,'BSO')` | Pakai untuk scoped search/filter kecil. |
| `or` | Salah satu kondisi match | `no eq 'C-00001' or no eq 'C-00002'` | Dipakai untuk selected import batch kecil. |
| `not` | Negasi | `not contains(name,'TEST')` | Gunakan hati-hati. |
| `tolower` / `toupper` | OData case transform | `contains(tolower(name),'green')` | Smoke showed this is not reliable for the current custom BC API; prefer `@` + `*`. |

## Implementasi di Sistem Kita

| Fitur | Endpoint BE | BC Filter | File |
|---|---|---|---|
| Search Customer dari BC | `GET /v1/bc/customers/search` | Current: `startswith(no,...)`, `name eq '@*...*'`, `gstUEN eq '@*...*'`. | `src/usecases/bcIntegration/customer/helpers.ts` |
| Import selected Customer | `POST /v1/bc/customers/import` | `no eq ... or no eq ...` | `integration/src/handlers/bc/customerPullSync/handler.ts` |
| Search Item dari BC | `GET /v1/bc/items/search` | Current: `startswith(no,...)`, `description eq '@*...*'`, dimension `eq`. | `src/usecases/bcIntegration/item/helpers.ts` |
| Import selected Item | `POST /v1/bc/items/import` | `no eq ...`; Item UOM pakai `itemNo eq ...` | `integration/src/handlers/bc/itemPullSync/handler.ts` |
| Search Project dari BC BSO | `GET /v1/bc/projects/search` | Current: `startswith(no,...)`, `projectName eq '@*...*'`, `startswith(sellToCustomerNo,...)`. | Backend calls BC; FE never calls BC directly. |
| Import selected Project dari BC BSO | `POST /v1/bc/projects/import` | `no eq ... or no eq ...` + `$expand=actJGPBSOLines` | Worker selected import, max 5 BSO nos. |
| Full Customer pull sync | Worker scheduler/manual | No filter, follow `@odata.nextLink` | `integration/src/handlers/bc/customerPullSync/handler.ts` |
| Full Item pull sync | Worker scheduler/manual | No filter, follow `@odata.nextLink` | `integration/src/handlers/bc/itemPullSync/handler.ts` |
| Full BSO pull sync | Worker scheduler/manual | No filter, `$expand=actJGPBSOLines`, follow `@odata.nextLink` | `integration/src/handlers/bc/bsoPullSync/handler.ts` |
| Full Production Order pull sync | Worker scheduler/manual | No filter, `$expand=actJGPReleasedProdOrderLines`, follow `@odata.nextLink` | `integration/src/handlers/bc/prodOrderPullSync/handler.ts` |

## Rule of Thumb

- Pakai `eq` untuk key, document no, customer no, item no.
- Pakai `startswith` untuk pencarian code/no.
- Pakai `contains` hanya untuk text search dengan `limit` kecil jika case-sensitive behavior diterima.
- Untuk case-insensitive partial text search di custom BC API, pakai BC pattern `field eq '@*keyword*'`.
- Jangan pakai `tolower(...)` sebagai default case-insensitive strategy untuk custom BC API ini; smoke menunjukkan hasilnya tidak reliable.
- Untuk search/import yang berhubungan dengan customer/project, scope dengan customer no ketika tersedia.
- Untuk sync besar, jangan pakai search bebas; gunakan pagination BC dan proses chunk di worker.
- Jangan bangun `@odata.nextLink` manual; ikuti URL dari BC.
