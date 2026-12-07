# Product Master Import Tool

**Overview**
This tool imports PANEL Product Master data from an Excel file into `tb_product_master`. It validates input, generates code/spec using the shared helper from `dist`, normalizes specific values, and produces a CSV report for invalid/duplicate/normalized rows.

**Prerequisites**
- `dist/` must be up-to-date. Run `yarn build` before running the tool.
- `xlsx` devDependency installed. Run `yarn install` after pulling changes.
- DB config must be set via `.env` (same as app runtime).

**Usage**
- Dry-run validation only:
```bash
node tools/import-product-master/import_product_master_from_excel.js --check --file docs/xlsx/Panel_converted_per_product_v3.xlsx
```
- Apply import:
```bash
node tools/import-product-master/import_product_master_from_excel.js --apply --file docs/xlsx/Panel_converted_per_product_v3.xlsx --batch 300
```
- Optional filter by sheet:
```bash
node tools/import-product-master/import_product_master_from_excel.js --check --file docs/xlsx/Panel_converted_per_product_v3.xlsx --sheet "75mm Hollow Panel"
```

**Accepted Columns (must match header names)**
- `Product name`
- `Product thickness dll`
- `Panel Type`
- `Wire/non wire`
- `Min Length`
- `Max Length`
- `Wired Thickness`
- `Dry weight`
- `Remark`

**Accepted Values and Formats**
- `Panel Type`: `X5`, `X3`, `X2`, `X1`, `UL`
- `Product thickness dll`: `^(T|L)?\d{3}/\d{2}/\d{2}/\d{3}$`
- `Wire/non wire`: `Wired`, `NW`
- `Wired Thickness`: `3`, `4.5`, `6`, or `-`
- `Min Length`: numeric, `0` allowed (will be normalized to `50`)
- `Max Length`: numeric, must be >= `Min Length`
- `Dry weight`: numeric, `-` treated as `0`

**Validation Rules**
- Missing headers cause a sheet-level error.
- Invalid `Panel Type` or `Product thickness dll` format causes row error.
- `Wired Thickness` is required when `Wire/non wire` is `Wired`.
- `Dry weight` of `-` is normalized to `0`.
- `Min Length` of `0` is normalized to `50`.

**Transformation Rules**
- `T`/`L` prefix in `Product thickness dll` is stored in `description` as `Shape: T` or `Shape: L`.
- `Remark` goes to `notes`.
- `code` and `displaySpecification` are generated using `dist/usecases/productMaster/ProductMasterHelper.js`.
- `status = INACTIVE`, `everPublished = false`, `isImported = true`.
- `unitOfMeasure = PC`, `lengthStepMm = 50`.
- `minLengthMm` uses normalized value (`0 -> 50`).

**Duplicate Handling**
- Duplicate is identified by unique `code`.
- On duplicate, non-code fields are updated via bulk upsert:
  - `minLengthMm`, `maxLengthMm`, `dryWeightPerM2`, `lengthStepMm`, `unitOfMeasure`,
  - `description`, `displaySpecification`, `notes`, `isImported`, `updatedAt`.

**Report**
- Output: `tmp/import_validation_report.csv`
- Includes `INVALID`, `DUPLICATE_EXCEL`, `REPLACED`, and `NORMALIZED` rows with reasons and raw data.

**Performance**
- Bulk upsert with `--batch` size (default 300).
- Preloads existing codes for efficient upsert.
