# Test FE Customer Complaint / Panel Replacement

- Diperbarui: 2026-10-11.
- Typecheck/build, quick smoke test, preview nama panjang, dan TC-19 aman berdasarkan laporan user.
- User menyetujui FE dilanjutkan ke main/QA; pengujian detail dilakukan QA/user sambil berjalan.
- Checkbox detail dicentang setelah diverifikasi; PASS umum tidak otomatis mencentang semua subkasus.
- Dummy sudah dihapus; tidak perlu regenerate SDK atau mengulang command tanpa perubahan kode.

## Persiapan

- Gunakan development/staging, bukan production.
- FE: `D:\Work\Nusantech\JoeGreen\QR\worktrees\fe-PL-300`.
- `VITE_API_URL` mengarah ke BE PL-300; endpoint dan permission harus siap.
- Internal: akun berpermission `reports.customer_complaint.read`; siapkan akun tanpa permission juga.
- RBAC BE aktif untuk test akses.
- Main menyediakan fixture: Panel/Accessories, lebih dari 10 claim items, semua status, kedua jenis claim, OrderItem diklaim dua kali, variasi Panel/UOM, dan claim dekat tengah malam.
- Fixture tidak tersedia: catat BLOCKED; jangan mengubah DB atau melakukan write ke BC sendiri.
- Buka DevTools > Network > Fetch/XHR, filter `customer-complaint`; cek Query String Parameters dan Response.
- Jangan bagikan token, password, atau data customer sensitif.

User menjalankan dev server dari worktree FE:

```powershell
Set-Location "D:\Work\Nusantech\JoeGreen\QR\worktrees\fe-PL-300"
yarn dev
```

- Gunakan URL dev server yang tercetak di terminal.
- `yarn typecheck` dan `yarn build` sudah dikonfirmasi lolos; ulangi hanya setelah kode berubah.

## Panduan QA

- Halaman: Reports > Customer Complaint / Panel Replacement, route `/reports/broken-products`.
- Filter global: Product dan Date Range.
- Filter reason: chip pada Product Listing by Type of Complaint; hanya memengaruhi ranking/detail.
- Daily/Weekly/Monthly: hanya memengaruhi Complaint Trend.
- Tabel: Detailed Reports; fixed 10 baris, panah/input nomor halaman, tanpa size selector.
- Tanggal memakai timezone browser; reload setelah timezone diubah.
- Bandingkan request dari klik kontrol dengan refetch otomatis saat window focus.
- Smoke test aman tidak berarti data BE/timezone/error sudah semuanya diverifikasi.

## Kasus Test

### TC-01 - Default Halaman

**Akun: Internal berizin. Status: PENDING.**

1. Login; buka halaman tanpa query parameter.
2. Cek menu, judul, filter, grouping, chip, dan pagination.

**Checklist:**
- [ ] Menu/judul benar; tidak ada banner/data dummy.
- [ ] Panel, Daily, All types, halaman 1.
- [ ] Date Range dari awal sampai akhir bulan kalender berjalan, bukan sampai hari ini.

### TC-02 - Permission

**Akun: Tanpa permission report. Status: PENDING.**

1. Login tanpa `reports.customer_complaint.read`; cek menu Reports.
2. Buka URL report langsung; amati Network.

**Checklist:**
- [ ] Menu report tidak muncul.
- [ ] URL langsung menuju `/403`; tidak ada request report.

### TC-03 - Kontrak Request

**Akun: Internal berizin. Status: PENDING.**

1. Buka report; cek GET summary, trend, top-products, details di Network.
2. Bandingkan parameter dengan kontrol yang terlihat.

**Checklist:**
- [ ] Empat request memakai dateFrom/dateTo/category/timezone yang sama.
- [ ] Granularity hanya trend; reasonCode hanya ranking/details; page hanya details.
- [ ] Tidak ada pageSize override atau request list Product Master dari report.

### TC-04 - KPI dan Grafik

**Akun: Internal berizin. Status: PENDING.**
**Fixture:** periode dengan count/status/reason yang diketahui.

1. Pilih Date Range fixture; cocokkan KPI dengan response summary dan data pembanding.
2. Cek donut, status bars, dan trend; buka tooltip grafik.

**Checklist:**
- [ ] Total = Approved + Rejected + Under Review + Cancelled.
- [ ] Donut count/persentase sesuai; reason count 0 tetap tampil.
- [ ] Status bars sesuai KPI; count terbesar memenuhi bar.
- [ ] Trend hijau memakai tanggal pengajuan claim yang kini APPROVED, bukan tanggal approval.

### TC-05 - Perhitungan Claim Item

**Akun: Internal berizin. Status: PENDING.**
**Fixture:** SUBMITTED, PHYSICAL_REPLACEMENT/CREDIT, OrderItem diklaim dua kali, claimQty berbeda dari approvedQty.

1. Pilih periode fixture; cocokkan summary/detail dengan data pembanding dari main.
2. Cek jumlah complaint dan quantity item yang diklaim.

**Checklist:**
- [ ] SUBMITTED tidak dihitung; kedua jenis claim masuk.
- [ ] Dua claim items pada OrderItem sama tetap dihitung dua kali.
- [ ] Quantity memakai claimQty, bukan approvedQty.

### TC-06 - Ranking dan Snapshot

**Akun: Internal berizin. Status: PENDING.**
**Fixture:** variasi panjang Panel, Accessories BAG/PC, field historis nullable.

1. Cek ranking/detail Panel; cocokkan dengan response.
2. Ganti Product ke Accessories; cek urutan quantity/UOM dan snapshot.

**Checklist:**
- [ ] Maksimal 10 produk; urutan dari BE, varian Panel tidak digabung.
- [ ] 10 BAG di atas 5 PC; produk dengan UOM historis berbeda tetap terpisah.
- [ ] Nama/kode/UOM memakai snapshot; kode/replacement null tampil `-`, tanpa crash.

### TC-07 - Ganti Product

**Akun: Internal berizin. Status: PENDING.**
**Fixture:** reason dengan lebih dari 10 detail jika tersedia.

1. Pilih reason; pindah detail ke halaman 2.
2. Ganti Product Panel ke Accessories, lalu kembali.

**Checklist:**
- [ ] Semua section mengikuti Product baru.
- [ ] Reason kembali All types; detail kembali halaman 1.
- [ ] Chip Accessories: Too Coarse, Not Sticky, Slow Setting, Others.

### TC-08 - Filter Reason

**Akun: Internal berizin. Status: PENDING.**

1. Scroll ke Product Listing; klik satu reason.
2. Cek data/request dan caption Detailed Reports; klik All types.

**Checklist:**
- [ ] Hanya ranking/details berubah; summary/trend tetap.
- [ ] Caption sesuai reason/category; detail kembali halaman 1.
- [ ] Klik chip tidak membuat scroll kembali ke atas.

### TC-09 - Grouping Trend

**Akun: Internal berizin. Status: PENDING.**

1. Klik Daily, Weekly, Monthly pada Complaint Trend.
2. Cek request, label tanggal, tooltip, dan periode tanpa complaint.

**Checklist:**
- [ ] Hanya trend berubah; Weekly mulai Senin; Monthly menampilkan bulan/tahun.
- [ ] Bucket tanpa data tetap 0; angka besar tidak terpotong sumbu Y.

### TC-10 - Date Range dan Clear

**Akun: Internal berizin. Status: PENDING.**

1. Pilih periode lain; cek semua section dan halaman detail.
2. Klik clear pada Date Range.

**Checklist:**
- [ ] Perubahan tanggal memperbarui semua section; detail kembali halaman 1.
- [ ] Clear mengembalikan bulan kalender penuh; bukan request tanpa batas.

### TC-11 - Validasi Tanggal

**Akun: Internal berizin. Status: PENDING.**

1. Pilih satu batas tanggal; coba batas kedua lebih dari 6 bulan.
2. Lewat URL, coba `dateFrom=2026-01-01&dateTo=2026-08-01`, tanggal terbalik, `2026-02-30`, dan tahun 9999.
3. Perbaiki kedua tanggal atau clear Date Range.

**Checklist:**
- [ ] Kalender membatasi rentang 6 bulan dan tahun supported 1001..9998.
- [ ] URL invalid menampilkan validasi/warning, bukan blank atau data lama/0 palsu.
- [ ] Tidak ada request report saat invalid; tanggal valid memulihkan report.

### TC-12 - Pagination

**Akun: Internal berizin. Status: PENDING.**
**Fixture:** lebih dari 10 detail.

1. Pilih periode fixture; aktifkan Slow 3G di Network.
2. Pindah halaman 2 lewat panah, lalu input nomor halaman; cek request dan tabel.
3. Kembalikan No throttling.

**Checklist:**
- [ ] Fixed 10 baris; hanya details dimuat; total sesuai BE.
- [ ] Tabel tetap terlihat di balik loading tengah, lalu baris diperbarui.
- [ ] Scroll tidak kembali ke atas; tidak ada size selector/label Rows per page kosong.

### TC-13 - URL dan History

**Akun: Internal berizin. Status: PENDING.**

1. Ubah Product, reason, tanggal, grouping, dan page.
2. Refresh, lalu gunakan Back/Forward browser.

**Checklist:**
- [ ] Kontrol/data sesuai URL setelah refresh dan Back/Forward.
- [ ] Filter berubah tidak memakai baris lama sebagai hasil filter baru.

### TC-14 - Timezone

**Akun: Internal berizin. Status: PENDING.**
**Fixture:** claim dekat tengah malam, misalnya `2026-09-30T16:30:00Z`.

1. Atur timezone browser/perangkat ke Asia/Singapore; reload; cek request/detail/trend.
2. Ulangi dengan Asia/Kuala_Lumpur dan Asia/Jakarta; reload setiap perubahan.
3. Filter satu hari sesuai tanggal lokal claim; cocokkan inclusion dengan main.

**Checklist:**
- [ ] Empat request memakai timezone browser; default bulan mengikutinya.
- [ ] Contoh fixture: SG/MY = 1 Okt; Jakarta = 30 Sep.
- [ ] Detail, filter, dan bucket trend sepakat; label periode tidak bergeser karena parsing UTC.

### TC-15 - Empty State

**Akun: Internal berizin. Status: PENDING.**

1. Pilih periode yang diketahui kosong.
2. Pilih periode berdata, lalu reason yang tidak punya hasil.

**Checklist:**
- [ ] Periode kosong: KPI 0, donut netral 0 cases, status 0, ranking/detail kosong.
- [ ] Reason kosong: hanya ranking/detail kosong; summary/trend tetap.
- [ ] Empty state bukan error; pagination tidak NaN.

### TC-16 - Loading

**Akun: Internal berizin. Status: PENDING.**

1. Aktifkan Slow 3G; reload sampai seluruh report selesai.
2. Ubah grouping, reason, dan page satu per satu; kembalikan No throttling.

**Checklist:**
- [ ] Awal satu spinner tengah report; berikutnya hanya bagian terkait.
- [ ] Spinner terpusat; indikator tidak menggeser konten atau muncul di kiri atas.

### TC-17 - Error dan Retry

**Akun: Internal berizin. Status: PENDING.**

1. Block request top-products di DevTools; ganti reason sampai error muncul.
2. Unblock tanpa refresh; klik Retry. Ulangi dengan summary lewat perubahan tanggal.
3. Jika main menyediakan response 503/403, cek pesan sesuai status; hapus semua blokir.

**Checklist:**
- [ ] Error bukan empty success; section independen tetap bisa dipakai setelah loading selesai.
- [ ] Retry memulihkan query terkait tanpa mengubah filter.
- [ ] Summary gagal: kartu 0 berlabel placeholder, pesan unavailable/Retry di bawahnya.
- [ ] Pesan tidak membocorkan stack trace; 503 bukan dianggap data kosong.

### TC-18 - Layout dan Teks Panjang

**Akun: Internal berizin. Status: PENDING untuk QA detail.**
**Catatan:** teks panjang dikonfirmasi aman oleh user pada 2026-10-11; dummy telah dihapus. Bagian layout lain tetap mengikuti hasil QA masing-masing.

1. Cek lebar 390px, 768px, dan desktop; buka/tutup sidebar.
2. Periksa summary, judul Card, donut/legend, chips, ranking, badge, dan tabel.
3. Cek fixture nama/kode panjang jika tersedia; scroll tabel, hover chart, amati Console.

**Checklist:**
- [ ] Tidak overlap/terpotong; summary 1/2/3/5 kolom sesuai ruang.
- [ ] Card sepasang sama tinggi; chips terpisah/bold; donut dan legend muat.
- [x] Nama/kode panjang membungkus dan tetap terbaca, tanpa overlap; dikonfirmasi user.
- [ ] Quantity dan badge tetap terbaca pada seluruh viewport yang diuji.
- [ ] Scroll horizontal hanya di tabel; chart/tooltip bekerja; Console tanpa error baru.

### TC-19 - Regresi Pagination Dashboard Lain

**Akun: Internal berizin. Status: PASS berdasarkan laporan user 2026-10-11.**

1. Buka Customer Activity atau Order Trend yang punya size selector.
2. Ubah jumlah baris dan halaman; cek label serta selector.

**Checklist:**
- [ ] Rows per page hanya tampil saat selector tersedia, tanpa label berulang.
- [ ] Selector/page tetap berfungsi; CSS shared tidak merusak report lain.

**Catatan:** PASS berasal dari konfirmasi umum user; bukti per subkasus belum dicatat.

## Hasil

### Checklist QA dan Handoff

- [x] User menyetujui FE dilanjutkan ke main/QA tanpa menunggu seluruh kasus detail.
- [ ] Lengkapi hasil TC-01..TC-18; fixture belum tersedia dicatat BLOCKED.
- [ ] Lengkapi environment, fixture, dan bukti untuk PASS yang dilaporkan.
- [ ] Main menyelesaikan review integrasi BE/FE dan menerima handoff.

| Tes | Status | Catatan |
|---|---|---|
| Typecheck | PASS | Dikonfirmasi user 2026-10-11 |
| Build | PASS | Dikonfirmasi user 2026-10-11 |
| Quick smoke test | PASS | Laporan user; bukan verifikasi seluruh TC |
| Preview nama panjang | PASS | Laporan user; dummy sudah dihapus |
| TC-01..TC-18 | PENDING | Catat hasil per TC/fixture; jangan tandai semuanya PASS dari smoke test |
| TC-18 - Teks panjang | PASS | Dikonfirmasi user 2026-10-11; subkasus layout lain belum otomatis PASS |
| TC-19 | PASS | Spot-check aman menurut user; rincian subkasus belum dilampirkan |

- Catat per TC: PASS/FAIL/BLOCKED/PENDING, environment, fixture, aktual/expected, screenshot/status HTTP.
- Checkbox detail diisi setelah setiap poin diamati.
- Typecheck/build dan browser test tidak dijalankan agent.
- Pengujian data BE, permission server, dan timezone membutuhkan koordinasi main/QA.
