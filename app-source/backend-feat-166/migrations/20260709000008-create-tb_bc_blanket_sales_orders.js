'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_blanket_sales_orders', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Local UUID primary key',
            },
            bcId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'Nullable BC API GUID; audit only',
            },
            no: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'BC Blanket Sales Order No.; business upsert key',
            },
            sellToCustomerNo: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC sell-to customer number from BSO header',
            },
            billToCustomerNo: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC bill-to customer number from BSO header',
            },
            currencyCode: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'BC currency code from BSO header',
            },
            status: {
                type: Sequelize.STRING(30),
                allowNull: true,
                comment: 'BC Blanket Sales Order status snapshot',
            },
            rawPayload: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'Full raw BC BSO header payload for audit and future mapping changes',
            },
            lastSyncedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Last time this BC BSO header row was upserted locally',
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

        await queryInterface.addIndex('tb_bc_blanket_sales_orders', ['no'], {
            unique: true,
            name: 'idx_tb_bc_bso_no_unique',
        })

        await queryInterface.addIndex('tb_bc_blanket_sales_orders', ['sellToCustomerNo'], {
            name: 'idx_tb_bc_bso_sell_to_customer_no',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_blanket_sales_orders')
    },
}
