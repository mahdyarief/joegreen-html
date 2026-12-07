'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_released_prod_orders', {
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
                comment: 'BC Released Production Order No.; business upsert key',
            },
            description: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'BC Released Production Order description',
            },
            description2: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'BC Released Production Order description 2',
            },
            sourceNo: {
                type: Sequelize.STRING(20),
                allowNull: true,
                comment: 'BC production order source no snapshot',
            },
            sourceType: {
                type: Sequelize.STRING(30),
                allowNull: true,
                comment: 'BC production order source type snapshot',
            },
            quantity: {
                type: Sequelize.DECIMAL(18, 6),
                allowNull: true,
                comment: 'BC production order header quantity snapshot',
            },
            dueDate: {
                type: Sequelize.DATEONLY,
                allowNull: true,
                comment: 'BC production order due date',
            },
            startingDate: {
                type: Sequelize.DATEONLY,
                allowNull: true,
                comment: 'BC production order starting date',
            },
            endingDate: {
                type: Sequelize.DATEONLY,
                allowNull: true,
                comment: 'BC production order ending date',
            },
            locationCode: {
                type: Sequelize.STRING(10),
                allowNull: true,
                comment: 'BC production order location code snapshot',
            },
            rawPayload: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'Full raw BC Released Production Order header payload',
            },
            lastSyncedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Last time this BC production order header row was upserted locally',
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

        await queryInterface.addIndex('tb_bc_released_prod_orders', ['no'], {
            unique: true,
            name: 'idx_tb_bc_rel_prod_orders_no_unique',
        })

        await queryInterface.addIndex('tb_bc_released_prod_orders', ['locationCode'], {
            name: 'idx_tb_bc_rel_prod_orders_location_code',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_released_prod_orders')
    },
}
