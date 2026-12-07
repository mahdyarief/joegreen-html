# BSO Project Code Audit

Read-only helper untuk cek data BC BSO Header sebelum dimaterialize menjadi Project.

Script ini scan `actJGPBSOs` dari `BC_SALES_COMPANY_ID` dan report:

- BSO `no` kosong.
- `projectcode` kosong.
- `projectcode` duplicate.
- `sellToCustomerNo` kosong.
- Field yang melebihi target max length lokal.

## Run

```bash
node tools/navision/bso-project-code-audit/check-bc-bso-project-codes.js --maxRows 1000
```

Output JSON:

```bash
node tools/navision/bso-project-code-audit/check-bc-bso-project-codes.js --maxRows 1000 --json
```

Tulis hasil ke file:

```bash
node tools/navision/bso-project-code-audit/check-bc-bso-project-codes.js --maxRows 1000 --output bso-projectcode-audit.json
```

Tulis otomatis ke folder dengan nama file timestamp:

```bash
node tools/navision/bso-project-code-audit/check-bc-bso-project-codes.js --maxRows 1000 --outputDir tools/navision/bso-project-code-audit/output
```

## Env

Script membaca env dari:

- `.env`
- `docs/navision/http/.env`

Env utama:

- `BC_TENANT_ID`
- `BC_ENVIRONMENT`
- `BC_SALES_COMPANY_ID`
- `BC_CLIENT_ID`
- `BC_CLIENT_SECRET`
- `BC_SCOPE`

## Notes

- Script hanya GET ke BC, tidak write ke BC atau DB lokal.
- Default `--maxRows` adalah `5000`.
- Kalau BC tidak mengirim `@odata.nextLink`, script lanjut paging pakai `$skip`.
- `--outputDir` otomatis membuat file `bc-bso-project-code-audit-{timestamp}.json`.
