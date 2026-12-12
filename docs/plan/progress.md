# Progress & acceptance prototipe JOE Green

Baseline verifikasi **8 Desember 2026** pada revisi `d2f9006`. Acuan acceptance berasal dari [requirement](../../workflow/requirement.md). Detail implementasi dan jumlah task ada di [Implementation monitor](README.md#implementation-monitor).

Pembaruan **8 Desember 2026** pada revisi `6831bc0` mencatat hasil uji browser Order Replacement Journey 1.28–1.31.

Cakupan halaman ini adalah prototipe Web dan Mobile. Data staging dan BC Production menjadi referensi sampel. Konfirmasi order, Production Output, dan retry BC berjalan sebagai simulasi lokal. [Cakupan Journey 1](guided-journey/journey-1-order-to-delivery.md#acceptance-coverage)

## Prioritas berikutnya

| Urutan | Requirement | Selesai ketika |
|---|---|---|
| 1 | SYNC-01.4, SYNC-03.4 | **Lolos 11 Des 2026.** Pembuatan Production Plan hanya di Web; tombol dan route mobile dicabut, `#/planning/new` kembali ke Planning. Plan web PP-20261218-008 dibuka dari Mobile Planning, lembar cetak memuat bundle yang sama, dan bundle itu menyelesaikan Stock In. Bukti: `scripts/mobile-acceptance-check.mjs`. |
| 2 | SYNC-08.4 | **Lolos 11 Des 2026.** Layar **Stock History** pribadi dari Home: Stock In 4 pcs dan Stock Out 3 pcs tampil dengan deskripsi panel, panjang mm, tanggal dan jam; bertahan setelah reload; akun kedua di profil yang sama tidak melihat transaksi Admin; scan gagal tidak membuat baris. Bukti: `scripts/mobile-acceptance-check.mjs`. |
| 3 | SYNC-04.4 | **Lolos 11 Des 2026.** QR hasil Repacking (RPK-2612-0001) dan Recutting (RPK-2612-0002) tampil di detail Adjustment masing-masing dan diterima Stock In; QR sumber INVALID ditolak. Bukti: `scripts/mobile-acceptance-check.mjs` dan `scripts/journeys-check.mjs --repack-chain`. |
| 4 | SYNC-01.5 | **Lolos 11 Des 2026.** Mobile Planning memakai chip status Stock In satu baris, filter Date / Yard / Shift dari data plan, baris "n plan · n bundles", tombol **Print QR labels** di kartu, dan **Clear filters** pada hasil kosong. Date 31/12/2026 + Yard M2 → PP-20261230-010 (1 plan · 20 bundles); Shift Day → 0 plan dengan alasan. Bukti: `scripts/mobile-acceptance-check.mjs`. |
| 5 | SYNC-04.5 | **Lolos 11 Des 2026.** Scissors per baris Stock In membuka dialog "Adjust this bundle?", mengeluarkan bundle ke draft `adjustment-stock-in` (D4), banner konteks, Save kembali ke scanner dengan tautan **Print new QR**, lalu Confirm Stock In selesai 1 bundle tanpa baris gagal. Bukti: `scripts/mobile-acceptance-check.mjs`. |
| 6 | SYNC-08.5 | **Lolos 11 Des 2026.** Stock History punya chip Today (default) / Yesterday / Last 7 days / All, From–To, ringkasan "n transactions · Stock In n pcs · Stock Out n pcs", dan filter di `listStockHistory`; pergerakan kemarin disembunyikan Today dan tampil di Yesterday dan Last 7 days. Bukti: `scripts/mobile-acceptance-check.mjs`. |
| 7 | SYNC-08.6 | **Lolos 11 Des 2026.** Home menampilkan tile Stock In / Stock Out selebar layar dan **Recent activity** 3 entri terakhir dari histori pribadi; entri pertama sama dengan baris pertama Stock History. Bukti: `scripts/mobile-acceptance-check.mjs`. |

## Handoff implementasi redesign Mobile Scanner (Penpot, 11 Des 2026)

Tujuan: menerapkan desain Penpot "Redesign Mobile Scanner" ke prototipe `mobile/`, termasuk empat task terbuka
SYNC-01.5, SYNC-04.5, SYNC-08.5 dan SYNC-08.6. Desain selesai dan diaudit 11 Des 2026; ringkasan per langkah di
[jurnal 11 Des](../../journal/2026-12-11.md) bagian "Mobile scanner redesign in Penpot".

**Sumber desain.** File Penpot "New File 1", halaman "Page 1"
([buka](https://penpot.optim.us.ci/#/workspace?team-id=6c030e6b-cac2-81ff-8009-14840dfc7cbc&file-id=6c030e6b-cac2-81ff-8009-148664f62f1f&page-id=6c030e6b-cac2-81ff-8009-148664f662ae)).
35 papan 390×844; nama papan diawali nomor (`06 ·`, `06c ·`, ...). Papan `00 · Catatan Redesign` berisi ringkasan.
Prototipe klik dimulai dari Login. Tanpa akses Penpot, spesifikasi di bawah cukup; teks layar diambil dari `mobile/`
kecuali yang ditandai **(usulan desain)**.

**Aturan kerja.**
- Checkout `main` di `/home/dy/code/joegreen-html`. Mulai dengan `git status --short`. Worktree memuat perubahan lokal
  yang bukan milik task ini (Order Replacement, Self Collection, staging data, `mobile/` yang belum dikomit). Jangan
  di-revert; batasi diff pada `mobile/`, `js/api/*` yang dipakai mobile, dan `scripts/mobile-acceptance-check.mjs`.
- Baca [AGENTS.md](../../AGENTS.md), [DESIGN.md](../../DESIGN.md), requirement SYNC-01, SYNC-04, SYNC-05, SYNC-08,
  INV-01, INV-02, INV-04, INV-05 di [requirement](../../workflow/requirement.md).
- Data mock tetap dari sumber nyata (`mobile/data.js`, `js/mock/*`). Jangan menambah status, role atau aturan.
- Pertahankan selector tour yang dipakai `js/tour/*`: `mobile-stock-in`, `mobile-stock-out`, `mobile-scan-code`,
  `mobile-scan-add`, `mobile-scan-review`, `mobile-stock-confirm`, `mobile-receipt-done`, `mobile-plan-<id>`,
  `mobile-plan-search`, `mobile-adjustment-*` (add, add-row-0, field-0-0-length/qty/pcs, reason-0, save, qr,
  qr-results, `<id>`), `mobile-alert-0/1`, `mobile-back`, `mobile-tab-*`.
- Komit atau push hanya bila diminta.

### Keputusan sebelum mulai

**Diputuskan 11 Des 2026 (user): keempatnya disetujui sesuai kolom kanan.** Tidak perlu bertanya lagi.

| ID | Pertanyaan | Keputusan |
|---|---|---|
| D1 | Plan Detail menampilkan progress Stock Out? Desain hanya Stock In; SYNC-07/SYNC-08 meminta progress planned, stocked in, stocked out, invalid sama di web dan app. | ~~Tambah baris Stock Out di bawah Stock In.~~ Dibatalkan pengguna 12 Des 2026 agar sesuai papan 07. Hanya tampilkan progres Stock In. |
| D2 | Label alasan ubah jumlah: "Reason for adjustment" (sekarang) atau "Reason for quantity change" (usulan desain)? Label ada di `js/components/bundle-quantity-editor.js`, dipakai juga oleh web `inventory-movement-modal.js`. | Ganti hanya pada mode mobile (`mobile` flag yang sudah ada di komponen), web tetap. |
| D3 | Flag jenis per baris hasil adjustment (Repacking / Recutting / Crushing) menggantikan chip "New Length" **(usulan desain)**. | Terapkan; aturan sama dengan `classification` di `js/api/adjustments.js`. |
| D4 | Adjust dari Stock In saat draft tab Adjustment sudah berisi bundle. | Pakai kunci draft terpisah `adjustment-stock-in`, draft tab Adjustment tidak disentuh. |

### Urutan pengerjaan

Setiap langkah: kode, lalu cek di 390 px, lalu tambahkan langkah uji di `scripts/mobile-acceptance-check.mjs` bila
ada "Selesai jika".

1. **Baris scan ringkas dan bernomor (papan 06, 06b, 12).** Tambah `bundleRow(b, n, { adjust })` di `mobile/ui.js`
   (satu baris: nomor urut, kode bundle, "Packing: <packingInstruction>" tebal untuk Stock In, item code, pcs, tombol
   hapus). `bundleItemCard` tetap untuk tempat lain. `mobile/screens/scanner.js` memakai `bundleRow` untuk ketiga flow,
   nomor terbaru di atas, pil "n / 100 scanned" di header, dan baris total "n bundles · n pcs" di atas tombol Review.
   Selesai jika: 37 bundle tampil tanpa kartu tinggi dan total pcs sama dengan jumlah `piecesCount`.
2. **SYNC-04.5 Adjust dari daftar Stock In (06, 06c, 09b, 06d).** Tombol gunting hanya di flow `stock-in` dan bila
   `ctx.can("inventory.repacking.create")`. Dialog "Adjust this bundle?" dengan tombol Cancel / Adjust
   **(teks dialog usulan desain)**. Adjust: keluarkan bundle dari draft `stock-in`, simpan ke draft D4, buka
   `/adjustment/create?from=stock-in`. Di `adjustment-create.js`: dengan `from=stock-in` tampilkan banner "From Stock
   In. Save returns you to the scanner with the other n bundle." **(usulan desain)**, back ke `/stock-in`, setelah Save
   `ctx.leave("/stock-in")` dan toast sukses dengan tautan "Print new QR" ke `/adjustment/<id>` (`createAdjustment`
   sudah mengembalikan id). Tanpa `from`, perilaku tab Adjustment tidak berubah. Task:
   [SYNC-04.5](inventory-stock/adjustment.md). Selesai jika: kalimat "Done when" task itu lolos lewat UI.
3. **Review Stock In ringkas (08).** `mobile/screens/review.js`: kartu total gelap (Total Bundles, Total Planned,
   Total Packed); Summary Breakdown per item + BC order + line dengan "Packing: ..."; daftar bundle memakai
   `bundleRow` dengan "Planned n pcs · packed n pcs" (kuning bila berbeda) dan tautan "Change quantity" yang membuka
   editor jumlah yang ada (`bundleQuantityEditor`) hanya untuk bundle itu. Tidak ada aksi Adjust di Review. Label alasan
   sesuai D2. Stock Out (13) tanpa Planned/Change quantity dan tanpa field BC. Selesai jika: uji SYNC-08.4 yang ada
   (4 → 3 pcs + alasan) tetap lolos.
4. **Struk dan scan ditolak (08d, 08e, 08f, 06e, 14).** Sudah ada di `review.js` `receipt()` dan dialog Invalid
   Status di `scanner.js`. Samakan tampilan: kotak hasil berwarna (hijau / kuning / merah), tiga angka
   Total-Completed-Failed, daftar bernomor, alasan gagal di bawah baris. Teks tidak berubah.
5. **Home (02, 02b, 02c, 02d) dan SYNC-08.6.** `mobile/screens/home.js`: tile Stock In dan Stock Out selebar layar,
   ditumpuk, sesuai izin (sudah ada). Bagian "Recent activity": 3 entri terbaru dari `listStockHistory(session.user)`
   (ikon jenis, "Stock In · 2,800 mm", deskripsi panel, tanggal-jam, pcs), tautan "Stock History", keadaan kosong
   memakai teks yang sudah ada di Stock History. Tanpa izin stok: kartu "No active scanner permissions assigned."
   (sudah ada). Task: [SYNC-08.6](inventory-stock/inventory-management.md). Selesai jika: kalimat "Done when" lolos.
6. **SYNC-08.5 filter tanggal Stock History (11, 11b).** `mobile/screens/stock-history.js`: chip Today (default),
   Yesterday, Last 7 days, All; From–To (`<input type="date">`); baris ringkas "n transactions · Stock In n pcs · Stock
   Out n pcs". Filter di `listStockHistory` (tambah `{ from, to }`), bukan di halaman. Kosong: teks yang ada. Simpan
   filter di query hash seperti Planning. Task: [SYNC-08.5](inventory-stock/inventory-management.md). Perhatikan aturan
   DESIGN.md "default filters useful": jika data mock membuat Today selalu kosong, laporkan ke user, jangan ubah default.
7. **SYNC-01.5 filter Planning (03, 03b).** `mobile/screens/planning.js`: status Stock In menjadi chip satu baris
   (ganti sheet); select Date (production due date), Yard, Shift; baris "n plan · n bundles"; kosong dengan tombol
   "Clear filters" **(usulan desain)**. Tambah `dueDate`, `yard`, `shift` di `listBatches` (`mobile/data.js`), opsi
   dari data plan, bukan daftar tetap. Kartu plan: tombol "Print QR labels" ke detail. Task:
   [SYNC-01.5](inventory-planning/production-plan-report.md). Selesai jika: kalimat "Done when" lolos.
8. **Plan Detail (07, 07b, 07c).** `mobile/screens/batch.js`: ringkasan Lanes / Bundles / Pieces, progress Stock In
   (D1 direvisi 12 Des 2026), tabel lane (lane, produk, panjang · packing instruction, bundles, in) yang bisa dibuka ke kartu QR; tombol
   utama "Print to NIIMBOT · n labels", lalu Print / Download / Share. Mode pilih tetap per kartu QR seperti sekarang
   (centang per lane di papan 07b adalah usulan desain; jangan dikerjakan tanpa persetujuan). Sheet NIIMBOT yang ada
   tetap dipakai.
9. **Create Adjustment (09, 09c, 09d, 09e, 04b, 04c).** `adjustment-create.js`: flag jenis per baris hasil (D3), lainnya
   sudah ada (Add New Bundle, hapus baris, Crushing only, kolom Reason, dialog Confirm Adjustment). Daftar kosong 04b dan
   scan sumber 04c sudah ada; cek tampilan saja.

### Verifikasi dan pencatatan

Server di port 5599 dari root repo (`python3 -m http.server 5599` bila belum jalan).

```bash
node scripts/check-modules.mjs --complete
node scripts/inventory-check.mjs
node scripts/smoke.mjs
JG_BASE_URL=http://127.0.0.1:5599/ node scripts/mobile-acceptance-check.mjs
JG_BASE_URL=http://127.0.0.1:5599/ node scripts/access-check.mjs
JG_BASE_URL=http://127.0.0.1:5599/ node scripts/journeys-check.mjs --repack-chain
git diff --check
```

- Bandingkan tiap layar 390 px dengan papan Penpot yang sama nomornya; lihat juga 1440×900.
- Centang task SYNC-01.5, SYNC-04.5, SYNC-08.5, SYNC-08.6 dengan tanggal dan bukti; tambah baris di tabel "Prioritas
  berikutnya"; catat di jurnal hari itu. Keputusan D1–D4 yang mengubah requirement dicatat di
  `workflow/requirement.md` dan `requirement-changes.md`.
- Bila sebuah cek gagal karena markup baru, perbaiki cek dan sebutkan; jangan kembalikan desain.

**Di luar cakupan:** backend nyata, uji NIIMBOT fisik, cetak ulang label setelah ubah jumlah (pertanyaan terbuka,
belum ke klien), alur Stock Out terkait DO (INV-05).

## Hasil implementasi redesign Mobile Scanner — 11 Desember 2026

**Selesai 11 Desember 2026.** Kesembilan langkah handoff dikerjakan di checkout `main` yang sama; perubahan lokal
Order Replacement, Self Collection dan staging data tidak disentuh. Diff: `mobile/` (UI, layar, data),
`js/components/bundle-quantity-editor.js` (D2), satu langkah tour, dan `scripts/mobile-acceptance-check.mjs`.

| Keputusan / langkah | Hasil dan bukti |
|---|---|
| D1 Stock Out di Plan Detail | ~~Baris baca-saja Stock Out n/n di bawah Stock In.~~ Dibatalkan 12 Des 2026 sesuai papan 07. |
| D2 label alasan | Mobile memakai "Reason for quantity change"; web tetap "Reason for adjustment" (`bundle-quantity-editor.js`, flag `mobile`). |
| D3 flag hasil adjustment | Baris hasil menampilkan Repacking / Recutting (aturan yang sama dengan `classification` di `js/api/adjustments.js`); Crushing tetap lewat keadaan "Crushing only". Bukti: acceptance Repacking dan Recutting. |
| D4 draft Adjust dari Stock In | Draft terpisah `adjustment-stock-in`; draft tab Adjustment tidak disentuh. Bukti: acceptance SYNC-04.5. |
| 1 Baris scan ringkas | `bundleRow` di `mobile/ui.js`: nomor (terbaru di atas), kode, "Packing: ..." untuk Stock In, item code, pcs, hapus dan (Stock In) scissors; pil "n / 100 scanned" di header; total "n bundles · n pcs" di atas Review. PP-20261218-008: 37 baris, 156 pcs, tertinggi 91 px. |
| 2–3 Review | Kartu total gelap (Total Bundles / Total Planned / Total Packed), Summary Breakdown dengan packing instruction, baris bundle dengan "Planned n pcs · packed n pcs" (kuning bila beda) dan **Change quantity** per bundle. Stock Out tanpa Planned, packing, BC dan tanpa Adjust. |
| 4 Struk dan scan ditolak | Kotak hasil berwarna, tiga angka Total / Completed / Failed untuk kedua flow, daftar bernomor, alasan gagal di bawah baris; dialog scan memakai kotak merah / kuning / hijau. Teks tidak berubah. |
| 5–6 Home dan Stock History | Lihat SYNC-08.6 dan SYNC-08.5 di tabel di atas. |
| 7 Planning | Lihat SYNC-01.5 di tabel di atas. |
| 8 Plan Detail | Ringkasan Lanes / Bundles / Pieces, progress Stock In (Stock Out dihapus 12 Des 2026), tabel lane (lane, produk, panjang · packing, bundles, in) yang menggulir ke kartu QR lane itu, tombol utama **Print to NIIMBOT · n labels**, lalu Print / Download / Share; field BC di **More details**. Mode pilih tetap per kartu QR; sheet NIIMBOT tidak berubah. |
| 9 Create Adjustment | Flag jenis per baris hasil; daftar kosong, scan sumber, Add New Bundle, Crushing dan dialog Confirm yang ada tetap dipakai. |

Perintah verifikasi (11 Des 2026, port 5599): `node scripts/check-modules.mjs --complete` PASS; `node scripts/inventory-check.mjs`
PASS; `node scripts/smoke.mjs` PASS (exit 0); `JG_BASE_URL=http://127.0.0.1:5599/ node scripts/mobile-acceptance-check.mjs`
PASS (termasuk SYNC-01.5, langkah 1 dan 8 handoff, SYNC-04.5, SYNC-08.5, SYNC-08.6); `access-check.mjs` PASS (1440×900);
`journeys-check.mjs --repack-chain` PASS; `journeys-check.mjs 1.18 1.19` PASS (langkah **Change quantity** baru);
`git diff --check` PASS. Tampilan diperiksa 390 px (Home, Planning, Plan Detail, scanner, Review, struk, dialog scan,
Stock History, Create Adjustment) dan 1440×900 (Home dan scanner di dalam frame ponsel).

**Catatan.** (a) Filter Stock History default **Today** mengikuti keputusan desain; data seed untuk akun login tidak
memuat movement, jadi Today kosong sebelum scan pertama — bukan filter yang salah, dan default tidak diubah.
(b) Markup Review yang baru menyembunyikan editor jumlah di balik **Change quantity**, jadi satu langkah tour
(1.18/1.19, `js/tour/order-to-delivery-scenarios.js`) ditambahkan untuk membukanya; selector tour mobile yang dilindungi
tidak berubah. (c) Belum dirilis: belum ada commit/push dari sesi ini dan uji NIIMBOT fisik di luar cakupan.

## Handoff lanjutan Mobile Prototype

Kerjakan di checkout `main` yang ada di `/home/dy/code/joegreen-html`. Mulai dengan `git status --short` dan pertahankan perubahan lokal Order Replacement dan Self Collection. Empat alur awal lulus pengujian prototipe lokal pada 11 Desember 2026. Versi live `f6c3d7f` masih memuat Mobile lama. Gunakan server yang sudah berjalan di port **5500**. [Aturan repo](../../AGENTS.md) · [Requirement](../../workflow/requirement.md) · [Tes acceptance Mobile](../../scripts/mobile-acceptance-check.mjs)

1. **Terapkan izin Planning pada tautan langsung (INV-06, SYNC-01.4).** Pakai pemeriksaan izin yang sama untuk tab Planning, daftar, dan detail sebelum membuka tampilan. Daftar dan detail memerlukan `inventory.qr_batch.read`. Aksi **Print** mengikuti `inventory.qr_batch.print`. Tautan lama `#/planning/new` membawa pembaca ke Planning dan pengguna lain ke Home atau Login sesuai sesi. **Lolos** jika Admin dan Loading Team bisa membuka plan Web yang sudah diproses. Akun tanpa izin baca diarahkan keluar dari daftar dan detail. Akun yang hanya bisa baca tetap bisa membuka plan tanpa aksi Print. [Router Mobile](../../mobile/app.js) · [Izin bersama](../../js/auth.js) · [Detail Planning](../../mobile/screens/batch.js)
2. **Ikat Stock History ke akun aktif (SYNC-08.4).** Terapkan izin yang sama pada link Home dan route History. Pengguna perlu izin Stock In atau Stock Out. Ambil identitas dari sesi aktif di pembaca histori dan cocokkan dengan aktor pada movement. **Lolos** jika dua akun berbeda sama-sama mencatat transaksi dalam satu profil browser dan masing-masing hanya melihat miliknya. Uji satu scan dengan qty yang disesuaikan. Cocokkan qty yang tampil dengan movement tersimpan setelah reload, beserta deskripsi, panjang, tanggal, dan jam. Scan gagal tidak menambah catatan. [Home Mobile](../../mobile/screens/home.js) · [Data dan sesi Mobile](../../mobile/data.js) · [Stock History](../../mobile/screens/stock-history.js)
3. **Lengkapi acceptance QR dari antarmuka (SYNC-03.4, SYNC-04.4).** Tambahkan cek pada tes Mobile untuk membuka kartu plan dari Planning dan menekan **Print**. Periksa kode, gambar QR, dan pcs pada lembar yang dikirim ke browser print, lalu Stock In bundle yang sama. Untuk Repacking dan Recutting, gunakan flow Mobile yang sudah ada dan cocokkan kode, panjang, serta pcs QR baru di detail Adjustment. **Lolos** jika QR hasil kedua flow masuk stok dan QR sumber ditolak. Catat langkah yang diuji lewat antarmuka dan lewat API mock. [Tes acceptance Mobile](../../scripts/mobile-acceptance-check.mjs) · [Detail Adjustment](../../mobile/screens/adjustment-detail.js)
4. **Verifikasi dan siapkan rilis Mobile.** Jalankan perintah di bawah dan periksa tampilan pada 390 px serta 1440×900. Catat hasil dan revisi di progress serta jurnal. Batasi commit rilis pada perubahan Mobile dan bukti acceptance yang terkait. Saat rilis diminta, cek job GitLab **build** dan **pages**, lalu buka `/mobile/` di profil baru dan verifikasi tautan pembuatan plan yang lama, akses Planning, aksi Print, dan Stock History di domain. **Lolos rilis** ketika perilaku Mobile yang baru terlihat di domain dan job Pages untuk revisi itu sukses. [GitLab CI](../../.gitlab-ci.yml)
5. **Catat uji NIIMBOT fisik sebagai validasi perangkat.** Bila perangkat dan build native tersedia, cetak satu label dari Mobile Planning, pindai label fisiknya, dan cocokkan kode bundle serta pcs. Catat model, build, dan hasil uji. Simulasi printer browser dihitung sebagai bukti prototipe. Status perangkat dicatat terpisah dari rilis GitLab Pages. [Cakupan prototipe](#cakupan-lanjutan)

```bash
node scripts/check-modules.mjs --complete
node scripts/inventory-check.mjs
JG_BASE_URL=http://127.0.0.1:5500/ node scripts/mobile-acceptance-check.mjs
JG_BASE_URL=http://127.0.0.1:5500/ node scripts/access-check.mjs
JG_BASE_URL=http://127.0.0.1:5500/ node scripts/journeys-check.mjs --repack-chain
git diff --check
```

## Hasil handoff lanjutan Mobile Prototype — 11 Desember 2026

Dikerjakan di checkout `main` (`f6c3d7f`) di atas perubahan lokal yang sudah ada; perubahan lokal Order Replacement dan Self Collection tidak disentuh. Server lokal: port 5500. Bukti: `scripts/mobile-acceptance-check.mjs` (satu profil Chrome, 390 px), `scripts/access-check.mjs` (1440×900), dan screenshot `/tmp/mobile-stock-history-admin.png` + `/tmp/mobile-stock-history-second.png`.

| Kriteria | Hasil | Bukti (UI vs API mock) |
|---|---|---|
| INV-06 / SYNC-01.4 guard tautan langsung | **Lolos.** Deep link `#/planning`, `#/planning/:id`, dan `#/stock-history` memakai pemeriksaan yang sama dengan tab/link (`hasPermission` di `js/auth.js`, route guard di `mobile/app.js`). Tanpa izin baca → Home; tanpa izin stok → Stock History ditolak; signed-out → Login. Akun read-only (mock-only: sesi Admin dipangkas ke `inventory.qr_batch.read`) membuka detail tanpa aksi Print/NIIMBOT/Download. | UI: Production Team staging (hanya `stock_in`) diarahkan keluar dari daftar + detail Planning tetapi tetap bisa Stock History; Admin & Loading Team melihat 13 plan Web; `#/planning/new` → Planning. |
| SYNC-03.4 cetak QR dari Mobile | **Lolos.** Kartu plan Web dibuka dari Planning, **Print** ditekan; lembar ke browser print memuat kode `PP-20261218-008-B13`, gambar QR (SVG), dan `4 PCS`; bundle yang sama diterima Stock In. | UI penuh untuk buka kartu, klik Print, inspeksi sheet di iframe print, dan Stock In. API mock hanya melokasikan kandidat bundle. |
| SYNC-08.4 Stock History pribadi + qty scan | **Lolos.** Admin Stock In dengan qty disesuaikan (4 → 3 pcs + alasan) dan Stock Out; histori tampil 3 pcs hasil edit dengan deskripsi panel, 2.800 mm, tanggal dan jam; tetap tampil setelah reload; scan gagal (bundle sudah stok) tidak menambah baris. Akun kedua (Loading Team) dalam profil yang sama tidak melihat baris Admin, mencatat Stock In sendiri (`PP-20261218-008-B14`, 4 pcs), dan hanya melihat miliknya; kembali ke Admin tetap terpisah. | UI penuh (scanner, editor qty, review, Stock History). Cross-check: `listStockHistory(session.user)` cocok dengan movement tersimpan. |
| SYNC-04.4 QR hasil Adjustment | **Lolos.** Repacking via UI penuh (`PP-20261218-008-B1` → `RPK-2612-0001-1-3000-B1`, 3.000 mm, 5 pcs) dan Recutting via UI penuh (`PP-20261218-008-B2` → `RPK-2612-0002-1-2000-B1`, 2.000 mm, 1 pc); keduanya tampil di **Bundle QR Codes** detail Adjustment dan diterima Stock In. QR sumber `PP-20261218-008-B1` (INVALID) ditolak (`Invalid Status`). | UI penuh untuk scan sumber, buat konfigurasi, simpan, buka detail, dan Stock In hasil. API mock hanya locator + cross-check `generatedBundles` tersimpan. |

Perintah verifikasi (11 Des 2026, port 5500): `node scripts/check-modules.mjs --complete` PASS; `node scripts/inventory-check.mjs` PASS; `JG_BASE_URL=http://127.0.0.1:5500/ node scripts/mobile-acceptance-check.mjs` PASS; `JG_BASE_URL=http://127.0.0.1:5500/ node scripts/access-check.mjs` PASS (1440×900); `JG_BASE_URL=http://127.0.0.1:5500/ node scripts/journeys-check.mjs --repack-chain` PASS; `git diff --check` PASS. Tampilan 390 px diperiksa dari screenshot (Admin: Stock Out 3 pcs 3.000 mm + Stock In 3 pcs 2.800 mm lengkap tanggal/jam; akun kedua: hanya 1 baris miliknya).

**Status rilis: belum dirilis.** Perubahan sesi ini terbatas pada `mobile/app.js` (guard izin) dan `scripts/mobile-acceptance-check.mjs` (acceptance lewat UI); belum dikomit/dipush, job GitLab **build**/**pages** dan domain `/mobile/` untuk revisi baru **belum terverifikasi** dari sesi ini (versi live masih mobile lama di `f6c3d7f`). Uji fisik NIIMBOT **belum dilakukan** (tidak ada perangkat/build native di sesi ini); simulasi printer browser dihitung sebagai bukti prototipe dan status perangkat dicatat terpisah dari rilis GitLab Pages.

## Handoff implementasi mobile

**Selesai 11 Desember 2026** — keempat task (SYNC-01.4, SYNC-03.4, SYNC-08.4, SYNC-04.4) terimplementasi dan
terverifikasi; bukti per task ada di tabel "Prioritas berikutnya" di atas dan di `scripts/mobile-acceptance-check.mjs`.
Rincian handoff di bawah dipertahankan sebagai catatan pengerjaan.

Satu agen mengerjakan keempat task di checkout `main` yang sama, `/home/dy/code/joegreen-html`. Mulai dengan `git branch --show-current` dan `git status --short`. Worktree sudah memuat penyelarasan requirement, tampilan deskripsi produk di Mobile Planning, dan perubahan Order Replacement. Pertahankan perubahan itu dan batasi diff implementasi pada prototipe mobile beserta API mock yang dipakai bersama.

Baca aturan repo dan desain, lalu pakai bagian Web ↔ Mobile sebagai acuan acceptance. Keputusan 11 Desember menetapkan pembuatan plan di Web, akses dan cetak QR plan di Mobile, QR baru di detail Adjustment, dan histori transaksi pribadi. [AGENTS.md](../../AGENTS.md) · [DESIGN.md](../../DESIGN.md) · [Requirement](../../workflow/requirement.md) · [Feedback WhatsApp](../../workflow/feedback/wa-feedback%232.md)

### Urutan pengerjaan

1. **SYNC-01.4 · Pembuatan Production Plan hanya di Web.** Hilangkan tombol **Create Production Plan** dari Mobile Planning dan lepaskan route pembuatannya di `mobile/app.js`. Tangani hash lama `#/planning/new` agar kembali ke Planning untuk pengguna yang punya akses. Uji Admin dan Warehouse dari menu dan hash langsung. Pertahankan pencarian deskripsi produk, daftar dan detail plan Web yang sudah di-process, serta izin baca dan cetak yang berlaku. [Router mobile](../../mobile/app.js) · [Planning mobile](../../mobile/screens/planning.js) · [Task Production Plan Report](inventory-planning/production-plan-report.md#sync-01-one-qr-source-the-web-plan--change)
2. **SYNC-03.4 · Cetak QR plan dari Mobile.** Buka plan Web yang telah di-process dari Mobile Planning. Jalankan aksi **Print** yang ada di detail bundle dan periksa bahwa PDF memuat QR untuk bundle yang sama. Pindai kode tersebut melalui Mobile Stock In dan cocokkan hasilnya dengan bundle dan pcs di Web. Gunakan simulasi browser untuk acceptance cetak prototipe. [Detail batch mobile](../../mobile/screens/batch.js) · [Task cetak QR](inventory-planning/production-plan-report.md#sync-03-same-label-on-web-and-app--verify)
3. **SYNC-08.4 · Histori Stock In dan Stock Out pribadi.** Tambahkan satu layar **Stock History** dengan akses dari Home dekat aksi Stock In dan Stock Out. Tampilkan transaksi terbaru di atas, dengan jenis transaksi, deskripsi panel, panjang dalam mm, qty yang benar-benar tercatat dalam pcs, serta tanggal dan jam transaksi. Sediakan keadaan kosong. Di lapisan API mock, baca catatan pergerakan bersama yang sudah dipersist dan cocokkan `CreatedByAccount.id` dengan identitas sesi mobile, termasuk saat login sebagai Admin. Web Scan Report memakai sesi dan izin sendiri, jadi gunakan kembali data serta proyeksi itemnya dengan pemeriksaan identitas mobile. Ambil `qty` dan `createdAt` dari movement, lalu cari `ProductMaster.name` dan `lengthMm` melalui `ItemId`. Verifikasi dengan dua akun mobile yang berbeda dalam profil browser yang sama. Transaksi sukses harus tetap tampil setelah reload dengan qty hasil penyesuaian saat scan. Setiap akun hanya melihat transaksinya sendiri. Scan yang gagal dan draft tidak menghasilkan baris. [Home mobile](../../mobile/screens/home.js) · [Sesi dan API mobile](../../mobile/data.js) · [API stok](../../js/api/stock.js) · [Task Inventory Management](inventory-stock/inventory-management.md#sync-08-one-live-stock-and-one-history--change)
4. **SYNC-04.4 · QR hasil Adjustment.** Pakai bagian **Bundle QR Codes** di detail Adjustment. Uji Repacking dan Recutting secara terpisah. Dari detail transaksi, buka QR baru, cocokkan identitas bundle serta panjang dan qty hasil, lalu pindai QR baru ke Stock In. Pastikan QR sumber yang sudah invalid ditolak. Perbaiki alur atau tampilan jika salah satu hasil gagal. [Detail Adjustment mobile](../../mobile/screens/adjustment-detail.js) · [Task Adjustment](inventory-stock/adjustment.md#sync-04-adjustment-works-on-plan-bundles--gap)

### Verifikasi dan pencatatan

Gunakan server di port 5599 dari root repo. Jika belum berjalan, jalankan `python3 -m http.server 5599`. Cek tampilan ponsel pada lebar 390 px dan lihat kembali di browser 1440×900 sesuai aturan repo. Tes yang sudah tersedia bisa dijalankan dengan perintah berikut.

```bash
node scripts/check-modules.mjs --complete
node scripts/inventory-check.mjs
JG_BASE_URL=http://127.0.0.1:5599/ node scripts/access-check.mjs
JG_BASE_URL=http://127.0.0.1:5599/ node scripts/journeys-check.mjs --repack-chain
JG_BASE_URL=http://127.0.0.1:5599/ node scripts/smoke.mjs /planning --mobile --width=390
git diff --check
```

Jalankan skenario acceptance per task di atas. Repack chain memberi bukti untuk Repacking. Catat bukti Recutting, cetak PDF, dan pemisahan histori dua akun secara eksplisit. Setelah tiap task terverifikasi, tandai checkbox di plan asalnya, catat hasil di halaman ini dan jurnal hari pengerjaan, lalu jalankan `node scripts/plan-progress.mjs` untuk menyegarkan monitor. Serahkan hasil implementasi di checkout `main` yang sama beserta status tiap kriteria.

## Cara membaca status

- **Lolos** berarti hasil pada baris tersebut sudah diverifikasi di prototipe. Bukti API, browser, atau PDF dicantumkan pada barisnya.
- **Sebagian** berarti ada hasil yang sudah terbukti dan ada langkah yang masih terbuka. **Perlu cek** berarti pengujian untuk hasil tersebut belum tercatat. **Ditunda** mengikuti keputusan cakupan di requirement.
- Catat tanggal, revisi, skenario atau perintah tes, dan hasil aktual saat memperbarui status. Jika hasil berbeda, catat selisihnya di kolom tindak lanjut dan perbarui task sumber di [plan per menu](README.md#index).

## Master data dan akses

| Requirement | Acceptance criteria | Status | Bukti dan tindak lanjut |
|---|---|---|---|
| MD-01, MD-08 | Item yang dilewati tampil dengan alasan. Setelah aturan mapping diperbaiki, item bisa diimpor dan dipublikasikan. Pull gagal mempertahankan status. Item yang hilang pada pull lengkap menjadi Inactive dan kembali ke status sebelumnya ketika tersedia lagi. | Lolos | [Journey 0.3–0.4, 0.7–0.9](guided-journey/journey-0-master-data-setup.md) dan [tes integrasi Journey 0](../../scripts/journey-0-integration-check.mjs). |
| MD-02 | Baris item BC yang tidak valid menampilkan alasan skip saat import/sync di prototipe. *(Koreksi data sumber di BC UAT berada di luar cakupan prototipe.)* | Lolos | Alasan skip diuji di Journey 0.7 dan `scripts/journey-0-integration-check.mjs`. [Requirement master data](../../workflow/requirement.md#md-02-bc-master-data-clean-up--data) |
| MD-03 | Customer memiliki project yang sesuai, akses customer mengikuti project, dan batas load dipakai saat order dibuat. | Lolos | [Journey 0.10–0.11](guided-journey/journey-0-master-data-setup.md), [tes master data](../../scripts/master-data-check.mjs), dan [tes data sampel](../../scripts/staging-data-check.mjs). |
| MD-04 | Menu Order, Plan, dan Inventory mengikuti tahapan kerja serta izin role. | Lolos | [Tes master data](../../scripts/master-data-check.mjs) dan [Journey 3](guided-journey/journey-3-access.md). |
| MD-06 | Admin dapat mengatur density dan fallback. Volume dihitung per tipe panel dan plan yang sudah diproses memakai density yang tersimpan pada plan. | Lolos | [Journey 0.5–0.6](guided-journey/journey-0-master-data-setup.md), [tes snapshot density](../../scripts/journey-0-integration-check.mjs), dan PDF Cutting List M2. |
| MD-07 | Customer Creator dan Approver melihat User Guide di sidebar. Masing-masing membuka panduan yang diberikan ke role-nya. Perubahan panduan mengikuti izin admin. | Lolos | [Tes browser Settings](../../scripts/settings-check.mjs) dan [tes API User Guide](../../scripts/reports-settings-check.mjs). |
| MD-09, MD-11 | Panel Types dan Wire Types dapat dikonfigurasi dan dipakai untuk mapping. Menonaktifkan tipe menyembunyikan opsi baru sambil menjaga data lama. | Lolos | [Journey 0.1–0.6](guided-journey/journey-0-master-data-setup.md) dan [tes integrasi Journey 0](../../scripts/journey-0-integration-check.mjs). |
| INV-06, SYNC-09 | Role yang hanya diberi Stock In dapat membuka scanner Stock In. Aksi Stock Out, Planning, dan Adjustment mengikuti izin masing-masing. Jika izin Stock In dicabut, akses hilang saat pemuatan izin berikutnya. | Lolos | 9 Des 2026, Chrome 1440×900. Pemberian izin lolos di [Journey 3.1–3.2](guided-journey/journey-3-access.md); gate izin adjust (`INV-06.2`) dan pencabutan izin Stock In hingga hilang di Mobile Scanner saat login ulang (`SYNC-09.1`) lolos di [tes browser akses](../../scripts/access-check.mjs). [QR Authorization](inventory-stock/qr-authorization.md) |

## Order hingga produksi

| Requirement | Acceptance criteria | Status | Bukti dan tindak lanjut |
|---|---|---|---|
| ORD-01, ORD-03, ORD-05 | Order Day dan Week serta tiga mode multi-load menghasilkan kuantitas dan jadwal yang sesuai. Load melebihi batas project ditolak, dan under-load meminta konfirmasi. | Lolos | [Journey 1.1, 1.8–1.10](guided-journey/journey-1-order-to-delivery.md), [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs), dan [tes order](../../scripts/orders-check.mjs), dan verifikasi browser overload/under-load ORD-05.2 (2026-12-08). |
| ORD-02 | PO wajib untuk order baru. PO yang sama pada project yang sama ditolak dan Bulk Order tetap dapat membuat beberapa order dari satu input. Order lama masih dapat dibuka. | Lolos | 8 Des 2026. PO wajib dan Bulk Order diuji di [tes order](../../scripts/orders-check.mjs) dan [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs). Penolakan PO duplikat dalam satu project diuji di [tes order](../../scripts/orders-check.mjs) (ORD-02.5): pengajuan kedua dengan PO yang sama ditolak sebelum suffix dibuat; input berbeda tetap diterima dan Bulk Order tetap membuat beberapa order dari satu pengajuan. Cakupan antar project atau customer masih perlu keputusan. [Plan Create Order](projects/create-order.md) |
| ORD-04, ORD-06, ORD-08 | Multi-load ditandai merah dan tebal. Panjang panel mengikuti minimum, maksimum, dan langkah dari Product Master. Judul dan tampilan saat Product atau Accessories kosong sesuai pada Create dan Edit. | Lolos | 8 Des 2026, Chrome 1440×900. Customer Creator dan Admin lulus pada Create dan Edit. Input di luar rentang atau kelipatan ditolak dan batas maksimum yang valid diterima. Perbaikan batas panjang item di sumber BC tetap tercatat pada MD-02. [Tes browser](../../scripts/order-wizard-browser-check.mjs) · [Plan Create Order](projects/create-order.md) |
| ORD-07 | Panel saja, accessory saja, dan keduanya memakai tanggal sesuai kategori. Kategori tanpa tanggal terkunci dengan petunjuk untuk mengisi tanggal. | Lolos | [Journey 1.11](guided-journey/journey-1-order-to-delivery.md) dan [tes data sampel](../../scripts/staging-data-check.mjs). ORD-07.4 (panel + accessory dates pada detail) dibuktikan di browser 9 Des 2026 oleh [tes yang sama](../../scripts/order-detail-closed-check.mjs). |
| ORD-09 | Klaim panel rusak atau kurang kirim dibuat dari order terkirim yang sama, dapat disetujui atau ditolak, dan tercatat pada report. | Lolos | Short Delivery 2 pcs disetujui dan klaim kerusakan 3 pcs ditolak. Kedua klaim muncul di laporan. [Journey 1.28–1.31](guided-journey/journey-1-order-to-delivery.md#acceptance-coverage) · [Tes acceptance ORD-09](../../scripts/replacement-acceptance-check.mjs) |
| E-8 · Panduan Order Replacement | Kartu panduan dan pilihan dalam dropdown dapat diklik. Modal Approve dan Reject terlihat utuh. Panduan menggulir ke klaim saat laporan selesai dimuat. | Lolos | Chrome 1440×900, revisi `6831bc0`. Klik **Next** dan **Next chapter** dari 1.28 sampai 1.31 lulus. Cek browser `node scripts/journeys-check.mjs --next 1.28 1.29 1.30 1.31` mencakup posisi tombol, opsi dropdown, kontrol review, dan baris laporan. [Plan tour engine](guided-journey/engine.md#tasks) |
| PRD-01, PRD-02 | Order Confirmed memiliki SO Number dan PO customer yang sama di Detail dan Monitor. SO tertutup keluar dari pilihan planning. | Lolos | [Data contoh terhubung](../../scripts/staging-data-check.mjs), [Journey 1.3, 1.16, 1.24](guided-journey/journey-1-order-to-delivery.md), dan [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs). PRD-02.3 (sync close: SO hilang dari Monitor/candidates, order tetap Closed read-only dengan satu baris log "Closed in Business Central") diverifikasi di browser 9 Des 2026 oleh [tes browser](../../scripts/order-detail-closed-check.mjs); pengecualian: "SO lines closed in BC pasca Process" belum dibuktikan (perilaku backend). |
| PRD-03–PRD-05, PRD-10 | Satu Product ID per lane. Auto Lane mengikuti prioritas dan kapasitas. Plan memakai satu yard dan lane tidak dipakai dua kali di slot yang sama. Menu debug disembunyikan. | Lolos | 9 Des 2026. [Tes inventory](../../scripts/inventory-check.mjs), [tes benturan slot](../../scripts/journey-1-acceptance-check.mjs), dan [plan Production Planning](inventory-planning/production-planning.md). PRD-05.1 (satu yard per plan, lane terpakai di slot sama tidak dapat dipilih, ganti qty membersihkan lane, reduce menurunkan qty dan sisa tetap terbuka di SO, legend tampil) dibuktikan di browser 1440×900 oleh [tes PRD-05](../../scripts/prd05-planning-check.mjs): slot M1 2026-12-07 DAY lane 01–03 "Used this shift"; SO-C015 reduce 154 → 16 PCS, sisa 140 tetap terbuka setelah Process. |
| PRD-06, MD-05 | Draft dapat disimpan dan dibuka kembali. Auto-save mengikuti interval yang disetel. Perubahan yang belum tersimpan memicu konfirmasi saat pengguna meninggalkan wizard. | Lolos | 8 Des 2026. Draft tersimpan pada interval baru dan memulihkan tanggal, shift, yard, SO, kuantitas, serta lane setelah tab ditutup. **Keep Editing** menjaga isi wizard. **Leave Page** membuka tujuan navigasi, dan draft tersimpan tetap bisa dibuka. [Uji browser Free Use](../../scripts/planning-draft-check.mjs) · [Plan Production Planning](inventory-planning/production-planning.md#prd-06-save-draft-and-auto-save--change) |
| PRD-07, SYNC-01, SYNC-03 | Plan yang diproses menghasilkan satu QR per bundle. Status cetak dapat dipantau dan stok bertambah saat bundle dipindai. | Lolos | 9 Des 2026. PRD-07.1 (satu QR per bundle, Not Generated → Generated → Printed per lane, stok tidak berubah sebelum scan) dibuktikan di browser 1440×900 oleh [tes PRD-07](../../scripts/prd07-qr-check.mjs) pada plan PP-20261230-010; kaki Not Generated memakai tweak mock-only in-page (bundle ter‑ship sudah berkode). [Journey 1.4–1.5](guided-journey/journey-1-order-to-delivery.md), [tes inventory](../../scripts/inventory-check.mjs), dan [tes penerimaan Stock In](../../scripts/journey-1-acceptance-check.mjs). Cetak label perangkat fisik dicatat pada cakupan di bawah. |
| PRD-08, PRD-09 | Production List menampilkan volume per tipe panel dan Packing Option pada layar serta PDF. QR bundle dibuka dari detail plan. Report membuka slot yang sama dan menampilkan usage serta total panjang. | Lolos | [Journey 1.4, 1.27](guided-journey/journey-1-order-to-delivery.md) dan [catatan uji PDF](../../journal/2026-12-11.md). M2 Night 31 Desember memiliki 76 pcs dan 18,42 m³. PDF A3 menampilkan 32 lane area Supervisor di halaman pertama. |
| PRD-09.7 | Tabel report menghitung panjang terpakai, sisa dan utilisasi per plan. Item Draft membuka lane terkait untuk Add Extra. Plan Processed membuka Stock In & Validation. | Lolos | 11 Des 2026, Chrome 1440×900. M2-01 bertambah dari 17,2 m ke 21,5 m dan dari 34% ke 43% setelah Draft disimpan. [Plan Production Plan Report](inventory-planning/production-plan-report.md#requirement-changes--2026-12-07) |
| PRD-06.6, PRD-08 | Customisation tersimpan per lane yang dipilih dan tampil di Lane Summary di bawah WIRE. | Lolos | 11 Des 2026, Chrome 1440×900. Catatan pada M2-01 bertahan setelah Save Draft, reload, dan Process. Judul dan catatan tampil di PDF A4 dan A3. [Plan Production Planning](inventory-planning/production-planning.md#prd-06-save-draft-and-auto-save--change) |
| PRD-08.31 | Kedua tabel menampilkan BLOCK kecil di bawah nomor lane bila ada potongan ≤ 500 mm. Kolom wire menampilkan kode atau strip. | Lolos | 11 Des 2026. Verifikasi batas 500 mm dan lane berisi potongan pendek serta panjang di [tes renderer](../../scripts/inventory-render-check.mjs). |
| PRD-06.7, PRD-08.32 | Planner memilih OPC atau GGBS per lane di Auto Lane. Supervisor melihat warna kolom dan legenda di layar serta cetak A3. | Lolos | Sampel M2 Day 28 Desember memakai OPC untuk lane 01–14 dan GGBS untuk lane 15–32. [Task Production List](inventory-planning/cutting-list.md#requirement-changes--2026-12-08-cutting-list-review) |

## Stok dan koreksi

| Requirement | Acceptance criteria | Status | Bukti dan tindak lanjut |
|---|---|---|---|
| INV-01, INV-02, SYNC-02, SYNC-05 | Scan QR plan menambah stok sesuai pcs fisik. Perubahan jumlah memerlukan izin dan alasan serta mengikuti batas bundle. Kekurangan kembali ke SO asal. | Lolos | [Journey 1.5, 1.18–1.23](guided-journey/journey-1-order-to-delivery.md) dan [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs) mencakup kurang, lebih, duplikat, dan batas jumlah. |
| INV-03, SYNC-06 | Validasi lane sebagian mengembalikan pcs dari QR yang belum digunakan ke SO satu kali. QR tersebut ditolak ketika dipindai. | Lolos | [Journey 1.6](guided-journey/journey-1-order-to-delivery.md) dan [tes acceptance Journey 1](../../scripts/journey-1-acceptance-check.mjs). |
| INV-04, SYNC-04 | Repack 6 → 5 memerlukan alasan. QR asal ditolak, QR pengganti masuk stok 5 pcs, dan 1 pc kembali ke SO asal. Web menunjukkan adjustment dan kedua pergerakan stok yang sama. | Lolos | 9 Des 2026, [Journey 2.4–2.5](guided-journey/journey-2-stock-correction.md) (`--repack-chain`) dan [tes inventory](../../scripts/inventory-check.mjs). Broken Product mengurangi stok (`INV-04.2`), dan Adjustment list mendukung filter **Search Reason** (`INV-04.6`, pencarian `"Replacement"`). [Plan Adjustment](inventory-stock/adjustment.md) |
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
