#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

ENV_FILE="${ENV_FILE:-.env}"
TARGET_ENV="${TARGET_ENV:-}"

source "$ROOT_DIR/tools/staging-reset/env_loader.sh"
load_env_file "$ENV_FILE"

APP_ENV="${TARGET_ENV:-${APP_ENV:-development}}"
STORAGE_PROVIDER="${STORAGE_PROVIDER:-}"
AWS_BUCKET="${AWS_BUCKET:-}"
AWS_REGION="${AWS_REGION:-}"
AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
DB_HOST="${DB_HOST:-}"
DB_NAME="${DB_NAME:-}"

mask_access_key() {
  local key="$1"
  if [[ -z "$key" ]]; then
    echo "(not set)"
    return
  fi

  if (( ${#key} <= 8 )); then
    echo "$key"
    return
  fi

  echo "${key:0:4}...${key: -4}"
}

echo "=== Reset Target ==="
echo "ENV_FILE         : $ENV_FILE"
echo "APP_ENV          : $APP_ENV"
echo "DB_HOST          : $DB_HOST"
echo "DB_NAME          : $DB_NAME"
echo "STORAGE_PROVIDER : $STORAGE_PROVIDER"
echo "AWS_BUCKET       : $AWS_BUCKET"
echo "AWS_REGION       : $AWS_REGION"
echo "AWS_ACCESS_KEY_ID: $(mask_access_key "$AWS_ACCESS_KEY_ID")"
echo "===================="

if [[ "${CONFIRM_RESET:-}" != "$APP_ENV" ]]; then
  echo "ERROR: Set CONFIRM_RESET=$APP_ENV to continue."
  exit 1
fi

if [[ "$APP_ENV" == "production" && "${ALLOW_PROD_RESET:-}" != "true" ]]; then
  echo "ERROR: Production reset blocked. Set ALLOW_PROD_RESET=true to override."
  exit 1
fi

if [[ "$STORAGE_PROVIDER" != "s3" ]]; then
  echo "ERROR: This reset script only supports STORAGE_PROVIDER=s3."
  exit 1
fi

if [[ -z "$AWS_BUCKET" ]]; then
  echo "ERROR: AWS_BUCKET is empty."
  exit 1
fi

if ! command -v aws >/dev/null 2>&1; then
  echo "ERROR: aws CLI not found."
  exit 1
fi

if ! command -v yarn >/dev/null 2>&1; then
  echo "ERROR: yarn not found."
  exit 1
fi

echo "[preflight] Resolving AWS caller identity ..."
aws_caller_arn="$(aws sts get-caller-identity --query 'Arn' --output text)"
aws_account_id="$(aws sts get-caller-identity --query 'Account' --output text)"
echo "[preflight] AWS_ACCOUNT     : $aws_account_id"
echo "[preflight] AWS_CALLER_ARN  : $aws_caller_arn"

echo "[preflight] Checking access to s3://$AWS_BUCKET ..."
if ! aws s3 ls "s3://$AWS_BUCKET" >/dev/null; then
  echo "ERROR: Cannot access s3://$AWS_BUCKET with the current AWS credentials."
  exit 1
fi

echo
echo "=== Destructive Reset Confirmation ==="
echo "Environment : $APP_ENV"
echo "Database    : $DB_HOST / $DB_NAME"
echo "S3 Bucket   : s3://$AWS_BUCKET"
echo "AWS Caller  : $aws_caller_arn"
echo "Type exactly 'reset $APP_ENV' to continue:"
read -r reset_confirmation
if [[ "$reset_confirmation" != "reset $APP_ENV" ]]; then
  echo "Reset cancelled."
  exit 1
fi

echo "[1/9] Deleting all current objects from s3://$AWS_BUCKET ..."
aws s3 rm "s3://$AWS_BUCKET" --recursive

echo "[2/9] Checking bucket versioning status ..."
versioning_status=""
versioning_err_file="$(mktemp)"
if versioning_status="$(aws s3api get-bucket-versioning \
  --bucket "$AWS_BUCKET" \
  --query 'Status' \
  --output text 2>"$versioning_err_file")"; then
  rm -f "$versioning_err_file"
else
  echo "WARNING: Cannot read bucket versioning status. Continuing without version cleanup."
  cat "$versioning_err_file" >&2
  rm -f "$versioning_err_file"
  versioning_status=""
fi

if [[ "$versioning_status" == "Enabled" || "$versioning_status" == "Suspended" ]]; then
  echo "[3/9] Deleting all object versions ..."
  while true; do
    version_lines="$(aws s3api list-object-versions \
      --bucket "$AWS_BUCKET" \
      --query 'Versions[].[Key,VersionId]' \
      --output text 2>/dev/null || true)"

    if [[ -z "$version_lines" || "$version_lines" == "None" ]]; then
      break
    fi

    while IFS=$'\t' read -r key version_id; do
      [[ -z "${key:-}" || -z "${version_id:-}" ]] && continue
      aws s3api delete-object --bucket "$AWS_BUCKET" --key "$key" --version-id "$version_id" >/dev/null
    done <<< "$version_lines"
  done

  echo "[4/9] Deleting all delete markers ..."
  while true; do
    marker_lines="$(aws s3api list-object-versions \
      --bucket "$AWS_BUCKET" \
      --query 'DeleteMarkers[].[Key,VersionId]' \
      --output text 2>/dev/null || true)"

    if [[ -z "$marker_lines" || "$marker_lines" == "None" ]]; then
      break
    fi

    while IFS=$'\t' read -r key version_id; do
      [[ -z "${key:-}" || -z "${version_id:-}" ]] && continue
      aws s3api delete-object --bucket "$AWS_BUCKET" --key "$key" --version-id "$version_id" >/dev/null
    done <<< "$marker_lines"
  done
else
  echo "[3/9] Skipping version cleanup (bucket versioning not enabled or permission not available)."
  echo "[4/9] Skipping delete-marker cleanup."
fi

echo "[5/9] Recreate database ($APP_ENV) ..."
npx sequelize-cli db:drop --env "$APP_ENV"
npx sequelize-cli db:create --env "$APP_ENV"

echo "[6/9] Run migrations + seeders ($APP_ENV) ..."
npx sequelize-cli db:migrate --env "$APP_ENV"
npx sequelize-cli db:seed:all --env "$APP_ENV"

echo "[7/9] Build dist ..."
yarn build

echo "[8/9] Bootstrap app data ..."
node tools/staging-reset/bootstrap_staging_data.js

echo "[9/9] Run product master import tools ..."
node tools/import-product-master/import_accessory_master_from_list.js
node tools/import-product-master/import_product_master_from_excel.js \
  --apply \
  --file "${IMPORT_PANEL_FILE:-docs/xlsx/Panel_converted_per_product_v3.xlsx}" \
  --batch "${IMPORT_PANEL_BATCH:-300}"

echo "Reset completed successfully."
echo "Import report: $ROOT_DIR/tmp/import_validation_report.csv"
