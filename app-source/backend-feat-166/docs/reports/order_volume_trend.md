# Order Volume & Trend Report

## Tujuan
- Memberikan gambaran cepat tentang performa order dalam periode tertentu.
- Membantu tim bisnis melihat pola volume order dari waktu ke waktu.
- Membantu tim operasional dan sales memahami pergerakan order, m², dan pieces.

## Pertanyaan Bisnis yang Dijawab
- Berapa total order pada periode ini?
- Berapa total volume order (m²) dan total pieces?
- Apakah tren order naik, stabil, atau turun?
- Produk dan proyek apa saja yang muncul di histori order?

## Sumber Data (Konsep)
Fitur ini menggabungkan data dari:
- **Order** (header pesanan)
- **Order Items** (detail item panel)
- **Project** (proyek pemesanan)
- **Customer** (perusahaan/pelanggan)

## Aturan Dasar Perhitungan
- Hanya order dengan status **`order_confirmed`** yang dihitung.
- Perhitungan volume fokus ke item kategori **PANEL**.
- Rentang tanggal wajib diisi.

## Filter yang Tersedia
- **dateFrom, dateTo** (wajib): rentang analisis.
- **CustomerId** (opsional): fokus ke customer tertentu.
- **ProductMasterId** (opsional): fokus ke order yang mengandung produk tertentu.
- **timezone** (opsional): default mengikuti timezone bisnis.

## Section yang Ditampilkan

### 1) Summary
Ringkasan KPI untuk periode terpilih:
- **totalOrders**: jumlah order terkonfirmasi.
- **totalM2**: total luas panel.
- **totalPieces**: total pcs panel.
- **avgOrdersPerDay**: rata-rata order per hari kalender pada periode itu.

### 2) Order Trend
Grafik tren jumlah order berdasarkan waktu.

Pilihan granularitas:
- **Daily**
- **Weekly**
- **Monthly**

Tujuan section ini:
- melihat momentum order,
- mendeteksi periode puncak dan periode landai.

Catatan response:
- Bucket periode selalu dikembalikan lengkap sesuai granularitas dan rentang tanggal.
- Periode tanpa data akan bernilai `0` (zero-fill).

### 3) Volume Trend
Grafik tren volume berdasarkan waktu.

Pilihan metrik:
- **m2**
- **pieces**

Pilihan granularitas:
- **Daily**
- **Weekly**
- **Monthly**

Tujuan section ini:
- membandingkan tren kuantitas fisik order,
- melihat apakah pertumbuhan order sejalan dengan pertumbuhan volume.

Catatan response:
- Bucket periode selalu dikembalikan lengkap sesuai granularitas dan rentang tanggal.
- Periode tanpa data akan bernilai `0` (zero-fill).

### 4) Order History
Daftar order untuk kebutuhan eksplorasi detail.

Informasi utama yang ditampilkan:
- kode order dan tanggal order,
- customer dan project,
- daftar produk,
- total m² dan total pieces,
- status order,
- delivery start dan delivery end.

History mendukung:
- pagination,
- sorting,
- filter sesuai periode/customer/product.

## Cara Membaca Insight
- **Order naik, volume stagnan**: kemungkinan order didominasi item kecil.
- **Order stabil, volume naik**: kemungkinan order bernilai volume lebih besar.
- **Lonjakan mingguan/bulanan**: cek kampanye penjualan, proyek besar, atau seasonal demand.

## Catatan Pemakaian
- Fitur ini dirancang untuk **analitik dan monitoring**, bukan untuk proses transaksi harian.
- Untuk analisis yang konsisten, gunakan rentang tanggal yang jelas (mis. per minggu, per bulan).
- Tim FE dapat menampilkan label seperti `Week 1`, `Week 2` dari urutan data mingguan.
