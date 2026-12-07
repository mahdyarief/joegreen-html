# Customer Activity Report

## Tujuan
- Memantau aktivitas pelanggan (customer) berdasarkan pemesanan produk panel.
- Mengidentifikasi pelanggan aktif vs at‑risk.
- Memberikan gambaran tren order per bulan.

## Sumber Data (Konsep)
Fitur ini mengambil data dari:
- **Order** (pesanan)
- **Order Items** (item detail pesanan)
- **Project** (proyek milik customer)
- **Customer** (perusahaan/pelanggan)

**Catatan penting:**
- **Hanya order yang berisi produk kategori PANEL** yang dihitung.
- Filter tanggal wajib (dateFrom dan dateTo).

## Filter yang Tersedia
- **dateFrom, dateTo** (wajib) – rentang tanggal pesanan.
- **ProductMasterId** (opsional) – filter produk panel spesifik.
- **status** (opsional) – status order (default: `order_confirmed`).
- **timezone** (opsional) – default mengikuti APP_TZ.
- **atRiskDays** (hanya untuk list) – threshold hari tanpa order.
- **sortBy, sortOrder** (hanya untuk list) – urutan data.

## Ringkasan (Summary)
Menampilkan metrik utama untuk range tanggal yang dipilih:
- **Total Active Customers**
  - Jumlah customer yang memiliki minimal 1 order PANEL dalam rentang tanggal.
- **Top Customer by m²**
  - Customer dengan total m² terbesar dalam rentang tanggal.
- **Avg Orders/Customer**
  - Rata‑rata jumlah order per customer dalam rentang tanggal.

**Rumus (ringkas):**
- **Avg Orders/Customer** = (Total order per customer dijumlahkan) / (Jumlah customer yang memiliki order PANEL dalam range)

## Top Customers
Daftar top customer berdasarkan metrik yang dipilih:
- **By m²** – total luas panel yang dipesan.
- **By Pieces** – total jumlah pcs panel.

Output berisi: `id`, `company`, `name`, `value`.

## Monthly Order Trend
Menampilkan **jumlah order per bulan** untuk range tanggal yang dipilih.
- Response selalu mengembalikan bucket bulanan lengkap dari `dateFrom` sampai `dateTo` (inklusif bulan).
- Bulan tanpa transaksi dikembalikan dengan nilai `0`.

Output berisi: `year`, `month`, `value`.

## Customer Activity List
Daftar customer dengan agregasi aktivitas:
- **totalOrders** – jumlah order dalam range.
- **totalM2** – total m² panel.
- **totalPieces** – total pcs panel.
- **lastOrderDate** – tanggal order terakhir.
- **activityStatus** – `ACTIVE` atau `AT_RISK`.

**At Risk**
- Customer dianggap *At Risk* jika tidak order dalam **X hari terakhir** (default 30 hari).

## Rumus Perhitungan
### Total Area (m²)
Hanya untuk item kategori **PANEL**:

```
totalM2 = (widthMm / 1000) * (lengthMm / 1000) * quantity
```

Jika ada banyak item, maka `totalM2` dijumlahkan.

### Avg Orders/Customer
```
avgOrdersPerCustomer = totalOrdersPerCustomer / totalActiveCustomers
```
Di mana `totalOrdersPerCustomer` adalah jumlah order per customer yang kemudian dirata‑ratakan.

## Catatan Pemakaian
- Fitur ini untuk dashboard analitik, bukan operasional transaksi.
- Data panel‑only memastikan konsistensi perhitungan m².
- Untuk performa, selalu gunakan rentang tanggal yang wajar.
