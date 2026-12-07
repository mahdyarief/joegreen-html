# Staging/Env Reset Tool

This folder contains a one-shot reset flow that uses the main project `.env` by default.
Set `ENV_FILE` to target another environment file without copying it to `.env`.

## What It Does

`reset_env.sh` runs these steps in order:

1. Delete all objects in S3 bucket from `.env` (`AWS_BUCKET`)
2. Try to detect S3 bucket versioning status
3. Delete all object versions and delete markers (for versioned buckets, if IAM allows)
4. Recreate DB (`drop/create`) using `sequelize-cli --env $APP_ENV`
5. Run migrations and seeders
6. Build `dist/`
7. Run bootstrap use cases:
   - `SyncPermissionsUseCase`
   - `SeedDeliverySettingsUseCase`
   - `CreateAccountUseCase` (default admin)
8. Run product imports:
   - `tools/import-product-master/import_accessory_master_from_list.js`
   - `tools/import-product-master/import_product_master_from_excel.js`

## Requirements

- The selected environment file exists (`.env` by default)
- `STORAGE_PROVIDER=s3`
- `AWS_BUCKET` is set
- `aws` CLI is installed and authenticated
- `yarn` available
- DB credentials in `.env` are valid

Before destructive steps run, the script prints:
- `AWS_BUCKET` and masked `AWS_ACCESS_KEY_ID` from `.env`
- AWS caller identity from `aws sts get-caller-identity`
- a bucket access preflight for `s3://$AWS_BUCKET`

Optional IAM permissions for full versioned-bucket cleanup:
- `s3:GetBucketVersioning`
- `s3:ListBucketVersions`
- `s3:DeleteObjectVersion`

## Safety Guard

Script only runs when:

```bash
CONFIRM_RESET=$APP_ENV
```

For production, script is additionally blocked unless:

```bash
ALLOW_PROD_RESET=true
```

If required guard values are not set correctly, script exits immediately.

## Usage

From project root:

```bash
chmod +x tools/staging-reset/reset_env.sh
TARGET_ENV=staging CONFIRM_RESET=staging tools/staging-reset/reset_env.sh
```

Target a specific environment file with an explicit reset label:

```bash
ENV_FILE=env/staging-my.env \
TARGET_ENV=staging \
CONFIRM_RESET=staging \
tools/staging-reset/reset_db_only.sh
```

`TARGET_ENV` controls the Sequelize environment and reset guard. It is useful
when a deployment environment file uses `APP_ENV=production` but the target is
still a non-production staging database.

Optional import overrides:

```bash
CONFIRM_RESET=staging \
TARGET_ENV=staging \
IMPORT_PANEL_FILE=docs/xlsx/Panel_converted_per_product_v3.xlsx \
IMPORT_PANEL_BATCH=300 \
tools/staging-reset/reset_env.sh
```

## DB-Only Reset for BC UAT Smoke

Use `reset_db_only.sh` when you need a clean database for BC integration testing
but do not want to delete S3 files and do not want to import product Excel data.

What it runs:

1. Recreate DB (`drop/create`) using `sequelize-cli --env $APP_ENV`
2. Run migrations
3. Run seeders
4. Build `dist/`
5. Run bootstrap use cases:
   - `SyncPermissionsUseCase`
   - `SeedDeliverySettingsUseCase`
   - `CreateAccountUseCase` (default admin)
6. Optionally copy internal RBAC/account data from another DB when
   `COPY_INTERNAL_RBAC_FROM_DB` is set:
   - custom internal `tb_role` rows
   - `tb_role_permission` rows for copied/custom internal roles
   - internal `tb_account` rows where `CustomerId IS NULL`

What it intentionally skips:

- S3 delete/version cleanup
- Accessory import
- Panel Excel import

Example for a temporary BC routing test DB:

```bash
DB_NAME=joegreen_bc_company_routing_test \
CONFIRM_RESET=development \
TARGET_ENV=development \
tools/staging-reset/reset_db_only.sh
```

Optional internal RBAC/account copy from an existing staging DB:

```bash
COPY_INTERNAL_RBAC_FROM_DB=db_joe_green_staging_bc \
RBAC_SOURCE_DB_HOST=localhost \
RBAC_SOURCE_DB_PORT=33060 \
RBAC_SOURCE_DB_USERNAME=joe_green \
RBAC_SOURCE_DB_PASSWORD='***' \
CONFIRM_RESET=development \
TARGET_ENV=development \
tools/staging-reset/reset_db_only.sh
```

Notes for RBAC copy:

- Source and target database must be different.
- Source DB connection defaults to the target `.env` DB host/port/user/password
  when `RBAC_SOURCE_DB_*` overrides are omitted.
- The copy is additive and idempotent. It inserts/updates source internal
  accounts and custom internal roles, but does not delete target rows.
- Seeded roles are preserved:
  - `Admin`
  - `Customer Creator`
  - `Customer Approver`
- Permissions are not copied. Target permissions from migration/seed/bootstrap
  remain the source of truth.
- Existing seeded role permissions are not deleted or replaced.
- `admin@gmail.com` is preserved by default and is not overwritten. Override
  with `RBAC_PRESERVE_ACCOUNT_EMAILS=email1@example.com,email2@example.com`.
- Customer accounts are not copied.
- Customers, projects, and project-account links are not copied.

Standalone RBAC copy after a reset already happened:

```bash
COPY_INTERNAL_RBAC_FROM_DB=db_joe_green_staging_bc \
node tools/staging-reset/copy_internal_rbac_from_db.js
```

Use `RBAC_SOURCE_DB_HOST`, `RBAC_SOURCE_DB_PORT`, `RBAC_SOURCE_DB_USERNAME`,
and `RBAC_SOURCE_DB_PASSWORD` only when the source DB connection differs from
the target DB connection in `.env`.

After this, populate BC-owned reference data through BC pull sync jobs instead
of Excel import.

Production override (high risk):

```bash
CONFIRM_RESET=production \
TARGET_ENV=production \
ALLOW_PROD_RESET=true \
tools/staging-reset/reset_env.sh
```

## Notes

- Uses `.env` as source of truth for DB and S3 target.
- If versioning permissions are missing, script continues with non-version cleanup and prints warning.
- Designed for destructive reset. Do not run on wrong environment.
- Import validation report is written to:
  - `tmp/import_validation_report.csv`
