# Test FE Order Combine/Split

- Diperbarui: 2026-10-11.
- TC-01/TC-02/TC-12/TC-13 PASS berdasarkan laporan user; kasus lain belum terverifikasi.
- Checkbox detail dicentang saat setiap poin diverifikasi; PASS umum tidak otomatis mencentang semuanya.
- Tidak perlu regenerate SDK.

## Persiapan

- Gunakan development/staging, bukan production. BE/migration/config PO harus siap.
- Customer (external): project aktif yang boleh dipesankan dan permission create/edit.
- Internal: permission create-any/edit dan customer/project yang boleh dipesankan.
- Gunakan tanggal/alamat/item valid.
- Contoh truck 40 ton, toleransi atas 0, jumlah 5: combine 200 ton; split 40 ton per order.
- Untuk truck lain, gunakan toleransi aktualnya.
- Buka DevTools > Network > Fetch/XHR, filter `orders`.
- Cek Payload POST/PUT dan Response GET detail/create. Jangan bagikan token/data pribadi.
- Fixture adalah order/data uji yang disediakan main. Jika tidak tersedia, tulis BLOCKED; jangan mengubah DB sendiri.

User menjalankan command berikut dari `D:\Work\Nusantech\JoeGreen\QR\fe`:

```powershell
rtk proxy yarn typecheck
rtk proxy yarn build
rtk proxy yarn dev
```

Gunakan URL dev server yang tercetak di terminal.

## Panduan QA

- Customer (external): create di `/projects/create-order`; buka order lewat Order History.
- Internal: create di `/orders/create-order`; buka order lewat Order List & Tracking.
- Edit: buka detail order, lalu klik Edit. Untuk akses ditolak, gunakan URL edit fixture dari main.
- Klik Next untuk maju; klik Back berulang sampai Information untuk mengubah truck/mode/project.
- Lengkapi tanggal, panjang, quantity, dan alamat wajib sebelum lanjut atau simpan.
- Base PO: bagian editable. Suffix: kode tambahan readonly. PO final: base + tanda hubung + suffix.
- Overload: berat di atas batas atas. Underload: berat di bawah batas bawah dan perlu persetujuan.
- Satu baris dengan quantity 100 tetap dihitung satu baris item.
- Submit/simpan berarti tombol utama pada Review dan konfirmasi jika muncul.
- Data uji tidak tersedia: tandai subkasus BLOCKED, bukan PASS.

## Kasus Test

### TC-01 - Create Combine

**Akun: Customer (external). Status: PASS, laporan user 2026-10-11.**

1. Login customer; buka `/projects/create-order` pada project aktif.
2. Pilih delivery, truck 40 ton, jumlah 5. Biarkan Combine into one order.
3. Isi PO base/tanggal. Klik Next, pilih panel/aksesori dan quantity valid.
4. Lanjutkan ke Review, isi alamat, setujui underload jika muncul, lalu submit sekali.
5. Buka hasilnya di Order History dan refresh detail.

**Checklist:**
- [ ] Default COMBINE; kapasitas 200 ton.
- [ ] Satu order, truckCount 5, quantity sesuai input.
- [ ] Notifikasi menyebut satu order.
- [ ] POST mengirim base/mode, tanpa PO final/suffix.
- [ ] List/detail menampilkan PO final tersimpan setelah refresh.

### TC-02 - Create Split

**Akun: Internal. Status: PASS, laporan user 2026-10-11.**

1. Login internal; buka `/orders/create-order`, pilih customer lalu project.
2. Pilih delivery, truck 40 ton, jumlah 5, lalu Split into separate orders.
3. Isi PO base/tanggal, pilih item total maksimal 40 ton, lalu lanjutkan ke Review.
4. Isi alamat/persetujuan yang diperlukan dan submit sekali; cek response di Network.
5. Dari Order List & Tracking, buka minimal dua order hasilnya.

**Checklist:**
- [ ] Lima order, masing-masing truckCount 1.
- [ ] Item/quantity disalin utuh, bukan dibagi.
- [ ] Suffix PO berbeda; detail/edit independen.
- [ ] POST memakai ProjectId terpilih, satu array item, base/mode.
- [ ] Response `data.orders` dan notifikasi menunjukkan lima order.

**Catatan:**
- PASS TC-01/TC-02 berasal dari user, bukan pengujian agent.
- Environment/ID order belum dicatat.
- PASS tersebut tidak mencakup kasus lain atau dua temuan review terakhir.

### TC-03 - Kapasitas dan Ganti Mode

**Akun: Customer (external), lalu ulangi dengan Internal.**

**Data uji:**
- Truck 40 ton, toleransi atas 0; pilih 5 truck.
- Siapkan item total 60 ton (60.000 kg), misalnya lewat perubahan quantity.
- Jika tidak bisa tepat 60 ton, gunakan berat lebih dari 40 dan kurang dari 200 ton; catat nilai aktual.

1. Buka create sesuai akun; pada Information pilih delivery, 5 truck, COMBINE.
2. Isi tanggal; pilih item total 60 ton. Catat rentang berat pada Product dan Accessories.
3. Klik Next sampai Review. Pastikan batas atas 200 ton; jangan submit dulu.
4. Klik Back sampai Information. Ubah hanya mode menjadi SPLIT; truck/count/item tetap sama.
5. Klik Next sampai Review. Berat tetap 60 ton, tetapi batas atas menjadi 40 ton.
6. Back ke Information, ubah jumlah truck menjadi 6 dalam mode SPLIT. Buka Review lagi.
7. Back ke langkah item; kurangi quantity sampai total kurang dari 40 ton, lalu buka Review.
8. Jika data memungkinkan, ulangi dengan berat tepat 40 ton dalam mode SPLIT.

**Checklist:**
- [ ] Langkah 3: 60 ton tidak overload terhadap batas combine 200 ton.
- [ ] Langkah 5: 60 ton overload terhadap batas split 40 ton; submit nonaktif.
- [ ] Langkah 6: hasil menjadi 6 order, tetapi kapasitas per order tetap 40 ton dan masih overload.
- [ ] Langkah 7: muatan di bawah 40 ton tidak lagi overload.
- [ ] Rentang panel/aksesori/Review konsisten.
- [ ] Toleransi 0 tetap 0.
- [ ] Jika data tersedia, berat tepat pada batas atas bukan overload.

**Catatan:** muatan yang tidak overload masih bisa underload; centang persetujuan
dan lengkapi alamat sebelum memeriksa apakah submit dapat digunakan.

### TC-04 - Underload dan Submit Ganda

**Akun: Customer (external), lalu ulangi dengan Internal.**

1. Buat draft delivery dengan berat lebih kecil dari batas bawah truck, tetapi lebih dari 0.
2. Buka Review dan isi alamat wajib; cek submit belum bisa digunakan sebelum persetujuan dicentang.
3. Centang persetujuan underload, klik submit untuk membuka dialog, lalu batalkan dialog.
4. Klik Back; ubah quantity atau truck/count/mode. Kembali ke Review dan cek persetujuan kosong lagi.
5. Pilih Slow 3G di Network, centang persetujuan lagi, submit dan konfirmasi sekali.
6. Coba klik submit/konfirmasi lagi saat loading; hitung POST `/v1/orders` di Network.
7. Kembalikan Network ke No throttling.

**Checklist:**
- [ ] Underload wajib persetujuan/konfirmasi.
- [ ] Persetujuan lama di-reset setelah perubahan.
- [ ] Hanya satu POST dari klik UI selama request berjalan.
- [ ] Overload tidak bisa disubmit.

**Catatan:** jangan memakai Replay/Resend; idempotency retry jaringan diuji BE.

### TC-05 - Batas Truck dan Baris Item

**Akun: Internal, lalu ulangi validasi input/baris dengan Customer (external).**

1. Pada Information, coba Number of Trucks kosong, 0, 21, dan 1,5. Klik di luar input lalu Next; cek nilai akhir/validasi.
2. Coba jumlah 1 dan 20; lengkapi field lain agar bisa Next.
3. Pilih total 50 baris, misalnya 30 panel + 20 aksesori. Gunakan Back/Next antar langkah.
4. Coba tambah panel atau pilih aksesori ke-51, termasuk checkbox pilih semua.
5. Hapus satu baris; tambah satu baris lagi. Cari aksesori lain dan cek pilihan lama tidak hilang.
6. Ubah quantity satu baris menjadi 100; cek jumlah baris tidak bertambah. Hapus semua item lalu coba Next.
7. Buat draft baru: SPLIT, 20 truck, satu item valid. Lengkapi Review dan submit sekali.

**Checklist:**
- [ ] Nilai akhir truck bulat 1..20.
- [ ] Gabungan panel/aksesori maksimal 50 baris, minimal satu.
- [ ] Quantity bukan jumlah baris.
- [ ] Tombol/checkbox mencegah baris ke-51.
- [ ] Item tetap bisa dihapus/diubah; menghapus satu baris membuka ruang baru.
- [ ] Pilihan aksesori bertahan saat pencarian berubah.
- [ ] Split 20 menghasilkan 20 ID/kode dan notifikasi 20 order.

**Catatan:**
- InputNumber boleh membulatkan/membatasi saat blur.
- Data tidak cukup untuk 50 baris: tandai bagian itu BLOCKED.
- Bypass array invalid bukan tes lewat UI normal.

### TC-06 - Self Collection dan Ganti Project

**Akun: Internal untuk ganti customer/project; Customer (external) dan Internal untuk self collection.**

**Prasyarat:** project mendukung self collection; main memberi tahu kategori yang diizinkan.

1. Pada create, pilih delivery, truck/count, dan SPLIT; nyalakan switch Self Collection.
2. Cek kolom truck/mode hilang. Klik Next, pilih item yang diizinkan, lalu submit dari Review.
3. Pada draft baru, nyalakan lalu matikan Self Collection; cek truck wajib dipilih ulang, count 1, mode COMBINE.
4. Khusus internal: pilih item pada draft, lalu Back sampai Information. Ganti project pada customer yang sama.
5. Klik Next ke langkah item; cek item lama kosong. Input PO/tanggal boleh tetap terlihat.
6. Back ke Information; ganti customer dan pilih project baru. Lengkapi draft lalu cek ProjectId saat submit.

**Checklist:**
- [ ] Self collection menyembunyikan truck/mode dan mengikuti kategori yang diizinkan.
- [ ] POST tanpa mode, field truck null, hasil satu order.
- [ ] Kembali ke delivery me-reset truck/count/mode ke COMBINE.
- [ ] Ganti project mengembalikan fulfillment ke delivery dan membersihkan item.
- [ ] Input umum boleh tetap terisi dan digunakan kembali.
- [ ] Dropdown customer/project tetap bisa dipilih; POST memakai project baru.

### TC-07 - Edit PO Base

**Akun: Customer (external), lalu ulangi dengan Internal.**
**Fixture:** order baru editable, tanpa staging.

1. Pada create, isi `ABCDEFGHIJKLMNOPQRSTUVWXY` (25 karakter); coba karakter ke-26, lalu buat order valid.
2. Buka detail > Edit. Catat suffix; ubah base menjadi `PO-QA-EDIT` dan cek preview.
3. Klik Next sampai Review, simpan, refresh detail; cek PO final sesuai preview.
4. Edit lagi, kosongkan base; simpan dan cek PUT `customerPoBase=null` serta PO final kosong.
5. Edit lagi, isi `PO-QA-READD`; simpan dan cek suffix sama dengan langkah 2.
6. Buat order baru tanpa base; buka Edit, tambahkan base, simpan, cek suffix tetap sama.
7. Edit tanpa mengubah base, ubah tanggal valid, lalu simpan; cek `customerPoBase` tidak ada pada PUT.

**Checklist:**
- [ ] Base maksimal 25 karakter; final maksimal 35.
- [ ] Suffix readonly dan tidak berganti setelah base dihapus/diisi kembali.
- [ ] Preview sesuai detail setelah simpan.
- [ ] PUT mengirim base jika berubah; kosong menjadi null; unchanged dihilangkan.
- [ ] PUT tanpa mode/final/suffix.
- [ ] Create tanpa base tetap mendapat suffix untuk edit berikutnya.
- [ ] Review create hanya menampilkan base, bukan PO final buatan FE.

### TC-08 - Edit Tidak Split

**Akun: Internal, lalu ulangi dengan Customer (external) yang diizinkan edit.**

1. Pilih dua order dari satu hasil split yang masih editable; catat ID dan quantity keduanya.
2. Buka detail order pertama > Edit; ubah jumlah truck dari 1 menjadi 5.
3. Jangan ubah quantity. Buka Review, cek kapasitas, isi persetujuan jika underload, lalu simpan.
4. Refresh detail kedua order; bandingkan ID, quantity, dan jumlah truck dengan catatan awal.

**Checklist:**
- [ ] Edit tidak menampilkan combine/split; PUT tanpa mode.
- [ ] Kapasitas edit menjadi gabungan lima truck.
- [ ] Hanya satu ID diperbarui; tidak membuat order baru.
- [ ] Quantity tidak dikalikan; order split lainnya tidak berubah.

### TC-09 - Permission dan Penguncian BC

**Akun: Internal dan Customer (external).**
**Fixture:**
- Riwayat outbox FAILED/SUCCESS/CANCELLED, `canEdit=true`, `canEditBcRelevantFields=false`.
- Order `canEdit=false`; fixture tanpa flag BC jika tersedia.

1. Minta ID order fixture dan permission dari main; cek flag pada Response GET detail.
2. Buka detail > Edit fixture FAILED; coba ketik PO, ubah fulfillment, tambah/hapus item, dan ubah panjang/quantity.
3. Klik Next/Back untuk mengecek semua langkah; ubah tanggal/shipping valid, lalu simpan.
4. Cek PUT: base tidak dikirim; fulfillment/item tetap seperti GET detail sebelum edit.
5. Ulangi langkah 2-4 pada fixture SUCCESS dan CANCELLED, dengan kedua akun yang diizinkan edit.
6. Buka URL Edit langsung untuk order `canEdit=false`; cek redirect `/403`, bukan crash.
7. Jika fixture tanpa flag BC tersedia, buka Edit dan cek field terkait tetap readonly.

**Checklist:**
- [ ] PO/fulfillment/item terkunci; suffix selalu readonly.
- [ ] Back/Next dan header yang diizinkan tetap berfungsi.
- [ ] PUT tanpa base; item/fulfillment tersimpan dipertahankan.
- [ ] `canEdit=false` menuju `/403` tanpa crash.
- [ ] Flag BC hilang diperlakukan readonly.

**Catatan:**
- Fixture memakai riwayat outbox, bukan tombol Cancel order.
- PO belum dikirim ke BC tidak membuka kunci.
- Bypass API diuji BE.

### TC-10 - Legacy dan Layout

**Akun: Customer (external) dan Internal.**
**Fixture:** order legacy tanpa suffix, PO kosong, PO final 35 karakter.

1. Buka detail legacy > Edit; coba ubah PO. Ubah tanggal valid, simpan; cek PUT tanpa base dan PO tetap sama setelah refresh.
2. Buka list/detail/edit fixture PO kosong dan PO 35 karakter; cek penanda kosong dan teks tidak menumpuk.
3. Buka create delivery, isi jumlah truck 5; bandingkan Number of Trucks dengan `image (1).png`.
4. Klik combine lalu split; cek radio, warna pilihan, dan badge 1 order/5 orders.
5. DevTools > Inspect > Computed: cek judul 16px, deskripsi/badge 14px.
6. Gunakan responsive mode lebar 1440px lalu 390px; cek kolom, wrapping, dan klik/keyboard radio.

**Checklist:**
- [ ] Legacy PO readonly/tidak dipotong; PUT tanpa base.
- [ ] PO kosong memakai penanda kosong; teks panjang tidak overlap.
- [ ] Radio kiri atas sejajar judul 16px seperti Lorry Crane.
- [ ] Deskripsi/badge 14px; badge hijau.
- [ ] Border/background hijau hanya pada pilihan aktif.
- [ ] Desktop dua kolom; mobile bertumpuk, tanpa overlap.
- [ ] Klik seluruh opsi/keyboard memilih satu radio; badge mengikuti truck count.

### TC-11 - Metadata Panel

**Akun: Internal, lalu ulangi dengan Customer (external) jika fixture tersedia.**
**Fixture:** panel terpilih di luar 100 hasil pertama, order readonly, order hanya aksesori.

1. Buka sesi baru, login, aktifkan Network, lalu buka Edit fixture panel.
2. Sebelum klik Next, cek `/v1/orders/available-products`: `category=PANEL`, `pageSize=100`, dan nomor page.
3. Klik Next ke Product; buka dropdown panjang produk fixture dan cek panjang tersimpan tersedia.
4. Ulangi langkah 1-2 pada fixture item readonly dan aksesori saja; cek request inisialisasi tidak muncul.
5. Untuk cancel, pilih Slow 3G dan buka Edit panel dari sesi tanpa cache; tinggalkan halaman saat metadata masih loading.
6. Cek request dibatalkan/tidak memuat page berikutnya; kembalikan No throttling.

**Checklist:**
- [ ] pageSize 100, bukan 1000.
- [ ] Pagination berhenti setelah produk ditemukan/batas halaman tercapai.
- [ ] Pilihan panjang mencakup panjang tersimpan.
- [ ] Inisialisasi metadata dilewati saat readonly/aksesori saja.
- [ ] Meninggalkan halaman membatalkan request tanpa meneruskan halaman berikutnya.

**Catatan:**
- Query browser produk setelah membuka Product bukan query inisialisasi ini.
- Jika cache mencegah request, pemeriksaan Network belum dianggap PASS.

### TC-12 - Retry Tidak Menghapus Draft Edit

**Akun: Internal, lalu ulangi dengan Customer (external).**
**Fixture:** order panel editable dengan PO base yang boleh diedit.
**Status:** PASS berdasarkan laporan user 2026-10-11 setelah fix; bukti per subkasus/akun belum dilampirkan.

1. Di Network, klik kanan request `/v1/orders/available-products` dengan `category=PANEL` dan `pageSize=100`.
2. Pilih Block request/Block request URL; refresh Edit sampai peringatan/Retry muncul. Jangan blokir GET detail atau seluruh domain.
3. Ubah base menjadi `PO-QA-RETRY`, pilih tanggal valid berbeda, dan catat nilainya.
4. Hapus blokir; klik Retry tanpa refresh halaman.
5. Setelah loading selesai, cek base/tanggal tetap sesuai langkah 3, bukan nilai sebelum edit.
6. Ulangi tes pada draft baru: ubah item/shipping sebelum Retry, lalu cek nilainya lewat Back/Next dan Review setelah Retry.

**Checklist:**
- [ ] Request gagal menampilkan peringatan/Retry.
- [ ] Setelah blokir dihapus, Retry berhasil memuat metadata.
- [ ] Draft tidak dikembalikan ke nilai tersimpan.
- [ ] Perubahan PO/tanggal/item/shipping tidak hilang.
- [ ] Form tetap terpasang ketika metadata loading/Retry.
- [ ] Retry pada Product/Accessories/Review tidak menghapus perubahan baris, panjang/quantity, atau shipping.
- [ ] Pilihan panjang panel dilengkapi setelah Retry berhasil, tetapi panjang yang sedang dipilih tetap tersedia meskipun tidak terdapat pada metadata terbaru.
- [ ] Setelah Back/Next, Review tetap sesuai draft.
- [ ] Jika disimpan, PUT dan detail hasilnya memakai perubahan draft sesuai permission.
- [ ] Refresh browser tanpa simpan tetap memuat order tersimpan; tidak ada autosave/localStorage baru.

**Catatan:** hapus seluruh blokir setelah tes.

### TC-13 - Self Collection Saat Edit Internal

**Akun: Internal tanpa active project, dengan permission baca detail project; ulangi dengan Customer (external) pada active project order.**
**Fixture:** order delivery editable pada project pendukung self collection; kedua permission edit true.
**Status:** PASS berdasarkan laporan user 2026-10-11; bukti per subkasus/akun dan rollout role custom belum dilampirkan.

1. Main menyediakan project order pendukung self collection dan kategori yang diizinkan; catat konfigurasinya.
2. Login internal yang profilnya tanpa active project. Untuk Customer, pilih active project yang sama dengan ProjectId order.
3. Buka detail fixture delivery > Edit; cari switch Self Collection pada Information.
4. Jika tersedia, nyalakan; klik Next dan cek kategori mengikuti konfigurasi langkah 1.
5. Pilih item valid, buka Review, simpan; cek PUT self collection tanpa mode dan field truck null.
6. Refresh detail dan cek fulfillment tersimpan sesuai perubahan.
7. Ulangi dengan order self collection editable: matikan switch, pilih truck/jumlah/tanggal dan item delivery valid, isi shipping, lalu simpan. Pastikan hanya order yang sama diperbarui.
8. Untuk internal, blokir request GET detail project di Network (klik kanan request `/v1/projects/<ProjectId>` > Block request), refresh Edit, lalu ubah PO/tanggal. Pastikan Next/switch tertahan. Hapus blokir tanpa refresh, klik Retry konfigurasi, dan pastikan input draft tidak kembali ke nilai lama. Untuk Customer, gunakan request profil, bukan detail project; jika provider aplikasi menahan seluruh halaman saat profil gagal, tandai subkasus draft-Retry tidak dapat dijalankan lewat UI tersebut.
9. Buka order dengan canEdit=true tetapi canEditBcRelevantFields=false. Switch tetap readonly, header lain tetap mengikuti permission; tidak ada query konfigurasi project tambahan yang diwajibkan untuk lanjut.

**Checklist:**
- [ ] Opsi/kategori mengikuti project order, bukan project profil admin.
- [ ] Self collection tersedia ketika project order mengizinkan.
- [ ] Item/field bersyarat dan PUT sesuai fulfillment terpilih.
- [ ] Delivery ke self collection dan sebaliknya me-reset item/truck/mode sesuai mekanisme existing, bukan membuat order baru.
- [ ] Internal mengambil konfigurasi dari ProjectId order; Customer memakai active project profil dengan ID yang sama. FE tidak memanggil endpoint detail project berpermission master-data untuk Customer.
- [ ] Loading/gagal konfigurasi menahan perubahan fulfillment/Next; Retry tidak menghapus PO/tanggal draft. Jangan menyimpan sebelum konfigurasi project tersedia.
- [ ] Riwayat staging tetap mengunci fulfillment meskipun konfigurasi project mendukung self collection; tidak ada bypass permission.
- [ ] Setelah BE terbaru aktif, simpan ulang permission role internal yang memiliki create_any/update_any melalui pengelolaan role dengan seluruh pilihan current tetap dipertahankan. Baca project otomatis ditambahkan oleh implies; login ulang dan pastikan request project tidak 403. Role existing yang belum disimpan ulang belum otomatis mendapat dependency baru.
- [ ] Fixture internal lama tanpa permission baca project tetap ditolak endpoint project (403), bukan dibypass FE. Customer tidak mendapat permission global baca project dari dependency create/edit order.

**Catatan:** opsi yang seharusnya tersedia tidak muncul: catat FAIL.

## Hasil

### Checklist QA dan Rollout

Implementasi/test FE telah dikonfirmasi aman oleh user dan handoff diterima main.
Checklist berikut tetap dipakai untuk bukti QA per kasus dan rollout, bukan untuk
membuka ulang penerimaan implementasi atau meminta pengulangan command.
- [ ] Lengkapi hasil TC-03 sampai TC-11 per akun; fixture belum tersedia dicatat BLOCKED.
- [ ] Lengkapi environment/ID order dan bukti subkasus untuk hasil PASS yang dilaporkan.
- [ ] Admin menyimpan ulang role custom internal terkait dengan `PermissionIds`, mempertahankan semua pilihan existing.
- [ ] Setelah login ulang, create/edit internal dapat membaca project tanpa 403; customer tidak mendapat permission baca project global baru.
- [x] Main menerima handoff final; keputusan fitur disimpan di docs order/SO staging existing.

**Catatan:** permission sync saja tidak memperluas implies pada seluruh role existing.

| Tes | Status | Catatan |
| --- | --- | --- |
| Typecheck | PENDING | Belum ada hasil command |
| Build | PASS | User melaporkan build aman pada 2026-10-11; log/environment belum dilampirkan |
| Unit test permission BE | PASS | User melaporkan unit test aman pada 2026-10-11 setelah perubahan implies; log/jumlah test belum dilampirkan |
| TC-01 | PASS | Laporan user: customer combine aman; environment/ID belum dicatat |
| TC-02 | PASS | Laporan user: internal split aman; environment/ID belum dicatat |
| TC-03 | PENDING | |
| TC-04 | PENDING | |
| TC-05 | PENDING | |
| TC-06 | PENDING | |
| TC-07 | PENDING | |
| TC-08 | PENDING | |
| TC-09 | PENDING | Membutuhkan fixture outbox/permission |
| TC-10 | PENDING | Bagian legacy membutuhkan fixture |
| TC-11 | PENDING | Membutuhkan fixture pagination/readonly |
| TC-12 | PASS | User melaporkan seluruh alur Retry aman setelah fix pada 2026-10-11; log/fixture dan rincian subkasus belum dilampirkan |
| TC-13 | PASS | User melaporkan self collection dan Retry aman pada 2026-10-11; log/fixture dan rincian subkasus belum dilampirkan |

- Catat hasil per akun: PASS/FAIL/BLOCKED/PENDING, environment, ID order, bukti tanpa data sensitif.
- PASS satu akun tidak otomatis berarti akun lain PASS.
- Typecheck/build dan browser test tidak dijalankan agent.
- Pengiriman PO ke BC ditunda PM.
- Transaksi DB, retry worker, notifikasi BE, dan bypass API diuji main.
