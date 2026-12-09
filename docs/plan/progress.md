# Progress & acceptance prototipe JOE Green

Baseline verifikasi **8 Desember 2026** pada revisi `d2f9006`. Acuan acceptance berasal dari [requirement](../../workflow/requirement.md). Detail implementasi dan jumlah task ada di [Implementation monitor](README.md#implementation-monitor).

Pembaruan **8 Desember 2026** pada revisi `6831bc0` mencatat hasil uji browser Order Replacement Journey 1.28–1.31.

Cakupan halaman ini adalah prototipe Web dan Mobile. Data staging dan BC Production menjadi referensi sampel. Konfirmasi order, Production Output, dan retry BC berjalan sebagai simulasi lokal. [Cakupan Journey 1](guided-journey/journey-1-order-to-delivery.md#acceptance-coverage)

## Prioritas berikutnya

| Urutan | Requirement | Selesai ketika |
|---|---|---|
| — | (Tidak ada prioritas terbuka) | ORD-02.5 selesai pada 8 Des 2026; lihat baris ORD-02 di tabel Order hingga produksi. |

## Cara membaca status

- **Lolos** berarti hasil pada baris tersebut sudah diverifikasi di prototipe. Bukti API, browser, atau PDF dicantumkan pada barisnya.
- **Sebagian** berarti ada hasil yang sudah terbukti dan ada langkah yang masih terbuka. **Perlu cek** berarti pengujian untuk hasil tersebut belum tercatat. **Ditunda** mengikuti keputusan cakupan di requirement.
- Catat tanggal, revisi, skenario atau perintah tes, dan hasil aktual saat memperbarui status. Jika hasil berbeda, catat selisihnya di kolom tindak lanjut dan perbarui task sumber di [plan per menu](README.md#index).

## Master data dan akses

| Requirement | Acceptance criteria | Status | Bukti dan tindak lanjut |
|---|---|---|---|
| MD-01, MD-08 | Item yang dilewati tampil dengan alasan. Setelah aturan mapping diperbaiki, item bisa diimpor dan dipublikasikan. Pull gagal mempertahankan status. Item yang hilang pada pull lengkap menjadi Inactive dan kembali ke status sebelumnya ketika tersedia lagi. | Lolos | [Journey 0.3–0.4, 0.7–0.9](guided-journey/journey-0-master-data-setup.md) dan [tes integrasi Journey 0](../../scripts/journey-0-integration-check.mjs). |
| MD-02 | Perubahan batas panjang di BC tercermin setelah sync dan baris yang dilewati punya alasan. | Sebagian | Alasan skip diuji di Journey 0.7. Koreksi batas panjang item di sumber BC adalah pekerjaan data terpisah. [Requirement master data](../../workflow/requirement.md#md-02-bc-master-data-clean-up--data) |
| MD-03 | Customer memiliki project yang sesuai, akses customer mengikuti project, dan batas load dipakai saat order dibuat. | Lolos | [Journey 0.10–0.11](guided-journey/journey-0-master-data-setup.md), [tes master data](../../scripts/master-data-check.mjs), dan [tes data sampel](../../scripts/staging-data-check.mjs). |
| MD-04 | Menu Order, Plan, dan Inventory mengikuti tahapan kerja serta izin role. | Lolos | [Tes master data](../../scripts/master-data-check.mjs) dan [Journey 3](guided-journey/journey-3-access.md). |
| MD-06 | Admin dapat mengatur density dan fallback. Volume dihitung per tipe panel dan plan yang sudah diproses memakai density yang tersimpan pada plan. | Lolos | [Journey 0.5–0.6](guided-journey/journey-0-master-data-setup.md), [tes snapshot density](../../scripts/journey-0-integration-check.mjs), dan PDF Cutting List M2. |
| MD-07 | Customer Creator dan Approver melihat User Guide di sidebar. Masing-masing membuka panduan yang diberikan ke role-nya. Perubahan panduan mengikuti izin admin. | Lolos | [Tes browser Settings](../../scripts/settings-check.mjs) dan [tes API User Guide](../../scripts/reports-settings-check.mjs). |
| MD-09, MD-11 | Panel Types dan Wire Types dapat dikonfigurasi dan dipakai untuk mapping. Menonaktifkan tipe menyembunyikan opsi baru sambil menjaga data lama. | Lolos | [Journey 0.1–0.6](guided-journey/journey-0-master-data-setup.md) dan [tes integrasi Journey 0](../../scripts/journey-0-integration-check.mjs). |
| INV-06, SYNC-09 | Role yang hanya diberi Stock In dapat membuka scanner Stock In. Aksi Stock Out, Planning, dan Adjustment mengikuti izin masing-masing. Jika izin Stock In dicabut, akses hilang saat pemuatan izin berikutnya. | Sebagian | Pemberian izin lolos di [Journey 3.1–3.2](guided-journey/journey-3-access.md). Verifikasi pencabutan izin masih terbuka. [QR Authorization](inventory-stock/qr-authorization.md) |

## Order hingga produksi

| Requirement | Acceptance criteria | Status | Bukti dan tindak lanjut |
|---|---|---|---|
| ORD-01, ORD-03, ORD-05 | Order Day dan Week serta tiga mode multi-load menghasilkan kuantitas dan jadwal yang sesuai. Load melebihi batas project ditolak, dan under-load meminta konfirmasi. | Lolos | [Journey 1.1, 1.8–1.10](guided-journey/journey-1-order-to-delivery.md), [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs), dan [tes order](../../scripts/orders-check.mjs), dan verifikasi browser overload/under-load ORD-05.2 (2026-12-08). |
| ORD-02 | PO wajib untuk order baru. PO yang sama pada project yang sama ditolak dan Bulk Order tetap dapat membuat beberapa order dari satu input. Order lama masih dapat dibuka. | Lolos | 8 Des 2026. PO wajib dan Bulk Order diuji di [tes order](../../scripts/orders-check.mjs) dan [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs). Penolakan PO duplikat dalam satu project diuji di [tes order](../../scripts/orders-check.mjs) (ORD-02.5): pengajuan kedua dengan PO yang sama ditolak sebelum suffix dibuat; input berbeda tetap diterima dan Bulk Order tetap membuat beberapa order dari satu pengajuan. Cakupan antar project atau customer masih perlu keputusan. [Plan Create Order](projects/create-order.md) |
| ORD-04, ORD-06, ORD-08 | Multi-load ditandai merah dan tebal. Panjang panel mengikuti minimum, maksimum, dan langkah dari Product Master. Judul dan tampilan saat Product atau Accessories kosong sesuai pada Create dan Edit. | Lolos | 8 Des 2026, Chrome 1440×900. Customer Creator dan Admin lulus pada Create dan Edit. Input di luar rentang atau kelipatan ditolak dan batas maksimum yang valid diterima. Perbaikan batas panjang item di sumber BC tetap tercatat pada MD-02. [Tes browser](../../scripts/order-wizard-browser-check.mjs) · [Plan Create Order](projects/create-order.md) |
| ORD-07 | Panel saja, accessory saja, dan keduanya memakai tanggal sesuai kategori. Kategori tanpa tanggal terkunci dengan petunjuk untuk mengisi tanggal. | Lolos | [Journey 1.11](guided-journey/journey-1-order-to-delivery.md) dan [tes data sampel](../../scripts/staging-data-check.mjs). |
| ORD-09 | Klaim panel rusak atau kurang kirim dibuat dari order terkirim yang sama, dapat disetujui atau ditolak, dan tercatat pada report. | Lolos | Short Delivery 2 pcs disetujui dan klaim kerusakan 3 pcs ditolak. Kedua klaim muncul di laporan. [Journey 1.28–1.31](guided-journey/journey-1-order-to-delivery.md#acceptance-coverage) · [Tes acceptance ORD-09](../../scripts/replacement-acceptance-check.mjs) |
| E-8 · Panduan Order Replacement | Kartu panduan dan pilihan dalam dropdown dapat diklik. Modal Approve dan Reject terlihat utuh. Panduan menggulir ke klaim saat laporan selesai dimuat. | Lolos | Chrome 1440×900, revisi `6831bc0`. Klik **Next** dan **Next chapter** dari 1.28 sampai 1.31 lulus. Cek browser `node scripts/journeys-check.mjs --next 1.28 1.29 1.30 1.31` mencakup posisi tombol, opsi dropdown, kontrol review, dan baris laporan. [Plan tour engine](guided-journey/engine.md#tasks) |
| PRD-01, PRD-02 | Order Confirmed memiliki SO Number dan PO customer yang sama di Detail dan Monitor. SO tertutup keluar dari pilihan planning. | Lolos | [Data contoh terhubung](../../scripts/staging-data-check.mjs), [Journey 1.3, 1.16, 1.24](guided-journey/journey-1-order-to-delivery.md), dan [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs). |
| PRD-03–PRD-05, PRD-10 | Satu Product ID per lane. Auto Lane mengikuti prioritas dan kapasitas. Plan memakai satu yard dan lane tidak dipakai dua kali di slot yang sama. Menu debug disembunyikan. | Lolos | [Tes inventory](../../scripts/inventory-check.mjs), [tes benturan slot](../../scripts/journey-1-acceptance-check.mjs), dan [plan Production Planning](inventory-planning/production-planning.md). |
| PRD-06, MD-05 | Draft dapat disimpan dan dibuka kembali. Auto-save mengikuti interval yang disetel. Perubahan yang belum tersimpan memicu konfirmasi saat pengguna meninggalkan wizard. | Lolos | 8 Des 2026. Draft tersimpan pada interval baru dan memulihkan tanggal, shift, yard, SO, kuantitas, serta lane setelah tab ditutup. **Keep Editing** menjaga isi wizard. **Leave Page** membuka tujuan navigasi, dan draft tersimpan tetap bisa dibuka. [Uji browser Free Use](../../scripts/planning-draft-check.mjs) · [Plan Production Planning](inventory-planning/production-planning.md#prd-06-save-draft-and-auto-save--change) |
| PRD-07, SYNC-01, SYNC-03 | Plan yang diproses menghasilkan satu QR per bundle. Status cetak dapat dipantau dan stok bertambah saat bundle dipindai. | Lolos | [Journey 1.4–1.5](guided-journey/journey-1-order-to-delivery.md), [tes inventory](../../scripts/inventory-check.mjs), dan [tes penerimaan Stock In](../../scripts/journey-1-acceptance-check.mjs). Cetak label perangkat fisik dicatat pada cakupan di bawah. |
| PRD-08, PRD-09 | Cutting List menampilkan volume per tipe panel pada layar dan PDF. Packing List menampilkan instruksi Standard/Special dan daftar bundle inline. Report membuka slot yang sama dan menampilkan usage serta total panjang. | Lolos | [Journey 1.4, 1.27](guided-journey/journey-1-order-to-delivery.md) dan [catatan uji PDF](../../journal/2026-12-08.md#floor-print-short-bundles-and-customer-guides). M2 Night 31 Desember memiliki 76 pcs dan 18,42 m³. Uji 20 lane muat di satu A4 landscape. |

## Stok dan koreksi

| Requirement | Acceptance criteria | Status | Bukti dan tindak lanjut |
|---|---|---|---|
| INV-01, INV-02, SYNC-02, SYNC-05 | Scan QR plan menambah stok sesuai pcs fisik. Perubahan jumlah memerlukan izin dan alasan serta mengikuti batas bundle. Kekurangan kembali ke SO asal. | Lolos | [Journey 1.5, 1.18–1.23](guided-journey/journey-1-order-to-delivery.md) dan [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs) mencakup kurang, lebih, duplikat, dan batas jumlah. |
| INV-03, SYNC-06 | Validasi lane sebagian mengembalikan pcs dari QR yang belum digunakan ke SO satu kali. QR tersebut ditolak ketika dipindai. | Lolos | [Journey 1.6](guided-journey/journey-1-order-to-delivery.md) dan [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs). |
| INV-04, SYNC-04 | Repack 6 → 5 memerlukan alasan. QR asal ditolak, QR pengganti masuk stok 5 pcs, dan 1 pc kembali ke SO asal. Web menunjukkan adjustment dan kedua pergerakan stok yang sama. | Lolos | 8 Des 2026, [Journey 2.4–2.5](guided-journey/journey-2-stock-correction.md) dan tes browser `node scripts/journeys-check.mjs --repack-chain`. Tipe dan alasan tampil di detail serta riwayat. Journey 2.3 menampilkan **3 pcs rusak dari 6 pcs** di [Broken Product](inventory-stock/broken-product.md#desktop-verification--2026-12-08). Skenario replacement saat loading dan pencarian alasan tetap dilacak di [plan Adjustment](inventory-stock/adjustment.md). |
| INV-05, SYNC-07, SYNC-08 | Stock Out hanya menerima bundle yang sudah masuk stok. Web dan Mobile menunjukkan pengurangan pcs yang sama dan histori mencatat pelakunya. | Lolos | [Journey 1.7, 1.25–1.26](guided-journey/journey-1-order-to-delivery.md) dan [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs). Stock Out dengan DO mengikuti cakupan di bawah. |
| SYNC-10 | Satu Stock In menghasilkan satu catatan simulasi Production Output. Retry memakai catatan dan pergerakan stok yang sama. | Lolos | [Journey 1.21](guided-journey/journey-1-order-to-delivery.md) dan [tes retry idempotent](../../scripts/journey-1-acceptance-check.mjs). |

## Cakupan lanjutan

| Area | Keputusan |
|---|---|
| Integrasi BC dan perangkat fisik | Acceptance prototipe memakai BC mock dan alur scanner di browser. Koneksi BC, posting Production Output live, dan label fisik NIIMBOT dicatat di luar validasi prototipe. |
| INV-05 · DO dan picking list | BC adalah sumber DO/picking list. Milestone Stock Out prototipe memakai scan tanpa nomor DO. [Requirement INV-05](../../workflow/requirement.md#inv-05-do--picking-list--scan-out--verify--gap) |
| PRD-08 · Usulan tambahan | Recut/Repack print list dan kolom tambahan dari Excel masih berstatus usulan di plan. [Plan Cutting List](inventory-planning/cutting-list.md) |
| PRD-11, INV-07 | Perencanaan utilisasi lanjutan serta laporan produksi aktual, reject, dan raw material berstatus Later. [Requirement](../../workflow/requirement.md) |
| MD-10 | Pengaturan Panel Weight lokal dicabut karena katalog produk dan dry weight berasal dari BC. [Plan Product](master-data/product.md) |
