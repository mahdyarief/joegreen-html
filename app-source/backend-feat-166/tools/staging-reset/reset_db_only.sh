#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

ENV_FILE="${ENV_FILE:-.env}"
TARGET_ENV="${TARGET_ENV:-}"

source "$ROOT_DIR/tools/staging-reset/env_loader.sh"
load_env_file "$ENV_FILE"

APP_ENV="${TARGET_ENV:-${APP_ENV:-development}}"
DB_HOST="${DB_HOST:-}"
DB_NAME="${DB_NAME:-}"

echo "=== DB-Only Reset Target ==="
echo "ENV_FILE: $ENV_FILE"
echo "APP_ENV : $APP_ENV"
echo "DB_HOST : $DB_HOST"
echo "DB_NAME : $DB_NAME"
if [[ -n "${COPY_INTERNAL_RBAC_FROM_DB:-}" ]]; then
  echo "RBAC copy source DB : $COPY_INTERNAL_RBAC_FROM_DB"
fi
echo "============================"

if [[ "${CONFIRM_RESET:-}" != "$APP_ENV" ]]; then
  echo "ERROR: Set CONFIRM_RESET=$APP_ENV to continue."
  exit 1
fi

if [[ "$APP_ENV" == "production" && "${ALLOW_PROD_RESET:-}" != "true" ]]; then
  echo "ERROR: Production reset blocked. Set ALLOW_PROD_RESET=true to override."
  exit 1
fi

if [[ -z "$DB_NAME" ]]; then
  echo "ERROR: DB_NAME is empty."
  exit 1
fi

if ! command -v yarn >/dev/null 2>&1; then
  echo "ERROR: yarn not found."
  exit 1
fi

echo
echo "=== Destructive DB Reset Confirmation ==="
echo "Environment : $APP_ENV"
echo "Database    : $DB_HOST / $DB_NAME"
echo "Storage     : skipped"
echo "Excel import : skipped"
echo "Type exactly 'reset db $APP_ENV' to continue:"
read -r reset_confirmation
if [[ "$reset_confirmation" != "reset db $APP_ENV" ]]; then
  echo "Reset cancelled."
  exit 1
fi

echo "[1/6] Recreate database ($APP_ENV) ..."
npx sequelize-cli db:drop --env "$APP_ENV"
npx sequelize-cli db:create --env "$APP_ENV"

echo "[2/6] Run migrations ($APP_ENV) ..."
npx sequelize-cli db:migrate --env "$APP_ENV"

echo "[3/6] Run seeders ($APP_ENV) ..."
npx sequelize-cli db:seed:all --env "$APP_ENV"

echo "[4/6] Build dist ..."
yarn build

echo "[5/6] Bootstrap app data ..."
node tools/staging-reset/bootstrap_staging_data.js

if [[ -n "${COPY_INTERNAL_RBAC_FROM_DB:-}" ]]; then
  echo "[6/6] Copy internal RBAC/account data ..."
  node tools/staging-reset/copy_internal_rbac_from_db.js
else
  echo "[6/6] Copy internal RBAC/account data ... skipped"
fi

echo "DB-only reset completed successfully."
