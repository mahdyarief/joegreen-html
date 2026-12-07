'use strict';

async function indexExists(queryInterface, tableName, indexName) {
    const [indexes] = await queryInterface.sequelize.query(
        `SHOW INDEX FROM \`${tableName}\` WHERE Key_name = :indexName`,
        {
            replacements: { indexName },
        }
    )

    return indexes.length > 0
}

async function columnExists(queryInterface, tableName, columnName) {
    const table = await queryInterface.describeTable(tableName)
    return Boolean(table[columnName])
}

async function removeIndexIfExists(queryInterface, tableName, indexName) {
    if (await indexExists(queryInterface, tableName, indexName)) {
        await queryInterface.removeIndex(tableName, indexName)
    }
}

async function removeColumnIfExists(queryInterface, tableName, columnName) {
    if (await columnExists(queryInterface, tableName, columnName)) {
        await queryInterface.removeColumn(tableName, columnName)
    }
}

async function addColumnIfMissing(queryInterface, tableName, columnName, definition) {
    if (!(await columnExists(queryInterface, tableName, columnName))) {
        await queryInterface.addColumn(tableName, columnName, definition)
    }
}

module.exports = {
    async up(queryInterface) {
        await removeIndexIfExists(
            queryInterface,
            'tb_repacking_source_bundle',
            'idx_repacking_source_bundle_item_code_repacking'
        )

        await removeColumnIfExists(queryInterface, 'tb_repacking_source_bundle', 'snapItemId')
        await removeColumnIfExists(queryInterface, 'tb_repacking_source_bundle', 'snapItemCode')
        await removeColumnIfExists(queryInterface, 'tb_repacking_source_bundle', 'snapLengthMm')
        await removeColumnIfExists(queryInterface, 'tb_repacking_source_bundle', 'snapItemName')
        await removeColumnIfExists(queryInterface, 'tb_repacking_source_bundle', 'snapDisplaySpecification')
    },

    async down(queryInterface, Sequelize) {
        await addColumnIfMissing(queryInterface, 'tb_repacking_source_bundle', 'snapItemId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
        })
        await addColumnIfMissing(queryInterface, 'tb_repacking_source_bundle', 'snapItemCode', {
            type: Sequelize.STRING(40),
            allowNull: true,
        })
        await addColumnIfMissing(queryInterface, 'tb_repacking_source_bundle', 'snapLengthMm', {
            type: Sequelize.SMALLINT.UNSIGNED,
            allowNull: true,
        })
        await addColumnIfMissing(queryInterface, 'tb_repacking_source_bundle', 'snapItemName', {
            type: Sequelize.STRING(150),
            allowNull: true,
        })
        await addColumnIfMissing(queryInterface, 'tb_repacking_source_bundle', 'snapDisplaySpecification', {
            type: Sequelize.STRING(120),
            allowNull: true,
        })

        if (!(await indexExists(
            queryInterface,
            'tb_repacking_source_bundle',
            'idx_repacking_source_bundle_item_code_repacking'
        ))) {
            await queryInterface.addIndex('tb_repacking_source_bundle', ['snapItemCode', 'RepackingId'], {
                name: 'idx_repacking_source_bundle_item_code_repacking',
            })
        }
    },
}
