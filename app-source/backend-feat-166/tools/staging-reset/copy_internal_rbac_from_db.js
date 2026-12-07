#!/usr/bin/env node

/**
 * Add internal RBAC data from an existing database into the current target DB.
 *
 * Adds:
 * - custom internal tb_role rows
 * - tb_role_permission rows for those custom internal roles
 * - tb_account rows where CustomerId IS NULL
 *
 * Does not copy customer accounts, customers, projects, project-account links, or
 * permission rows. Seeded permissions are intentionally kept as the source of truth.
 */

const mysql = require('mysql2/promise')
const dotenv = require('dotenv')

dotenv.config({ quiet: true })

const env = (key, fallback = undefined) => {
  const value = process.env[key]
  if (value === undefined || value === '') return fallback
  return value
}

const required = (key) => {
  const value = env(key)
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`)
  }
  return value
}

const targetConfig = {
  host: required('DB_HOST'),
  port: Number(env('DB_PORT', '3306')),
  user: required('DB_USERNAME'),
  password: required('DB_PASSWORD'),
  database: required('DB_NAME'),
  multipleStatements: false,
}

const sourceConfig = {
  host: env('RBAC_SOURCE_DB_HOST', targetConfig.host),
  port: Number(env('RBAC_SOURCE_DB_PORT', String(targetConfig.port))),
  user: env('RBAC_SOURCE_DB_USERNAME', targetConfig.user),
  password: env('RBAC_SOURCE_DB_PASSWORD', targetConfig.password),
  database: required('COPY_INTERNAL_RBAC_FROM_DB'),
  multipleStatements: false,
}

const tableColumns = {
  tb_role: ['id', 'name', 'createdAt', 'updatedAt', 'roleType', 'deletedAt'],
  tb_account: [
    'id',
    'email',
    'password',
    'fullName',
    'status',
    'RoleId',
    'CustomerId',
    'createdAt',
    'updatedAt',
    'deletedAt',
  ],
}

const PRESERVED_ACCOUNT_EMAILS = new Set(
  (env('RBAC_PRESERVE_ACCOUNT_EMAILS', 'admin@gmail.com'))
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
)

const SEEDED_ROLE_NAMES = new Set(['Admin', 'Customer Creator', 'Customer Approver'])

const sameDatabaseTarget = () =>
  sourceConfig.host === targetConfig.host &&
  sourceConfig.port === targetConfig.port &&
  sourceConfig.database === targetConfig.database

const quoteIdentifier = (value) => `\`${value.replace(/`/g, '``')}\``

const buildUpsertSql = (tableName, columns, updateColumns = columns) => {
  const columnSql = columns.map(quoteIdentifier).join(', ')
  const placeholders = columns.map(() => '?').join(', ')
  const updateSql = updateColumns
    .map((column) => `${quoteIdentifier(column)} = VALUES(${quoteIdentifier(column)})`)
    .join(', ')

  return `
    INSERT INTO ${quoteIdentifier(tableName)} (${columnSql})
    VALUES (${placeholders})
    ON DUPLICATE KEY UPDATE ${updateSql}
  `
}

const selectRows = async (connection, tableName, where = '') => {
  const columns = tableColumns[tableName]
  const columnSql = columns.map(quoteIdentifier).join(', ')
  const [rows] = await connection.query(
    `SELECT ${columnSql} FROM ${quoteIdentifier(tableName)} ${where}`
  )
  return rows
}

const upsertRows = async (connection, tableName, rows, updateColumns) => {
  if (!rows.length) return 0

  const columns = tableColumns[tableName]
  const sql = buildUpsertSql(tableName, columns, updateColumns)
  for (const row of rows) {
    await connection.query(sql, columns.map((column) => row[column]))
  }

  return rows.length
}

const loadTargetPermissionIdByCode = async (connection) => {
  const [rows] = await connection.query('SELECT id, code FROM tb_permission')
  return new Map(rows.map((row) => [row.code, row.id]))
}

const loadTargetRoleIdByName = async (connection) => {
  const [rows] = await connection.query('SELECT id, name FROM tb_role')
  return new Map(rows.map((row) => [row.name, row.id]))
}

const selectCustomInternalRoles = async (connection) => {
  const roles = await selectRows(connection, 'tb_role', "WHERE roleType = 'INTERNAL'")
  return roles.filter((role) => !SEEDED_ROLE_NAMES.has(role.name))
}

const selectRolePermissionsForRoles = async (connection, roleNames) => {
  if (!roleNames.length) return []

  const [rows] = await connection.query(
    `
    SELECT
      r.name AS roleName,
      p.code AS permissionCode,
      rp.createdAt,
      rp.updatedAt
    FROM tb_role_permission rp
    JOIN tb_role r ON r.id = rp.RoleId
    JOIN tb_permission p ON p.id = rp.PermissionId
    WHERE r.name IN (?)
    ORDER BY r.name, p.code
    `,
    [roleNames]
  )
  return rows
}

const insertRolePermissions = async (connection, rows, roleIdByName, permissionIdByCode) => {
  const sql = `
    INSERT INTO tb_role_permission (RoleId, PermissionId, createdAt, updatedAt)
    VALUES (?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE updatedAt = VALUES(updatedAt)
  `
  let insertedOrUpdated = 0
  let skippedMissingRole = 0
  let skippedMissingPermission = 0

  for (const row of rows) {
    const roleId = roleIdByName.get(row.roleName)
    const permissionId = permissionIdByCode.get(row.permissionCode)

    if (!roleId) {
      skippedMissingRole += 1
      continue
    }
    if (!permissionId) {
      skippedMissingPermission += 1
      continue
    }

    await connection.query(sql, [roleId, permissionId, row.createdAt, row.updatedAt])
    insertedOrUpdated += 1
  }

  return { insertedOrUpdated, skippedMissingRole, skippedMissingPermission }
}

const selectInternalAccounts = async (connection) => {
  const [rows] = await connection.query(`
    SELECT
      a.id,
      a.email,
      a.password,
      a.fullName,
      a.status,
      a.CustomerId,
      a.createdAt,
      a.updatedAt,
      a.deletedAt,
      r.name AS roleName
    FROM tb_account a
    JOIN tb_role r ON r.id = a.RoleId
    WHERE a.CustomerId IS NULL
    ORDER BY a.email
  `)

  return rows.filter((row) => !PRESERVED_ACCOUNT_EMAILS.has(String(row.email).toLowerCase()))
}

const upsertInternalAccounts = async (connection, rows, roleIdByName) => {
  const sql = `
    INSERT INTO tb_account (
      id,
      email,
      password,
      fullName,
      status,
      RoleId,
      CustomerId,
      createdAt,
      updatedAt,
      deletedAt
    )
    VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      password = VALUES(password),
      fullName = VALUES(fullName),
      status = VALUES(status),
      RoleId = VALUES(RoleId),
      CustomerId = NULL,
      updatedAt = VALUES(updatedAt),
      deletedAt = VALUES(deletedAt)
  `

  let insertedOrUpdated = 0
  let skippedMissingRole = 0

  for (const row of rows) {
    const roleId = roleIdByName.get(row.roleName)
    if (!roleId) {
      skippedMissingRole += 1
      continue
    }

    await connection.query(sql, [
      row.id,
      row.email,
      row.password,
      row.fullName,
      row.status,
      roleId,
      row.createdAt,
      row.updatedAt,
      row.deletedAt,
    ])
    insertedOrUpdated += 1
  }

  return { insertedOrUpdated, skippedMissingRole }
}

async function main() {
  if (sameDatabaseTarget()) {
    throw new Error('Source and target database are the same. Refusing to copy RBAC data.')
  }

  const source = await mysql.createConnection(sourceConfig)
  const target = await mysql.createConnection(targetConfig)

  try {
    const [sourceDb] = await source.query('SELECT DATABASE() AS dbName')
    const [targetDb] = await target.query('SELECT DATABASE() AS dbName')

    console.log('[rbac-copy] source:', sourceDb[0].dbName)
    console.log('[rbac-copy] target:', targetDb[0].dbName)

    const customInternalRoles = await selectCustomInternalRoles(source)
    const roleNames = customInternalRoles.map((role) => role.name)
    const rolePermissions = await selectRolePermissionsForRoles(source, roleNames)
    const internalAccounts = await selectInternalAccounts(source)

    await target.beginTransaction()
    try {
      const copiedRoles = await upsertRows(target, 'tb_role', customInternalRoles, [
        'name',
        'updatedAt',
        'roleType',
        'deletedAt',
      ])

      const roleIdByName = await loadTargetRoleIdByName(target)
      const permissionIdByCode = await loadTargetPermissionIdByCode(target)
      const copiedRolePermissions = await insertRolePermissions(
        target,
        rolePermissions,
        roleIdByName,
        permissionIdByCode
      )
      const copiedInternalAccounts = await upsertInternalAccounts(
        target,
        internalAccounts,
        roleIdByName
      )

      await target.commit()

      console.log('[rbac-copy] permissions:', 'preserved from target seed')
      console.log('[rbac-copy] custom internal roles copied:', copiedRoles)
      console.log('[rbac-copy] role permissions copied:', copiedRolePermissions)
      console.log('[rbac-copy] internal accounts copied:', copiedInternalAccounts)
      console.log('[rbac-copy] preserved account emails:', [...PRESERVED_ACCOUNT_EMAILS].join(', '))
    } catch (error) {
      await target.rollback()
      throw error
    }
  } finally {
    await source.end()
    await target.end()
  }
}

main().catch((error) => {
  console.error('[rbac-copy] failed:', error)
  process.exit(1)
})
