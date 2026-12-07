# SO Test Candidate Finder

Utility read-only untuk mencari BSO line yang bisa dipakai untuk smoke test create SO ke BC.

Tool ini tidak membuat SO staging row, tidak memanggil `CreateSOFromStaging`, dan tidak mengurangi quantity/availability di BC.

## Tujuan

- Scan BSO header dan BSO line dari BC.
- Cek availability setiap BSO line memakai `JGPIntegrationMgt_fnGetBSOLineLineAvailability`.
- Menampilkan kandidat line yang availability-nya cukup untuk smoke test SO.
- Membantu mencari customer berbeda untuk test duplicate `customerPoNo`.
- Memprioritaskan BSO line dengan `outstandingQuantity > 0` agar scan lebih cepat, tetapi validasi final tetap memakai availability function.

## Environment

Tool membaca env dari:

- `.env`
- `docs/navision/http/.env`

Env yang dibutuhkan:

- `BC_TENANT_ID`
- `BC_ENVIRONMENT`
- `BC_CLIENT_ID`
- `BC_CLIENT_SECRET`
- `BC_SCOPE` optional, default `https://api.businesscentral.dynamics.com/.default`

`companyId` sengaja dikirim lewat argument supaya switching company BC eksplisit.

## Company ID UAT

Marketing SG:

```txt
c09f54b5-e656-ef11-bfe2-6045bd200afc
```

Precast MY:

```txt
865506fc-e656-ef11-bfe2-6045bd200afc
```

## Cara Run

PowerShell:

```powershell
cd D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping

node tools\navision\so-test-candidates\find-so-test-candidates.js `
  --companyId c09f54b5-e656-ef11-bfe2-6045bd200afc `
  --minAvailability 1 `
  --limit 30
```

Catatan PowerShell:

- Gunakan backtick ``` ` ``` untuk lanjut baris.
- Backtick harus menjadi karakter terakhir di baris, jangan ada spasi setelahnya.
- Kalau tidak mau multiline, command bisa ditulis satu baris.

Git Bash:

```bash
node tools/navision/so-test-candidates/find-so-test-candidates.js \
  --companyId c09f54b5-e656-ef11-bfe2-6045bd200afc \
  --minAvailability 1 \
  --limit 30
```

Precast MY:

```bash
node tools/navision/so-test-candidates/find-so-test-candidates.js \
  --companyId 865506fc-e656-ef11-bfe2-6045bd200afc \
  --minAvailability 1 \
  --limit 30
```

## Cari Customer Berbeda

Gunakan `--distinctCustomers` kalau mau test `customerPoNo` yang sama pada customer berbeda.

Contoh cari 3 customer berbeda di Marketing SG:

PowerShell:

```powershell
node tools\navision\so-test-candidates\find-so-test-candidates.js `
  --companyId c09f54b5-e656-ef11-bfe2-6045bd200afc `
  --minAvailability 1 `
  --distinctCustomers 3 `
  --maxBso 914 `
  --maxChecks 2000 `
  --concurrency 3
```

Git Bash:

```bash
node tools/navision/so-test-candidates/find-so-test-candidates.js \
  --companyId c09f54b5-e656-ef11-bfe2-6045bd200afc \
  --minAvailability 1 \
  --distinctCustomers 3 \
  --maxBso 914 \
  --maxChecks 2000 \
  --concurrency 3
```

Contoh lebih kecil untuk coba awal:

PowerShell:

```powershell
node tools\navision\so-test-candidates\find-so-test-candidates.js `
  --companyId c09f54b5-e656-ef11-bfe2-6045bd200afc `
  --minAvailability 1 `
  --distinctCustomers 2 `
  --maxBso 100 `
  --maxChecks 300 `
  --concurrency 3
```

Git Bash:

```bash
node tools/navision/so-test-candidates/find-so-test-candidates.js \
  --companyId c09f54b5-e656-ef11-bfe2-6045bd200afc \
  --minAvailability 1 \
  --distinctCustomers 2 \
  --maxBso 100 \
  --maxChecks 300 \
  --concurrency 3
```

Catatan:

- Saat `--distinctCustomers` dipakai, script memprioritaskan 1 kandidat valid per customer.
- Script berhenti ketika jumlah customer berbeda sudah terpenuhi, atau ketika mencapai `--maxChecks`.
- `--maxBso` dan `--maxChecks` tetap penting sebagai safety cap agar scan tidak berjalan tanpa batas.

## Output JSON

Print JSON:

```bash
node tools/navision/so-test-candidates/find-so-test-candidates.js \
  --companyId c09f54b5-e656-ef11-bfe2-6045bd200afc \
  --minAvailability 1 \
  --limit 30 \
  --json
```

PowerShell export ke file JSON:

```powershell
node tools\navision\so-test-candidates\find-so-test-candidates.js `
  --companyId c09f54b5-e656-ef11-bfe2-6045bd200afc `
  --minAvailability 1 `
  --maxBso 914 `
  --maxChecks 500 `
  --concurrency 3 `
  --json `
  --quiet > so-test-candidates.json
```

## Options

- `--companyId`
  Required. Company ID BC yang mau discan.
- `--tenantId`
  Optional. Default dari `BC_TENANT_ID`.
- `--environment`
  Optional. Default dari `BC_ENVIRONMENT`.
- `--minAvailability`
  Optional. Default `1`.
- `--limit`
  Optional. Default `30`. Maksimal jumlah kandidat valid yang ditampilkan.
- `--distinctCustomers`
  Optional. Target jumlah customer berbeda. Jika dipakai, script menampilkan 1 kandidat valid per customer.
- `--maxBso`
  Optional. Default `80`. Maksimal jumlah BSO header yang discan.
- `--maxChecks`
  Optional. Default `120`. Maksimal jumlah BSO line yang dicek ke availability function.
- `--concurrency`
  Optional. Default `4`. Jumlah availability check yang jalan paralel.
- `--json`
  Optional. Print output JSON.
- `--quiet`
  Optional. Matikan progress log.

## Progress Log

Saat command berjalan, tool menampilkan progress ke terminal:

```txt
[progress] Company loaded: JOE Green Marketing Pte Ltd
[progress] Fetching BSO headers, maxBso=914
[progress] Fetched BSO headers: 914
[progress] Collected usable BSO lines: 1234
[progress] Availability check queue: 500/1234 lines
[progress] Checked 30/500; candidates=1; distinctCustomers=1
```

Progress log ditulis ke stderr, jadi output `--json` tetap aman diarahkan ke file. Gunakan `--quiet` untuk mematikan progress log.

## Arti Output

Contoh:

```txt
Customer: C-00223 | Example Customer
- BSO BSO-JGMPL24-00028 line 67500
  Item: PCxxxx | Joe Green Wall Panel
  Availability: 30.24 M2
  Second UOM: PC | line quantity2nd 10
  Suggested payload: quantity=1.89 M2, quantity2nd=1 PC
```

Catatan:

- `Availability` mengikuti UOM utama BSO line, bukan selalu PC.
- Untuk panel, UOM utama bisa `M2`, sedangkan `PC` bisa muncul sebagai second UOM.
- Jika panel line memiliki `width` dan `length`, tool bisa menyarankan konversi `1 PC` ke `M2`.
- `Suggested payload` hanya bantuan awal untuk smoke test. Tetap cek ulang sebelum membuat staging row.

## Cara Pakai Untuk Test customerPoNo

1. Run tool untuk Marketing SG atau Precast MY.
2. Cari 2 kandidat dari customer berbeda.
3. Copy BSO no, line no, UOM, dan suggested payload ke file HTTP smoke.
4. Gunakan `customerPoNo` yang sama untuk kedua percobaan SO.
5. Jika SO kedua gagal, berarti BC memperlakukan `customerPoNo` sebagai unique global.
6. Jika SO kedua sukses, uniqueness kemungkinan per customer atau dikontrol rule BC lain.
