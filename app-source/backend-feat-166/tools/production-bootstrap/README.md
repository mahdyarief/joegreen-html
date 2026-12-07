# Production Database Bootstrap

One-time procedure to initialize the JoeGreen production database and copy
approved internal RBAC/account data from staging.

This procedure intentionally does not:

- reset or delete S3 objects;
- import Product Master or Item data;
- copy customers, customer accounts, projects, orders, uploads, QR, stock, or
  BC integration data;
- run `tools/staging-reset/reset_env.sh` or
  `tools/staging-reset/reset_db_only.sh`.

Run all commands from the backend root using Git Bash.

```bash
cd /d/Work/Nusantech/JoeGreen/QR/backend-166-crt-integration-mapping
```

## Current Safety Limitations

- `db:migrate` is rerunnable. Sequelize skips migrations already recorded in
  `SequelizeMeta`.
- `db:create` is not rerunnable when the database already exists.
- `db:seed:all` is for a new database only. The role seeder uses a plain bulk
  insert and the project does not persist seeder execution history.
- `bootstrap_staging_data.js` is for a new database only. It always tries to
  create `admin@gmail.com` and will fail if that email already exists.
- The bootstrap currently contains a default admin password. Change the admin
  password immediately and do not rerun the bootstrap on an initialized DB.
- Delivery setting bootstrap overwrites existing delivery settings with
  defaults when rerun.
- RBAC copy is additive, but rerunning it overwrites copied account fields from
  staging, including password hash, full name, status, role, and `deletedAt`.

## Prerequisites

- Git Bash, Node.js, Yarn, and project dependencies are available.
- The operator can open SSH tunnels to both database environments.
- Production and staging database credentials are available.
- The production DB user has schema migration privileges.
- If `db:create` is needed, the production DB user also has create-database
  privileges.
- The checked-out commit is the exact version intended for production.

## 1. Open Both SSH Tunnels

Keep each command running in a separate terminal. The database host after `-L`
is resolved from the corresponding SSH server.

```bash
# Terminal 1: staging is exposed locally on port 33061
ssh -N -L 33061:<staging-db-host>:3306 <ssh-user>@<staging-server>

# Terminal 2: production is exposed locally on port 33062
ssh -N -L 33062:<production-db-host>:3306 <ssh-user>@<production-server>
```

Use `127.0.0.1` as `<staging-db-host>` or `<production-db-host>` when MySQL is
running directly on its SSH server. Both tunnels must remain active during the
copy because the tool opens source and target connections concurrently.

## 2. Prepare the Bootstrap Environment

Create the local credential file from the tracked template:

```text
env/production-bootstrap.env.example
```

Store the real values in:

```text
env/production-bootstrap.env
```

The real file is ignored by Git. Do not add SSH credentials to this file; SSH
tunnels are opened separately.

In a new Git Bash session, export the environment:

```bash
source tools/staging-reset/env_loader.sh
load_env_file env/production-bootstrap.env
unset DB_SOCKET_PATH
```

The loader resolves the real Node.js executable and bypasses interactive Git
Bash aliases such as `winpty node`, which cannot parse redirected stdin.

The exported variables apply only to the current terminal and its child
processes. Run all remaining commands in the same terminal.

Confirm the non-secret target values before continuing:

```bash
printf 'APP_ENV=%s\nDB_HOST=%s\nDB_PORT=%s\nDB_NAME=%s\nSOURCE_DB=%s\n' \
  "$APP_ENV" \
  "$DB_HOST" \
  "$DB_PORT" \
  "$DB_NAME" \
  "$COPY_INTERNAL_RBAC_FROM_DB"
```

Expected values:

- target host `127.0.0.1` and target port `33062`;
- source host `127.0.0.1` and source port `33061`;
- different staging and production database names.

## 3. Verify Both Database Endpoints

Verify each tunnel before any write command. Do not place passwords directly in
the command; let the MySQL CLI prompt for them.

```bash
mysql -h 127.0.0.1 -P 33061 -u "$RBAC_SOURCE_DB_USERNAME" -p \
  -e "SELECT @@hostname AS serverHost, @@port AS serverPort;"

mysql -h 127.0.0.1 -P 33062 -u "$DB_USERNAME" -p \
  -e "SELECT @@hostname AS serverHost, @@port AS serverPort;"
```

Stop if the endpoints are not the expected staging and production servers.

## 4. Build

The bootstrap script loads compiled modules from `dist/`.

```bash
yarn install --frozen-lockfile
yarn build
```

## 5. Create the Database When Needed

Run this only when the production database does not exist and DB creation is not
owned by infrastructure provisioning:

```bash
npx sequelize-cli db:create --env production
```

Skip this command when the database already exists.

## 6. Run Migrations

Review migration status first:

```bash
npx sequelize-cli db:migrate:status --env production
```

Apply pending migrations:

```bash
npx sequelize-cli db:migrate --env production
```

Run the status command again and confirm every expected migration is `up`:

```bash
npx sequelize-cli db:migrate:status --env production
```

## 7. Seed and Bootstrap a New Database

Run these commands exactly once, only when the production database is new and
the application tables are empty:

```bash
npx sequelize-cli db:seed:all --env production
node tools/staging-reset/bootstrap_staging_data.js
```

After bootstrap, immediately replace the default admin password through the
approved account recovery or account administration flow.

Do not run these commands when roles, system settings, or the default admin have
already been initialized.

## 8. Copy Internal RBAC and Accounts

Run the copy after migrations, seed, and bootstrap succeed:

```bash
node tools/staging-reset/copy_internal_rbac_from_db.js
```

The copy runs in one target transaction and refuses to run when source and
target resolve to the same host, port, and database name.

It copies:

- custom roles where `roleType = INTERNAL`, excluding seeded role names;
- role-permission assignments for copied custom roles;
- accounts where `CustomerId IS NULL`, excluding preserved emails;
- existing account password hashes and account status fields.

It does not copy:

- permission master rows; target permission registry remains authoritative;
- seeded roles `Admin`, `Customer Creator`, and `Customer Approver`;
- emails listed in `RBAC_PRESERVE_ACCOUNT_EMAILS`;
- customer accounts or other business and transaction data.

Identity behavior:

- a new account or custom role keeps its staging UUID;
- if an account email already exists in production, the production UUID remains;
- if a role name already exists in production, the production UUID remains;
- permissions are mapped by permission `code`;
- account roles are mapped by role `name`.

## 9. Post-Run Verification

Check the production counts and inspect internal accounts without selecting
password hashes:

```bash
mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USERNAME" -p "$DB_NAME" -e "
SELECT COUNT(*) AS roles FROM tb_role;
SELECT COUNT(*) AS permissions FROM tb_permission;
SELECT COUNT(*) AS rolePermissions FROM tb_role_permission;
SELECT id, email, fullName, status, RoleId, deletedAt
FROM tb_account
WHERE CustomerId IS NULL
ORDER BY email;
"
```

Confirm that:

- migration status is fully `up`;
- the preserved production admin still has its production credentials;
- expected staging internal accounts exist;
- copied custom roles have the expected permission codes;
- no customer or transaction data was copied.

## Rerun Rules

For an existing production database:

```bash
npx sequelize-cli db:migrate:status --env production
npx sequelize-cli db:migrate --env production
```

Do not rerun `db:create`, `db:seed:all`, or
`bootstrap_staging_data.js`. Rerun the RBAC copy only after reviewing which
production fields will be overwritten from staging.
