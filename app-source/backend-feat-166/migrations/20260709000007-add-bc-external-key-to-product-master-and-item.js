'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_product_master', 'externalKey', {
            type: Sequelize.STRING(191),
            allowNull: true,
            comment: 'Nullable external idempotency key, e.g. BC:PRODUCT:{productMasterCode}',
        })

        await queryInterface.addIndex('tb_product_master', ['externalKey'], {
            unique: true,
            name: 'idx_product_master_external_key_unique',
        })

        await queryInterface.addColumn('tb_item', 'externalKey', {
            type: Sequelize.STRING(191),
            allowNull: true,
            comment: 'Nullable external idempotency key, e.g. BC:ITEM:{bcItemNo}',
        })

        await queryInterface.addIndex('tb_item', ['externalKey'], {
            unique: true,
            name: 'idx_item_external_key_unique',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_item', 'idx_item_external_key_unique')
        await queryInterface.removeColumn('tb_item', 'externalKey')

        await queryInterface.removeIndex('tb_product_master', 'idx_product_master_external_key_unique')
        await queryInterface.removeColumn('tb_product_master', 'externalKey')
    },
}
