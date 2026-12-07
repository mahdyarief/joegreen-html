'use strict'

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_customer', 'businessRegistrationNumber', {
            type: Sequelize.STRING(50),
            allowNull: true,
            comment: 'BC business registration number; nullable, non-unique, read-only in E-Ordering',
            after: 'registrationNumber',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_customer', 'businessRegistrationNumber')
    },
}
