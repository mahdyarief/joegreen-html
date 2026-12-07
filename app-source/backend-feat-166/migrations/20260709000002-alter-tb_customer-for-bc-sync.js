'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_customer', 'externalKey', {
            type: Sequelize.STRING(191),
            allowNull: true,
            comment: 'Nullable external idempotency key, e.g. BC:CUSTOMER:{no}',
        })

        await queryInterface.addIndex('tb_customer', ['externalKey'], {
            unique: true,
            name: 'idx_customer_external_key_unique',
        })

        await queryInterface.changeColumn('tb_customer', 'email', {
            type: Sequelize.STRING(254),
            allowNull: true,
            comment: 'PIC email (not for login); nullable for BC-synced customers',
        })

        await queryInterface.changeColumn('tb_customer', 'postalCode', {
            type: Sequelize.STRING(20),
            allowNull: true,
        })

        await queryInterface.changeColumn('tb_customer', 'phone', {
            type: Sequelize.STRING(30),
            allowNull: true,
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.removeIndex('tb_customer', 'idx_customer_external_key_unique')
        await queryInterface.removeColumn('tb_customer', 'externalKey')

        await queryInterface.sequelize.query(
            "UPDATE tb_customer SET email = '' WHERE email IS NULL"
        )

        await queryInterface.changeColumn('tb_customer', 'email', {
            type: Sequelize.STRING(254),
            allowNull: false,
            comment: 'PIC email (not for login)',
        })

        await queryInterface.changeColumn('tb_customer', 'postalCode', {
            type: Sequelize.STRING(10),
            allowNull: true,
        })

        await queryInterface.changeColumn('tb_customer', 'phone', {
            type: Sequelize.STRING(20),
            allowNull: true,
        })
    },
}
