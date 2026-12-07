'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_items', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Local UUID primary key',
            },
            no: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'BC Item No.; business upsert key',
            },
            bcId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'Nullable BC API GUID; audit only',
            },
            description: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'BC item description',
            },
            description2: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'BC item description 2',
            },
            baseUOM: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'BC base unit of measure',
            },
            uom2nd: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'BC secondary unit of measure code',
            },
            unitPrice: {
                type: Sequelize.DECIMAL(18, 4),
                allowNull: true,
                comment: 'BC unit price snapshot; kept in reference table only',
            },
            thickness: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC item thickness dimension',
            },
            hollow: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC item hollow dimension/count',
            },
            diameter: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC item diameter dimension',
            },
            width: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC item width dimension',
            },
            length: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC item length dimension',
            },
            wiredNonWired: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC wired/non-wired value for audit and cross-check',
            },
            kgPerM2: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC KG/M2 value for panel dry weight candidate',
            },
            panel: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC panel classification/code value',
            },
            remarks: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'BC remarks value',
            },
            productionBOMNo: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC production BOM number metadata',
            },
            routingNo: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC routing number metadata',
            },
            rawPayload: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'Full raw BC item payload for audit and future mapping changes',
            },
            lastSyncedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Last time this BC item row was upserted locally',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record update timestamp',
            },
        })

        await queryInterface.addIndex('tb_bc_items', ['no'], {
            unique: true,
            name: 'idx_tb_bc_items_no_unique',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_items')
    },
}
