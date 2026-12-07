'use strict'

const PROJECT_TABLE = 'tb_project'
const BC_BSO_TABLE = 'tb_bc_blanket_sales_orders'
const PROJECT_BSO_STATUS_INDEX = 'idx_project_status_bso_status'
const DEFAULT_BSO_STATUS = 'IN_PROGRESS'

/**
 * Checks the current table shape so the migration can tolerate partial local runs.
 */
async function columnExists(queryInterface, tableName, columnName) {
    const table = await queryInterface.describeTable(tableName)
    return Boolean(table[columnName])
}

/**
 * Adds a column only when it has not been created yet.
 */
async function addColumnIfMissing(queryInterface, tableName, columnName, definition) {
    if (!(await columnExists(queryInterface, tableName, columnName))) {
        await queryInterface.addColumn(tableName, columnName, definition)
    }
}

/**
 * Removes a column only when rollback finds it in the table.
 */
async function removeColumnIfExists(queryInterface, tableName, columnName) {
    if (await columnExists(queryInterface, tableName, columnName)) {
        await queryInterface.removeColumn(tableName, columnName)
    }
}

/**
 * Checks indexes by name because Sequelize dialect metadata differs by database.
 */
async function indexExists(queryInterface, tableName, indexName) {
    const indexes = await queryInterface.showIndex(tableName)
    return indexes.some(index => index.name === indexName)
}

/**
 * Adds an index once, keeping repeated local migration attempts safe.
 */
async function addIndexIfMissing(queryInterface, tableName, fields, options) {
    if (!(await indexExists(queryInterface, tableName, options.name))) {
        await queryInterface.addIndex(tableName, fields, options)
    }
}

/**
 * Drops an index only when it exists during rollback.
 */
async function removeIndexIfExists(queryInterface, tableName, indexName) {
    if (await indexExists(queryInterface, tableName, indexName)) {
        await queryInterface.removeIndex(tableName, indexName)
    }
}

module.exports = {
    async up(queryInterface, Sequelize) {
        await addColumnIfMissing(queryInterface, BC_BSO_TABLE, 'bsoStatus', {
            type: Sequelize.STRING(30),
            allowNull: true,
            comment: 'Raw BC BSO bsoStatus snapshot, e.g. In Progress or Completed',
        })

        await addColumnIfMissing(queryInterface, PROJECT_TABLE, 'bsoStatus', {
            type: Sequelize.STRING(30),
            allowNull: false,
            defaultValue: DEFAULT_BSO_STATUS,
            comment: 'Canonical EO BSO status used as Project transaction guard, e.g. IN_PROGRESS or COMPLETED',
        })

        await queryInterface.sequelize.query(`
            UPDATE ${BC_BSO_TABLE}
            SET bsoStatus = NULLIF(JSON_UNQUOTE(JSON_EXTRACT(rawPayload, '$.bsoStatus')), 'null')
            WHERE bsoStatus IS NULL
        `)

        // Project stores canonical EO values while the BC BSO snapshot keeps raw BC text.
        await queryInterface.sequelize.query(`
            UPDATE ${PROJECT_TABLE} project
            INNER JOIN ${BC_BSO_TABLE} bso
                ON bso.id = project.BcBlanketSalesOrderId
            SET project.bsoStatus = CASE
                WHEN LOWER(REPLACE(TRIM(COALESCE(bso.bsoStatus, '')), ' ', '')) = 'inprogress' THEN 'IN_PROGRESS'
                WHEN LOWER(TRIM(COALESCE(bso.bsoStatus, ''))) IN ('completed', 'complete') THEN 'COMPLETED'
                ELSE COALESCE(NULLIF(project.bsoStatus, ''), :defaultBsoStatus)
            END
            WHERE project.BcBlanketSalesOrderId IS NOT NULL
        `, {
            replacements: { defaultBsoStatus: DEFAULT_BSO_STATUS },
        })

        // Normalize any value left by partial local runs before enforcing the final fallback.
        await queryInterface.sequelize.query(`
            UPDATE ${PROJECT_TABLE}
            SET bsoStatus = CASE
                WHEN LOWER(REPLACE(REPLACE(REPLACE(TRIM(COALESCE(bsoStatus, '')), ' ', ''), '_', ''), '-', '')) = 'inprogress' THEN 'IN_PROGRESS'
                WHEN LOWER(REPLACE(REPLACE(REPLACE(TRIM(COALESCE(bsoStatus, '')), ' ', ''), '_', ''), '-', '')) IN ('completed', 'complete') THEN 'COMPLETED'
                ELSE bsoStatus
            END
            WHERE bsoStatus IS NOT NULL
              AND bsoStatus <> ''
        `)

        await queryInterface.sequelize.query(`
            UPDATE ${PROJECT_TABLE}
            SET bsoStatus = :defaultBsoStatus
            WHERE bsoStatus IS NULL
               OR bsoStatus = ''
        `, {
            replacements: { defaultBsoStatus: DEFAULT_BSO_STATUS },
        })

        await addIndexIfMissing(queryInterface, PROJECT_TABLE, ['status', 'bsoStatus'], {
            name: PROJECT_BSO_STATUS_INDEX,
        })
    },

    async down(queryInterface) {
        await removeIndexIfExists(queryInterface, PROJECT_TABLE, PROJECT_BSO_STATUS_INDEX)
        await removeColumnIfExists(queryInterface, PROJECT_TABLE, 'bsoStatus')
        await removeColumnIfExists(queryInterface, BC_BSO_TABLE, 'bsoStatus')
    },
}
