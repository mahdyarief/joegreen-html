# Item Mapping Evidence Exporter

Read-only helper untuk export evidence issue mapping BC Item/Product Master dari DB lokal hasil fresh Item sync.

Tool ini:

- membaca `tb_bc_sync_logs` dan `tb_bc_items`;
- tidak call BC API;
- tidak write ke DB;
- menghasilkan workbook Excel untuk PM/BC/client;
- memakai logic issue yang sudah dihasilkan production sync, bukan classifier baru.
- bisa dibatasi ke satu integration run supaya tidak membaca akumulasi log lama.

Mapping lokal tool ini mengikuti revisi JOE-181/184:

- `PC`/`PS` dipetakan ke `XS` dengan ProductMaster prefix `PX`;
- special panel prefix seperti `PW`, `PL`, `PT`, `YW`, `ZL`, `ZT`, `XW`, `UL`, dan `UT` sudah dianggap supported sesuai mapping backend/worker;
- `PG`, `YG`, dan prefix `*G` lain tetap deferred/skipped sampai ada keputusan PM/BC.

## Output

Default output:

```txt
tmp/item-mapping-evidence-{timestamp}.xlsx
```

Workbook sheets:

- `Summary`: total issue per type, arti 1 row, handling sistem, dan action yang dibutuhkan.
- `Unknown Prefix`: BC Item panel yang prefix-nya belum bisa dimapping ke `panelType`.
- `Unknown Wire Tail`: BC Item panel yang tail wire-nya belum masuk mapping final.
- `Dimension Mismatch`: BC Item yang dimensi dari Item No berbeda dengan field dimensi BC.
- `Group Mismatch`: satu ProductMaster group yang punya variasi attribute antar child item.

## Issue Code Meaning

| Issue Code | PM-friendly meaning | Example | Needed action |
| --- | --- | --- | --- |
| `UNKNOWN_PANEL_PREFIX` | Prefix 2 karakter awal Item No belum terdaftar di sistem E-Ordering. | Item No prefix `PG` belum punya mapping ke `panelType`. | PM/BC confirm prefix tersebut harus dimapping ke panel type apa, dibuat tipe baru, atau di-skip. |
| `UNKNOWN_WIRE_TAIL` | Tail/kode wire di akhir Item No belum terdaftar di sistem E-Ordering. | Tail `A99` belum punya mapping ke wire type/wired code. | PM/BC confirm tail tersebut mewakili wire type/wired code apa, atau harus di-skip. |
| `BC_CODE_DIMENSION_MISMATCH` | Dimension fields BC tidak sama dengan komponen dimension di Item No. | Kode Item menunjukkan hollow `10`, tetapi field dimension BC menunjukkan hollow `8`. | PM/BC confirm bahwa dimension fields BC tetap menjadi source of truth walaupun berbeda dari Item No. |
| `GROUP_ATTRIBUTE_MISMATCH` | Attribute Item yang dipakai untuk membentuk satu ProductMaster tidak konsisten antar Item dalam group yang sama. | Beberapa Item dalam satu ProductMaster group punya `description`, `baseUOM`, `kgPerM2`, `panel`, atau `remarks` berbeda. | PM/BC confirm apakah variasi attribute tersebut normal, atau data BC perlu dikoreksi agar konsisten. |

## Sheet Columns

### Summary

| Column | Meaning |
| --- | --- |
| `issueCode` | Kode issue dari sync log. |
| `total` | Jumlah distinct item atau ProductMaster group yang terdampak. |
| `rowRepresents` | Definisi satu row pada detail sheet. |
| `systemHandling` | Cara sistem E-Ordering menangani data tersebut saat sync, ditulis dalam bahasa operasional. |
| `neededAction` | Konfirmasi/action yang perlu diberikan PM/BC/client. |

### Unknown Prefix

| Column | Meaning |
| --- | --- |
| `bcItemNo` | BC Item No. |
| `prefix` | Dua karakter awal Item No. |
| `description` | Description dari BC Item. |
| `bcDimensions` | Ringkasan `T/D/H/W/L` dari field BC. |
| `wireTail` | Tiga karakter akhir Item No. |

### Unknown Wire Tail

| Column | Meaning |
| --- | --- |
| `bcItemNo` | BC Item No. |
| `prefix` | Dua karakter awal Item No. |
| `wireTail` | Tail wire yang belum valid di mapping final. |
| `description` | Description dari BC Item. |
| `bcDimensions` | Ringkasan `T/D/H/W/L` dari field BC. |
| `wiredNonWired` | Field `wiredNonWired` dari BC. |

### Dimension Mismatch

| Column | Meaning |
| --- | --- |
| `bcItemNo` | BC Item No asli dari BC. |
| `eoItemNo` | Item code E-Ordering yang dibentuk sistem dari BC fields. |
| `mismatchFields` | Field dimensi yang berbeda antara parsing Item No dan field BC. |
| `parsedFromBcItemNo` | Dimensi hasil parsing fixed-position dari `bcItemNo`. |
| `bcFieldsUsedBySystem` | Dimensi dari field BC yang sekarang dipakai sistem. |
| `description` | Description dari BC Item. |

### Group Mismatch

| Column | Meaning |
| --- | --- |
| `eoProductMasterCode` | ProductMaster code E-Ordering hasil grouping dari BC fields. |
| `itemCount` | Jumlah BC Item dalam ProductMaster group tersebut. |
| `canonicalBcItemNo` | BC Item yang dipilih sebagai row acuan ProductMaster. |
| `mismatchFields` | Attribute yang punya lebih dari satu value dalam group. |
| `canonicalValues` | Value dari canonical row yang dipakai sistem untuk ProductMaster. |
| `distinctValues` | Value berbeda per field, digabung ringkas. |
| `sampleByDistinctValue` | Contoh `bcItemNo` untuk setiap distinct value. |

Canonical row adalah row acuan yang dipilih sistem ketika beberapa BC Item dalam satu ProductMaster group punya field deskriptif berbeda. Rule saat ini: pilih length paling kecil; jika length sama, pilih `bcItemNo` paling kecil.

Untuk `Group Mismatch`, tool hanya membaca BC Item dengan known panel prefixes agar accessory dan non-panel rows tidak ikut masuk proses grouping.

`--limit` dipush ke query detail sheet, jadi preview kecil tidak perlu mengambil seluruh issue rows dari DB.

## Run

Default:

```bash
node tools/navision/item-mapping-evidence/export-item-mapping-evidence.js
```

Preview dengan limit row per sheet:

```bash
node tools/navision/item-mapping-evidence/export-item-mapping-evidence.js --limit 100
```

Export evidence untuk satu run tertentu:

```bash
node tools/navision/item-mapping-evidence/export-item-mapping-evidence.js --runId 47
```

Export evidence dari ITEM integration run terbaru:

```bash
node tools/navision/item-mapping-evidence/export-item-mapping-evidence.js --latestRun
```

Preview dari ITEM integration run terbaru:

```bash
node tools/navision/item-mapping-evidence/export-item-mapping-evidence.js --latestRun --limit 100
```

Env file explicit:

```bash
node tools/navision/item-mapping-evidence/export-item-mapping-evidence.js --env akses.env
```

Output directory explicit:

```bash
node tools/navision/item-mapping-evidence/export-item-mapping-evidence.js --outputDir docs/navision/vendor-questions/item-mapping-evidence
```

Exact output file:

```bash
node tools/navision/item-mapping-evidence/export-item-mapping-evidence.js --output tmp/item-mapping-evidence.xlsx
```

## Recommended Flow

1. Clear ITEM mapping logs if fresh evidence is needed.
2. Run fresh Item sync sampai worker selesai dan queue idle.
3. Run this exporter.
4. Review workbook singkat sebelum share ke PM/BC/client.

Fresh evidence optional cleanup:

```sql
DELETE FROM tb_bc_sync_logs
WHERE entityType = 'ITEM'
  AND reasonCode IN (
    'UNKNOWN_PANEL_PREFIX',
    'UNKNOWN_WIRE_TAIL',
    'BC_CODE_DIMENSION_MISMATCH',
    'GROUP_ATTRIBUTE_MISMATCH'
  );
```

## Env

Default env file:

```txt
akses.env
```

Required DB keys:

- `DB_NAME`
- `DB_USERNAME`
- `DB_PASSWORD`
- `DB_PORT`

Optional:

- `DB_HOST`, default `127.0.0.1`
