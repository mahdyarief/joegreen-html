# Location Mapping

## Contract Reference

- Contract: [location.contract.md](../contracts/location.contract.md)
- Source priority: `$metadata` + smoke GET response for API shape; vendor docs for business meaning.

## Confirmed API Facts

| Fact | Status | Notes |
| --- | --- | --- |
| Entity | confirmed | `actJGPLocation` |
| API key | confirmed | `code` |
| Main fields | confirmed | `code`, `name` |
| Inventory relation | need confirm | Inventory balance endpoint is not confirmed yet. |
| MVP usage | confirmed | PM confirmed Location is not used for current MVP implementation. Keep as API reference only. |

Saat ini E-Ordering belum memiliki tabel master location/gudang khusus.

## Location Field Mapping + Gap

| No | BC Location Field | E-Order Field | Decision | Dipakai POST SO? | Catatan |
| --- | --- | --- | --- | --- | --- |
| 1 | `Code` | - | Defer | Tidak untuk MVP | API confirmed, tapi PM confirm Location tidak dipakai untuk MVP |
| 2 | `Name` | - | Defer | Tidak | display/reference name untuk location jika dibutuhkan nanti |

## Field Location yang Dipakai di Table / Flow Lain

| Flow / Table | Field | Sumber dari E-Ordering | Catatan |
| --- | --- | --- | --- |
| BC BSO Line | `Location Code` | pull dari BC BSO Line | dipakai sebagai reference kontrak/kuota |
| BC SO Line Staging | `Location Code` | belum ada di E-Ordering | perlu rule dari BC/vendor |
| BC Released Production Order Header | `Location Code` | pull dari BC Prod Order | reference lokasi produksi/stok dari BC |

## Pertanyaan ke Vendor BC

### Master Data Location

1. Apakah `code` pada Location API boleh dianggap business key stabil untuk sync jangka panjang? Metadata sudah mengonfirmasi key teknis API.
2. Apakah Location perlu difilter untuk E-Ordering, atau semua location BC boleh disimpan sebagai reference?

### Inventory Balance

1. Terkait poin SOW "Provide API for E-Ordering to pull inventory balance", apakah inventory balance tersebut berhubungan dengan `Location Code` di BC? Jika iya, apakah balance akan dikirim per item + location atau hanya per item?

## Pertanyaan Internal Tim

### Master Data / Storage

1. Apakah Location perlu dibuat sebagai tabel reference internal seperti `tb_bc_location`?
2. Apakah Location perlu ditampilkan ke user, atau cukup disimpan sebagai reference internal integrasi?

### Inventory / Stock

1. Jika inventory balance dari BC per location, apakah E-Ordering perlu menyimpan/menampilkan stock per location atau cukup total stock per item?
