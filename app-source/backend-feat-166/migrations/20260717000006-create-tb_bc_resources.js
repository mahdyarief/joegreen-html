'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_bc_resources', {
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
                comment: 'BC Resource No.; business upsert key',
            },
            name: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: 'BC Resource name',
            },
            name2: {
                type: Sequelize.STRING(50),
                allowNull: true,
                comment: 'BC Resource name 2',
            },
            rawPayload: {
                type: Sequelize.JSON,
                allowNull: false,
                comment: 'Full raw BC Resource payload',
            },
            lastSyncedAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Last time this BC Resource row was upserted locally',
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

        await queryInterface.addIndex('tb_bc_resources', ['no'], {
            unique: true,
            name: 'idx_tb_bc_resources_no_unique',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_bc_resources')
    },
}
