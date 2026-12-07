'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('tb_project_allowed_product', 'source', {
            type: Sequelize.ENUM('MANUAL', 'BSO'),
            allowNull: false,
            defaultValue: 'MANUAL',
            comment: 'Allowed product source: manually selected or generated from linked BC BSO lines',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('tb_project_allowed_product', 'source');
    },
};
