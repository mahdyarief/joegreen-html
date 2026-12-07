'use strict'

/**
 * PL-173: Align identifier column lengths for the new order code format.
 *
 * New order code format:
 * {ProjectCode}/yyyy/mm/000001
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_project', 'code', {
            type: Sequelize.STRING(15),
            allowNull: false,
            comment: 'Manual project code used in order code generation (max 15 chars)',
        })

        await queryInterface.changeColumn('tb_order', 'orderCode', {
            type: Sequelize.STRING(30),
            allowNull: false,
            comment: 'Order code: ProjectCode/yyyy/mm/000001',
        })

        await queryInterface.changeColumn('tb_order_replacement_claim', 'code', {
            type: Sequelize.STRING(40),
            allowNull: true,
            comment: 'Generated replacement claim code (RPLC-{orderCode}-{n})',
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_project', 'code', {
            type: Sequelize.STRING(20),
            allowNull: false,
            comment: 'Project code (auto-generated or manual, max 20 chars)',
        })

        await queryInterface.changeColumn('tb_order', 'orderCode', {
            type: Sequelize.STRING(25),
            allowNull: false,
            comment: 'Order code: ORD-YY-MM-XXXXXX',
        })

        await queryInterface.changeColumn('tb_order_replacement_claim', 'code', {
            type: Sequelize.STRING(40),
            allowNull: true,
            comment: 'Generated replacement claim code (RPLC-{orderCode}-{n})',
        })
    },
}
