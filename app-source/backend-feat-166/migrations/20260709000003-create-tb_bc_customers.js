'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_customers', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Local UUID primary key',
            },
            no: {
                type: Sequelize.STRING(20),
                allowNull: false,
                comment: 'BC Customer No.; business upsert key',
            },
            bcId: {
                type: Sequelize.CHAR(36),
                allowNull: true,
                comment: 'Nullable BC API GUID; audit only',
            },
            name: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'BC customer/company name',
            },
            address: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'BC address line 1',
            },
            address2: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'BC address line 2',
            },
            postCode: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC postal code',
            },
            phoneNo: {
                type: Sequelize.STRING(30),
                allowNull: true,
                comment: 'BC phone number',
            },
            email: {
                type: Sequelize.STRING(80),
                allowNull: true,
                comment: 'BC customer email',
            },
            rawPayload: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'Full raw BC payload for audit and future mapping changes',
            },
            lastSyncedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Last time this BC row was upserted locally',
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

        await queryInterface.addIndex('tb_bc_customers', ['no'], {
            unique: true,
            name: 'idx_tb_bc_customers_no_unique',
        })

    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_customers')
    },
}
