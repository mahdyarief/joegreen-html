# Panduan: Panel Types dan BC Mapping

Panduan untuk Admin yang mengisi **Master Data → Product Settings → Panel Types** dan **BC Mapping**. Requirement:
MD-09 (Panel Types) dan MD-01 (BC Mapping) di [`workflow/requirement.md`](../../../workflow/requirement.md). Contoh di sini
diambil dari dump staging 2026-12-07 (`tb_bc_items`, `tb_bc_sync_logs`); bukti lengkapnya di
[product.md, MD-01.9](product.md).

## Urutan kerja

Product Settings mengikuti urutan ini:

1. **Panel Types**: daftarkan jenis panel dan prefix kodenya. BC Mapping hanya bisa memilih panel type yang aktif.
2. **Wire Types**: jenis wire dan tail yang ditulisnya di kode produk (huruf + kode wire seperti `F30`, atau tail tetap
   seperti `N0V`). Tail groove BC (`N0B`, `R3B`) bukan wire type baru; petakan di BC Mapping.
3. **BC Mapping**: atur cara Item No BC dibaca (panel code, prefix, tail), lalu import atau Sync From BC.
4. **Concrete Density**: density per panel type dan batas volume per shift, untuk perencanaan produksi.

Semua produk wajib dari BC (keputusan 2026-12-07); berat produk selalu `kgPerM2` dari BC. Workbook
`Panel weight for E Order System.xlsx` hanya acuan untuk mengecek isian BC Mapping dan Panel Types (mis. panjang standar
di `Sheet1!D52:D55`), bukan data yang disimpan.

## 1. Bentuk data di BC

Satu item BC (`tb_bc_items`) membawa Item No dan beberapa field atribut. Item No panel selalu tersusun seperti ini:

```
PC  100  40  04  600  0100  N0B
│   │    │   │   │    │     └─ tail: wire (+ varian groove)   posisi 17..
│   │    │   │   │    └─────── panjang mm (4 digit)            posisi 13–16
│   │    │   │   └──────────── lebar mm (3 digit)              posisi 10–12
│   │    │   └──────────────── jumlah hollow (2 digit)         posisi 8–9
│   │    └──────────────────── diameter mm (2 digit)           posisi 6–7
│   └───────────────────────── tebal mm (3 digit)              posisi 3–5
└───────────────────────────── prefix (2 huruf)                posisi 1–2
```

| Field BC | Contoh | Dipakai untuk |
|---|---|---|
| `no` (Item No) | `PC10040046000100N0B` | prefix (R1), tail (R2), pola aksesori (R4) |
| `thickness`, `diameter`, `hollow`, `width`, `length` | 100, 40, 4, 600, 100 | dimensi produk. **Field ini yang dipakai, bukan angka di Item No** (R5) |
| `panel` (panel code) | `U8004`, `G2R1`, kosong | panel type dan jumlah groove (R1a) |
| `wiredNonWired` | `Wired` / `Non-Wired` | hanya informasi; wire type tetap dari tail |
| `description` / `description2` | `Joe Green Wall Panel - 4 Groove Hollow (N)` / `… x N-U8004` | bukti untuk menentukan groove dan wire |

Aksesori adalah Item No `2` + 7 digit (mis. `20000012`) tanpa tebal; tidak perlu panel type.

### Variasi yang ada di staging

| Prefix | Panel code BC | Description | Tail |
|---|---|---|---|
| PC, PS, ZC, … (25 prefix) | kosong | Custom / Standard Hollow | `N00`, `W30`, `W45`, `W54`, `W60`, `V30`, `F30`, … |
| PG | `G2R1` | Lintel and Stiffener | `N00` |
| PG | `G8T10` | Lintel and Stiffener | `N0A`, `W3A`, `W4A` |
| PC, PS | `U2002` | 2 Groove Hollow | `N0A`, `W3A` |
| PC, PS | `U8003` | 3 Groove Hollow | `N0C`, `R3C`, `R4C` |
| PC, PS | `U8004` | 4 Groove Hollow | `N0B`, `R3B`, `R4B` |
| PC, PS | `U3004` | 4 Groove Hollow | `W3D`, `W4D` |
| PC, PS, ZC, ZS | `V45E4` | V-Groove Hollow | `N0V` |
| PC, PS, XS | kosong | Solid / Custom Hollow (NW) | `N45`, `NW00` |

Cara membaca tail:
- **Huruf + 2 digit** (`W30`, `V45`, `F30`): huruf = jenis wire (W wired, V V-shape, T twelve, F rear), digit = kode tebal wire.
- **Tail literal** (`N00`, `N0B`, `R3B`, `NW00`, …): dibaca utuh dari tabel tail. Huruf terakhir (A/B/C/D) **bukan** jumlah
  groove: `N0A` berarti 2 groove di U2002 tetapi 0 di G8T10. Groove selalu dari panel code.

## 2. Mengisi Panel Types

Panel Types adalah katalog jenis panel. Dipakai oleh form Product Master, BC Mapping, dan Concrete Density.

| Kolom | Isi | Aturan |
|---|---|---|
| Type code | `XS`, `X3_WATERPROOF`, `G8T10` | Huruf besar, angka, garis bawah; diawali huruf. Unik. **Tidak bisa diubah setelah disimpan.** |
| Panel type (nama) | `G8T10 Lintel & Stiffener` | Wajib. Boleh diubah kapan saja. |
| Product prefix | `PX`, `PG` | 2 huruf, wajib. Awal kode Product Master (`PX1004004600XXXXN0B`). Tetap setelah disimpan. |
| Standard item prefix | `PS` | Opsional, 2 huruf. Untuk item dengan panjang standar (R6: 3000, 3300, 5200, 6000 mm). |
| Custom item prefix | `PC` | Opsional, 2 huruf. Untuk panjang lain. **Isi keduanya atau kosongkan keduanya.** |
| Status | Active / Inactive | Inactive: tidak bisa dipilih untuk produk baru dan import; data lama tetap memakainya. |

Aturan prefix: setiap prefix hanya boleh dimiliki satu panel type, aktif maupun tidak. Kalau standard dan custom
dikosongkan, semua item memakai product prefix (contoh: G2R1 dan G8T10 memakai `PG` untuk semua panjang).

> Seed G2R1 dan G8T10 sama-sama memakai `PG` karena begitu data BC-nya. Form **Add** menolak prefix yang sudah dipakai,
> jadi panel type baru harus memakai prefix sendiri.

Verifikasi 8 Desember 2026 memakai connector `bc-access` dan endpoint `actJGPItems` di BC Production, company
JOE Green Marketing Pte Ltd dan JOE Green Precast Sdn Bhd. Dari 22 Panel Type aktif di mock, hanya `PG` yang
dipakai dua type. BC juga mengirim beberapa panel code dengan Item No berawalan `PC` atau `PS`, termasuk `U2002`,
`U8003`, dan `U8004`. Dengan mapping sekarang keduanya tetap masuk ke type `XS` dan menghasilkan Product Prefix `PX`.

Kapan menambah panel type baru: saat BC punya panel code atau prefix untuk produk yang **bukan** varian dari type yang
sudah ada (mis. lintel G8T10 yang dimensinya beda dari G2R1). Groove 2/3/4 pada XS **tidak** perlu panel type baru;
cukup panel code di BC Mapping.

### Referensi Product Prefix

Daftar ini mencakup 21 Product Prefix untuk 22 [Panel Type aktif di mock](../../../js/mock/panel-types.js).
Kolom `panel` mencatat nilai terisi yang ditemukan untuk Item No prefix terkait dalam audit BC Production Marketing SG
dan Precast MY pada 8 Desember 2026. Tanda — berarti audit tidak menemukan nilai terisi.

| Product Prefix | Panel Type | Item No Standard | Item No Custom | Field `panel` di BC Production |
|---|---|---|---|---|
| `PX` | `XS` | `PS` | `PC` | `U2002`, `U3004`, `U8003`, `U8004`, `V45E4` |
| `PW` | `XS_WATERPROOF` | `PW` | `PW` | — |
| `PL` | `XS_L_SHAPE` | `PL` | `PL` | — |
| `PT` | `XS_T_SHAPE` | `PT` | `PT` | — |
| `ZX` | `X3` | `ZS` | `ZC` | `V45E4` |
| `ZW` | `X3_WATERPROOF` | `ZW` | `ZW` | — |
| `ZL` | `X3_L_SHAPE` | `ZL` | `ZL` | — |
| `ZT` | `X3_T_SHAPE` | `ZT` | `ZT` | — |
| `YX` | `X2` | `YS` | `YC` | — |
| `YW` | `X2_WATERPROOF` | `YW` | `YW` | — |
| `YL` | `X2_L_SHAPE` | `YL` | `YL` | — |
| `YT` | `X2_T_SHAPE` | `YT` | `YT` | — |
| `XX` | `X1` | `XS` | `XC` | — |
| `XW` | `X1_WATERPROOF` | `XW` | `XW` | — |
| `XL` | `X1_L_SHAPE` | `XL` | `XL` | — |
| `XT` | `X1_T_SHAPE` | `XT` | `XT` | — |
| `UX` | `UL` | `US` | `UC` | — |
| `UW` | `UL_WATERPROOF` | `UW` | `UW` | — |
| `UL` | `UL_L_SHAPE` | `UL` | `UL` | — |
| `UT` | `UL_T_SHAPE` | `UT` | `UT` | — |
| `PG` | `G2R1` | `PG` | `PG` | `G2R1` |
| `PG` | `G8T10` | `PG` | `PG` | `G8T10` |

`PG` memakai field `panel` untuk membedakan G2R1 dan G8T10. Untuk `V45E4`, tipe mengikuti Item No prefix.
`PC` dan `PS` menghasilkan XS, sedangkan `ZC` dan `ZS` menghasilkan X3.

### Cara mengisi

1. Buka **Master Data → Product Settings → Panel Types**, klik **Add panel type**.
2. Kumpulkan dulu Item No BC untuk jenis panel itu, sebanyak mungkin panjang (standar dan custom).
3. Isi kolom dengan pertanyaan berikut:
   - **Type code**: nama tetap yang dipakai sistem. Kalau BC punya panel code untuk jenis ini (mis. `G8T10`), pakai itu.
   - **Panel type**: nama yang dibaca orang, ambil dari description BC.
   - **Product prefix**: 2 huruf awal kode Product Master. Pilih yang belum dipakai type lain.
   - **Standard / custom item prefix**: lihat prefix Item No BC di panjang standar (3000, 3300, 5200, 6000) dan panjang lain.
     Beda → isi keduanya. Sama → kosongkan keduanya.
4. **Save**. Type code dan prefix terkunci setelah ini; hanya nama dan status yang bisa diubah.
5. Lanjut ke **BC Mapping**: arahkan prefix atau panel code BC ke panel type baru.

### Contoh dari data BC

**Contoh 1: XS (prefix beda untuk standar dan custom).**

| Item No BC | Panjang | Description |
|---|---|---|
| `PS10064076003000N00` | 3000 (standar) | Standard Hollow (NW) |
| `PS10064076005200N00` | 5200 (standar) | Standard Hollow (NW) |
| `PC10064076001240N00` | 1240 (custom) | Custom Hollow (NW) |

Prefix BC berbeda: `PS` di panjang standar, `PC` di panjang lain. Product Master staging memakai `PX`
(`PX1504002100XXXXN00`). Isian:

| Type code | Panel type | Product prefix | Standard item prefix | Custom item prefix |
|---|---|---|---|---|
| `XS` | XS | `PX` | `PS` | `PC` |

BC Mapping: prefix `PS` → XS dan `PC` → XS.

**Contoh 2: G8T10 (satu prefix untuk semua panjang, panel code BC).**

| Item No BC | Panel code | Panjang | Description |
|---|---|---|---|
| `PG20064146002800N0A` | G8T10 | 2800 | Lintel and Stiffener |
| `PG20064146003200N0A` | G8T10 | 3200 | Lintel and Stiffener |
| `PG20064146004650W4A` | G8T10 | 4650 | Lintel and Stiffener |

Semua 448 item lintel di staging memakai `PG`, termasuk yang panjangnya standar, jadi item prefix dikosongkan. BC
mengirim panel code `G8T10`, jadi type code memakai itu. Isian:

| Type code | Panel type | Product prefix | Standard item prefix | Custom item prefix |
|---|---|---|---|---|
| `G8T10` | G8T10 Lintel & Stiffener | `PG` | (kosong) | (kosong) |

BC Mapping: panel code `G8T10` → panel type G8T10, groove 0. Hasil: Product Master `PG2006414600XXXXN0A`.
G2R1 juga memakai prefix `PG`, jadi yang membedakan keduanya adalah panel code BC, bukan prefix. Di seed keduanya
`PG`; panel type baru yang dibuat lewat form tetap harus memakai prefix sendiri.

**Contoh 3: 4 Groove Hollow U8004 (bukan panel type baru).**

| Item No BC | Panel code | Description |
|---|---|---|
| `PC10064046002600N0B` | U8004 | 4 Groove Hollow (N) |
| `PC10064046005800R4B` | U8004 | 4 Groove Hollow (W) |

Prefix-nya `PC`, sama dengan XS. Ini XS dengan 4 groove, jadi **jangan** buat panel type. Isi di BC Mapping saja:
panel code `U8004` → panel type kosong (ikut prefix = XS), groove 4; tail `N0B` → Non Wire, tail `R4B` → Wired, 45.
Hasil: Product Master `PX1006404600XXXXN0B`, Groove Count 4.

**Contoh 4: XS Waterproof (satu prefix, tanpa panel code).**

| Item No BC | Panjang | Description |
|---|---|---|
| `PW10064076000960W30` | 960 | Water Proofing Hollow (W) |
| `PW10040076001330W30` | 1330 | Water Proofing Hollow (W) |

Satu prefix `PW` untuk semua panjang. Isian: type code `XS_WATERPROOF`, panel type `XS Waterproof`, product prefix `PW`,
item prefix kosong. BC Mapping: prefix `PW` → XS_WATERPROOF.

## 3. Mengisi BC Mapping

Urutan sistem membaca satu item BC:

1. **R4** Item No cocok pola aksesori → aksesori, selesai.
2. **R5** dimensi BC harus bilangan bulat dan lebar/panjang > 0. Kalau gagal, perbaiki di BC (tidak bisa lewat mapping).
3. **R1a** panel code BC ada di tabel panel code → pakai panel type (kalau diisi) dan groove-nya.
4. **R1** kalau panel code tidak memberi panel type → panel type dari prefix.
5. **R2** tail literal (cocok terpanjang) → wire type dan wire code. Kalau tidak ada, pola huruf + 2 digit (**R3** kode
   tebal harus terdaftar).

Bagian **How it works** di bawah **How to fill Panel Types** menunjukkan contoh Item No `PG` dari kedua tipe.
Kode `panel` membedakan G2R1 dan G8T10. Pada mapping bawaan, item dengan prefix `PG` jatuh ke G2R1 jika R1a
tidak menghasilkan tipe.

Ketiga Item No di bawah diambil dari BC Production SG dan lolos simulasi impor Product Master di mock.

| BC Item No | BC `panel` | Product Master hasil impor mock |
|---|---|---|
| `PG10064076003000N00` | `G2R1` | `PG1006407600XXXXN00` |
| `PG20064146002800N0A` | `G8T10` | `PG2006414600XXXXN0A` |
| `PG20064146004650W4A` | `G8T10` | `PG2006414600XXXXW4A` |

| Tabel | Kunci | Isi | Contoh |
|---|---|---|---|
| BC panel code → panel type / groove (R1a) | panel code BC, 2–8 karakter | panel type (boleh kosong = ikut prefix), groove 0–9 | `G8T10` → G8T10, 0 · `U8004` → (prefix), 4 |
| Panel prefix → panel type (R1) | 2 huruf awal Item No | panel type aktif | `PC` → XS · `PG` → G2R1 |
| Wire letter → wire type (R2) | 1 huruf | Wired / V Shape / Twelve / Rear | `W` → Wired · `F` → Rear |
| Literal tail → wire type / wire code (R2) | akhir Item No, 2–4 karakter | wire type; wire code untuk tail wired | `N0B` → Non Wire · `R3B` → Wired, 30 |
| Wire thickness codes (R3) | daftar | kode 2 digit | 30, 45, 54, 60 |
| Standard lengths (R6) | daftar | mm | 3000, 3300, 5200, 6000 |
| Accessory pattern (R4) | regex | | `^2[0-9]{7}$` |

Produk hasil import menyimpan tail BC apa adanya: `PC10040046000100N0B` menjadi Product Master
`PX1004004600XXXXN0B` dengan Groove Count 4. Groove Count tampil read-only di Product Master.

## 4. Langkah saat ada item BC yang di-skip

1. Buka **Product → Import From BC** atau **BC Integration Logs**, lihat aturan yang gagal (R1, R2, R3, R5).
2. Klik **Add mapping**. Editor membuka tabel yang tepat dengan kunci sudah terisi (panel code, prefix, atau tail).
3. Cek item itu di BC: `panel`, `description`, `description2`, `wiredNonWired`.
4. Tentukan isinya:
   - **Panel code baru** → dari description: "N Groove Hollow" = groove N; "Lintel and Stiffener" = panel type
     sendiri, groove 0. Kalau perlu panel type baru, buat dulu di Panel Types.
   - **Prefix baru** → panel type yang memang memakai prefix itu.
   - **Tail baru** → `N…` / "(N)" / `Non-Wired` = Non Wire. `W…` atau `R…` dengan description2 "W-…" = Wired, dengan
     wire code dari digit (3 → 30, 4 → 45).
5. **Check BC Item** di atas editor untuk menguji item yang sama sebelum menyimpan.
6. **Save mapping**, lalu import lagi atau **Sync From BC**, dan cek log terbaru.

## 5. Yang masih perlu konfirmasi BC

- Wire code untuk tail W/R (`W3A`, `W4A`, `W3D`, `W4D`, `R3B`, `R4B`, `R3C`, `R4C`) dibaca dari digit (3 = 30, 4 = 45);
  BC tidak menyebutnya langsung. `R` diperlakukan sebagai Wired, bukan Rear (Rear = `F`).
- Item `PC15000006000100W30` panjangnya 0 di BC (R5). Harus diperbaiki di BC.
