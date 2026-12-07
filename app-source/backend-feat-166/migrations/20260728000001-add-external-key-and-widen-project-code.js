'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_project', 'externalKey', {
            type: Sequelize.STRING(191),
            allowNull: true,
            comment: 'External idempotency key for BC-owned projects. For BSO projects: BC:BSO:{no}',
        })

        await queryInterface.addIndex('tb_project', ['externalKey'], {
            unique: true,
            name: 'idx_project_external_key_unique',
        })

        await queryInterface.changeColumn('tb_project', 'code', {
            type: Sequelize.STRING(20),
            allowNull: false,
            comment: 'Project code. For BC-owned projects this is the BSO no (max 20 chars)',
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_project', 'code', {
            type: Sequelize.STRING(15),
            allowNull: false,
            comment: 'Manual project code used in order code generation (max 15 chars)',
        })

        await queryInterface.removeIndex('tb_project', 'idx_project_external_key_unique')
        await queryInterface.removeColumn('tb_project', 'externalKey')
    },
}
