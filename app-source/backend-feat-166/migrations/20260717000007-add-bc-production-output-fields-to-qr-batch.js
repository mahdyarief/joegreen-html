'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_qr_batch', 'BcReleasedProdOrderLineId', {
            type: Sequelize.CHAR(36),
            allowNull: true,
            comment: 'Local BC Released Production Order line reference selected during QR generation',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcProdOrderNo', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'BC Released Production Order No. snapshot',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcProdOrderLineNo', {
            type: Sequelize.INTEGER,
            allowNull: true,
            comment: 'BC Released Production Order line no. snapshot',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcItemNo', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'BC item no. snapshot from selected production order line',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcItemDescription', {
            type: Sequelize.STRING(100),
            allowNull: true,
            comment: 'BC item description snapshot from selected production order line',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcUom', {
            type: Sequelize.STRING(10),
            allowNull: true,
            comment: 'BC production order line unit of measure snapshot',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcUom2nd', {
            type: Sequelize.STRING(10),
            allowNull: true,
            comment: 'BC production order line secondary unit of measure snapshot',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcActualResourceCode', {
            type: Sequelize.STRING(20),
            allowNull: true,
            comment: 'BC Actual Resource code selected by user for Production Entry',
        })

        await queryInterface.addColumn('tb_qr_batch', 'bcActualResourceName', {
            type: Sequelize.STRING(100),
            allowNull: true,
            comment: 'BC Actual Resource name snapshot selected by user for Production Entry',
        })

        await queryInterface.addIndex('tb_qr_batch', ['BcReleasedProdOrderLineId'], {
            name: 'idx_qr_batch_bc_released_prod_order_line',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_qr_batch', 'idx_qr_batch_bc_released_prod_order_line')
        await queryInterface.removeColumn('tb_qr_batch', 'bcActualResourceName')
        await queryInterface.removeColumn('tb_qr_batch', 'bcActualResourceCode')
        await queryInterface.removeColumn('tb_qr_batch', 'bcUom2nd')
        await queryInterface.removeColumn('tb_qr_batch', 'bcUom')
        await queryInterface.removeColumn('tb_qr_batch', 'bcItemDescription')
        await queryInterface.removeColumn('tb_qr_batch', 'bcItemNo')
        await queryInterface.removeColumn('tb_qr_batch', 'bcProdOrderLineNo')
        await queryInterface.removeColumn('tb_qr_batch', 'bcProdOrderNo')
        await queryInterface.removeColumn('tb_qr_batch', 'BcReleasedProdOrderLineId')
    },
}
