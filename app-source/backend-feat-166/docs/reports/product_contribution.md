# Product Contribution Report

## Tujuan
- Mengukur kontribusi produk terhadap volume order.
- Mengidentifikasi produk paling dominan (m² / pieces).
- Memberikan gambaran distribusi kontribusi produk (Top N + Others).

## Sumber Data (Konsep)
Fitur ini mengambil data dari:
- **Order** (hanya `order_confirmed`)
- **Order Items** (item detail pesanan, kategori PANEL)
- **Project** (untuk filter CustomerId)
- **Product Master** (untuk nama/kode terbaru di ringkasan dan top products)

**Catatan penting:**
- **Hanya order dengan item kategori PANEL** yang dihitung.
- **Status order fixed `order_confirmed`** (bukan filter opsional).
- Filter tanggal wajib (dateFrom dan dateTo).

## Filter yang Tersedia
- **dateFrom, dateTo** (wajib) – rentang tanggal order.
- **CustomerId** (opsional) – filter per customer.
- **timezone** (opsional) – default mengikuti APP_TZ.
- **metric** (wajib untuk top/list) – `m2` atau `pieces`.

## Ringkasan (Summary)
Menampilkan metrik utama untuk range tanggal:
- **Total Products Ordered**
  - Jumlah produk unik (ProductMasterId) yang muncul pada order dalam range.
- **Top Product by m²**
  - Produk dengan total m² terbesar dalam range.
- **Top Product by Pieces**
  - Produk dengan total pcs terbesar dalam range.

Output ringkas:
`totalProductsOrdered`, `topProductByM2.productName`, `topProductByPieces.productName`.

## Top Products (Top 10 + Others)
Menampilkan produk teratas berdasarkan metric:
- **By m²** – total luas panel yang dipesan.
- **By Pieces** – total jumlah pcs panel.

Output berisi:
- **items**: Top 10 produk, tiap item berisi `productCode`, `productName`, `value`, `percentage`.
- **others**: bucket “Others” berisi `value` dan `percentage` (atau `null` jika tidak ada).

**Catatan sumber data:**
- Summary & Top Products menggunakan **Product Master** (ProductMasterId).
- `productCode` dan `productName` diambil dari **tb_product_master** (nama/kode terbaru).

## Product Detail (List)
Daftar detail kontribusi di level **item** (lebih granular):
- **itemCode** – kode item (berdasarkan item/length).
- **productName** – snapshot nama produk.
- **totalOrders** – jumlah order dalam range.
- **totalM2** – total m² panel.
- **totalPieces** – total pcs panel.
- **contributionPercentage** – kontribusi berdasarkan metric yang dipilih.

**Catatan sumber data:**
- Product Detail menggunakan **Item** (ItemId) untuk granular per panjang.

## Rumus Perhitungan
### Total Area (m²)
Hanya untuk item kategori **PANEL**:

```
totalM2 = (widthMm / 1000) * (lengthMm / 1000) * quantity
```

Jika ada banyak item, maka `totalM2` dijumlahkan.

### Contribution Percentage
```
percentage = (metricValue / totalMetricValue) * 100
```

## Catatan Pemakaian
- Fitur ini untuk dashboard analitik, bukan operasional transaksi.
- Summary/Top Products berbasis **Product Master** (nama/kode terbaru).
- Product Detail berbasis **Item** (lebih granular per length).
- Untuk performa, selalu gunakan rentang tanggal yang wajar.
