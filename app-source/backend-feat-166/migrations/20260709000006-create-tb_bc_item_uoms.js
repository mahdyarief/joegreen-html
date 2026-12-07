'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_item_uoms', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Local UUID primary key',
            },
            itemNo: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'BC Item No.; first part of business upsert key',
            },
            code: {
                type: Sequelize.STRING(10),
                allowNull: false,
                comment: 'BC unit of measure code; second part of business upsert key',
            },
            bcId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'Nullable BC API GUID; audit only',
            },
            qtyPerUOM: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC quantity per unit of measure',
            },
            uoM2nd: {
                type: Sequelize.BOOLEAN,
                allowNull: true,
                comment: 'BC secondary unit of measure flag',
            },
            cubage: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC cubage value',
            },
            weight: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC weight value for this unit of measure',
            },
            thickness: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC Item UOM thickness dimension',
            },
            width: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC Item UOM width dimension',
            },
            length: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC Item UOM length dimension',
            },
            rawPayload: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'Full raw BC item UOM payload for audit and future mapping changes',
            },
            lastSyncedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Last time this BC item UOM row was upserted locally',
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

        await queryInterface.addIndex('tb_bc_item_uoms', ['itemNo', 'code'], {
            unique: true,
            name: 'idx_tb_bc_item_uoms_item_no_code_unique',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_item_uoms')
    },
}
