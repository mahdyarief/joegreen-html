# Penpot spec beku — Mobile Scanner v2

Artefak hasil dump Penpot **sekali jalan**. Implementasi sesudah ini membaca folder ini saja secara offline — **tidak perlu MCP, token, atau koneksi ke Penpot lagi**.

## Isi folder

- `manifest.json` — inventaris 34 papan, token global (warna/font/radius/text style), dan statistik per papan.
- `json/<slug>.json` — pohon shape lengkap per papan: nama layer, posisi/ukuran (`x,y,w,h,bx,by`), `fills` (warna/gradasi/gambar), `strokes`, `shadows`, `radius`, `flex` (arah, padding, gap, align, sizing), `layoutChild`, dan untuk teks: `characters` verbatim + `fontFamily/fontSize/fontWeight/lineHeight/letterSpacing/align`. Field `stats` berisi ringkasan type/warna/font dan daftar teks verbatim berurutan.
- `png/<slug>.png` — render referensi 390×844 per papan untuk perbandingan visual berdampingan dengan screenshot implementasi.

## Sumber dump

- File Penpot: `Joe Green` (`6c030e6b-cac2-81ff-8009-148664f62f1f`), page `Page 1` (`6c030e6b-cac2-81ff-8009-148664f662ae`)
- Tanggal dump: `2026-12-12` · Ukuran papan: `390x844` · Jumlah papan top-level: **34**
- Board yang lebih kecil/inner (mis. `content`, `scrim` di dalam papan bermodal) adalah bagian papan induknya, bukan papan mandiri — dicatat di `manifest.json` pada `source.nestedBoardsExcluded`, tidak dihitung sebagai papan. Tidak ditemukan board top-level di luar ukuran 390×844.

## Token global (paling sering dipakai)

### Warna fill/stroke
- `#0c0c26` — 476
- `#777682` — 438
- `#ffffff` — 377
- `#d3d3d8` — 154
- `#ececec` — 142
- `#1f7a2b` — 128
- `#dc2626` — 106
- `#3bb047` — 95
- `#ebf7ed` — 49
- `#4d4d5c` — 49
- `#f8f8f8` — 46
- `#fbfbfb` — 32
- `#fef2f2` — 32
- `#14804a` — 22
- `#27273e` — 12
- `#8a5a00` — 10
- `#9999a4` — 7
- `#fef6e7` — 6
- `#f5a524` — 6
- `#e8f0f5` — 6

### Font (DM Sans, line-height 1.3 di mana-mana)
- `DM Sans 12/400 lh=1.3` — 97
- `DM Sans 13/600 lh=1.3` — 79
- `DM Sans 11/600 lh=1.3` — 76
- `DM Sans 14/700 lh=1.3` — 65
- `DM Sans 13/700 lh=1.3` — 55
- `DM Sans 12/700 lh=1.3` — 51
- `DM Sans 13/400 lh=1.3` — 47
- `DM Sans 12/600 lh=1.3` — 44
- `DM Sans 15/600 lh=1.3` — 44
- `DM Sans 14/600 lh=1.3` — 42
- `DM Sans 18/700 lh=1.3` — 38
- `DM Sans 15/700 lh=1.3` — 34
- `DM Sans 16/700 lh=1.3` — 28
- `DM Sans 17/700 lh=1.3` — 27
- `DM Sans 11/500 lh=1.3` — 27
- `DM Sans 13/500 lh=1.3` — 20
- `DM Sans 13/400 lh=1.4` — 16
- `DM Sans 15/400 lh=1.3` — 15
- `DM Sans 20/700 lh=1.3` — 11
- `DM Sans 12/500 lh=1.3` — 11

### Radius sudut
- `999` — 724
- `12` — 360
- `16` — 160
- `36` — 136
- `10` — 104
- `8` — 92
- `14` — 84
- `6` — 28
- `20` — 12
- `4` — 8
- `48` — 4
- `24` — 2

### Kombinasi text style terbanyak
- `DM Sans 12/400 lh=1.3 ls=0 color=#777682 align=left` — 94
- `DM Sans 11/600 lh=1.3 ls=0.6 color=#777682 align=left` — 49
- `DM Sans 14/700 lh=1.3 ls=0 color=#0c0c26 align=left` — 49
- `DM Sans 13/600 lh=1.3 ls=0 color=#0c0c26 align=left` — 46
- `DM Sans 15/600 lh=1.3 ls=0 color=#0c0c26 align=left` — 44
- `DM Sans 14/600 lh=1.3 ls=0 color=#0c0c26 align=left` — 42
- `DM Sans 13/400 lh=1.3 ls=0 color=#777682 align=left` — 34
- `DM Sans 18/700 lh=1.3 ls=0 color=#0c0c26 align=left` — 33
- `DM Sans 13/700 lh=1.3 ls=0 color=#0c0c26 align=left` — 29
- `DM Sans 11/500 lh=1.3 ls=0 color=#777682 align=left` — 27
- `DM Sans 12/700 lh=1.3 ls=0 color=#4d4d5c align=left` — 26
- `DM Sans 15/700 lh=1.3 ls=0 color=#0c0c26 align=left` — 24
- `DM Sans 13/600 lh=1.3 ls=0 color=#777682 align=left` — 23
- `DM Sans 16/700 lh=1.3 ls=0 color=#0c0c26 align=left` — 22
- `DM Sans 17/700 lh=1.3 ls=0 color=#ffffff align=left` — 21
- `DM Sans 13/500 lh=1.3 ls=0 color=#0c0c26 align=left` — 19
- `DM Sans 15/400 lh=1.3 ls=0 color=#777682 align=left` — 12
- `DM Sans 12/700 lh=1.3 ls=0 color=#0c0c26 align=left` — 12
- `DM Sans 11/600 lh=1.3 ls=0.5 color=#4d4d5c align=left` — 12
- `DM Sans 12/600 lh=1.3 ls=0 color=#14804a align=left` — 11
- `DM Sans 11/600 lh=1.3 ls=0.5 color=#777682 align=left` — 10
- `DM Sans 12/600 lh=1.3 ls=0 color=#1f7a2b align=left` — 10
- `DM Sans 14/700 lh=1.3 ls=0 color=#1f7a2b align=left` — 9
- `DM Sans 11/700 lh=1.3 ls=0 color=#1f7a2b align=left` — 9
- `DM Sans 20/700 lh=1.3 ls=0 color=#0c0c26 align=left` — 9

## Indeks papan

| # | Papan | JSON | PNG | Shapes | Teks |
|---|---|---|---|---|---|
| 1 | 00 · Catatan Redesign — Mobile Scanner v2 | `json/00-catatan-redesign.json` | `png/00-catatan-redesign.png` | 77 | 32 |
| 2 | 01 · Login — Mobile Scanner v2 | `json/01-login.json` | `png/01-login.png` | 29 | 11 |
| 3 | 02 · Home — Mobile Scanner v2 | `json/02-home.json` | `png/02-home.png` | 95 | 23 |
| 4 | 02d · Home · No permission — Mobile Scanner v2 | `json/02d-home-no-permission.json` | `png/02d-home-no-permission.png` | 44 | 9 |
| 5 | 02c · Home · No activity yet — Mobile Scanner v2 | `json/02c-home-no-activity-yet.json` | `png/02c-home-no-activity-yet.png` | 77 | 16 |
| 6 | 02b · Home · Stock In only (Production Team) — Mobile Scanner v2 | `json/02b-home-stock-in-only-production-team.json` | `png/02b-home-stock-in-only-production-team.png` | 83 | 21 |
| 7 | 03 · Planning — Mobile Scanner v2 | `json/03-planning.json` | `png/03-planning.png` | 129 | 33 |
| 8 | 04 · Adjustment — Mobile Scanner v2 | `json/04-adjustment.json` | `png/04-adjustment.png` | 77 | 20 |
| 9 | 04b · Adjustment · Empty — Mobile Scanner v2 | `json/04b-adjustment-empty.json` | `png/04b-adjustment-empty.png` | 60 | 12 |
| 10 | 05 · Profile — Mobile Scanner v2 | `json/05-profile.json` | `png/05-profile.png` | 76 | 19 |
| 11 | 06 · Scanner (Stock In) — Mobile Scanner v2 | `json/06-scanner-stock-in.json` | `png/06-scanner-stock-in.png` | 100 | 23 |
| 12 | 04c · Add Adjustment · Scan source — Mobile Scanner v2 | `json/04c-add-adjustment-scan-source.json` | `png/04c-add-adjustment-scan-source.png` | 86 | 23 |
| 13 | 06e · Scanner (Stock In) · Scan rejected — Mobile Scanner v2 | `json/06e-scanner-stock-in-scan-rejected.json` | `png/06e-scanner-stock-in-scan-rejected.png` | 108 | 27 |
| 14 | 06d · Scanner (Stock In) · After adjustment — Mobile Scanner v2 | `json/06d-scanner-stock-in-after-adjustment.json` | `png/06d-scanner-stock-in-after-adjustment.png` | 89 | 21 |
| 15 | 06c · Scanner (Stock In) · Adjust bundle — Mobile Scanner v2 | `json/06c-scanner-stock-in-adjust-bundle.json` | `png/06c-scanner-stock-in-adjust-bundle.png` | 115 | 27 |
| 16 | 07 · Plan Detail — Mobile Scanner v2 | `json/07-plan-detail.json` | `png/07-plan-detail.png` | 195 | 56 |
| 17 | 07c · Plan Detail · NIIMBOT print — Mobile Scanner v2 | `json/07c-plan-detail-niimbot-print.json` | `png/07c-plan-detail-niimbot-print.png` | 239 | 63 |
| 18 | 07b · Plan Detail · Select labels — Mobile Scanner v2 | `json/07b-plan-detail-select-labels.json` | `png/07b-plan-detail-select-labels.png` | 180 | 62 |
| 19 | 08 · Review Stock In — Mobile Scanner v2 | `json/08-review-stock-in.json` | `png/08-review-stock-in.png` | 76 | 30 |
| 20 | 11 · Stock History — Mobile Scanner v2 | `json/11-stock-history.json` | `png/11-stock-history.png` | 61 | 23 |
| 21 | 11b · Stock History · Empty — Mobile Scanner v2 | `json/11b-stock-history-empty.json` | `png/11b-stock-history-empty.png` | 46 | 15 |
| 22 | 09 · Create Adjustment — Mobile Scanner v2 | `json/09-create-adjustment.json` | `png/09-create-adjustment.png` | 88 | 31 |
| 23 | 10 · Adjustment Detail — Mobile Scanner v2 | `json/10-adjustment-detail.json` | `png/10-adjustment-detail.png` | 83 | 26 |
| 24 | 12 · Stock Out · Scanner — Mobile Scanner v2 | `json/12-stock-out-scanner.json` | `png/12-stock-out-scanner.png` | 98 | 25 |
| 25 | 13 · Stock Out · Review — Mobile Scanner v2 | `json/13-stock-out-review.json` | `png/13-stock-out-review.png` | 82 | 31 |
| 26 | 14 · Stock Out · Receipt — Mobile Scanner v2 | `json/14-stock-out-receipt.json` | `png/14-stock-out-receipt.png` | 52 | 18 |
| 27 | 03b · Planning · No result — Mobile Scanner v2 | `json/03b-planning-no-result.json` | `png/03b-planning-no-result.png` | 83 | 23 |
| 28 | 09b · Create Adjustment · From Stock In — Mobile Scanner v2 | `json/09b-create-adjustment-from-stock-in.json` | `png/09b-create-adjustment-from-stock-in.png` | 83 | 28 |
| 29 | 09d · Create Adjustment · Crushing — Mobile Scanner v2 | `json/09d-create-adjustment-crushing.json` | `png/09d-create-adjustment-crushing.png` | 71 | 23 |
| 30 | 09e · Create Adjustment · Confirm crushing — Mobile Scanner v2 | `json/09e-create-adjustment-confirm-crushing.json` | `png/09e-create-adjustment-confirm-crushing.png` | 81 | 28 |
| 31 | 09c · Create Adjustment · Repacking — Mobile Scanner v2 | `json/09c-create-adjustment-repacking.json` | `png/09c-create-adjustment-repacking.png` | 83 | 28 |
| 32 | 08d · Stock In Receipt · Done — Mobile Scanner v2 | `json/08d-stock-in-receipt-done.json` | `png/08d-stock-in-receipt-done.png` | 54 | 20 |
| 33 | 08e · Stock In Receipt · Partially completed — Mobile Scanner v2 | `json/08e-stock-in-receipt-partially-completed.json` | `png/08e-stock-in-receipt-partially-completed.png` | 59 | 22 |
| 34 | 08f · Stock In Receipt · Not completed — Mobile Scanner v2 | `json/08f-stock-in-receipt-not-completed.json` | `png/08f-stock-in-receipt-not-completed.png` | 59 | 24 |

## Cara pakai saat implementasi

1. Buka `manifest.json` untuk token global, lalu `json/<slug>.json` papan yang dikerjakan untuk teks verbatim, warna, font, radius, dan flex padding/gap per komponen.
2. Bandingkan dengan `png/<slug>.png` papan yang sama pada keadaan layar yang setara (aktif vs paused, terisi vs kosong).
3. Screenshot implementasi pada viewport 390×844, taruh berdampingan dengan PNG referensi, dan perbaiki selisih visualnya.
4. Jangan dump ulang dari Penpot kecuali desain di Penpot berubah — kalau berubah, dump ulang seluruh folder ini sekaligus agar tetap satu sumber beku.

