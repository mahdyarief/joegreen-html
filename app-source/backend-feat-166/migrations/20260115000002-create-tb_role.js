'use strict';

/**
 * Migration: Create tb_role table
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_role', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
            },
            name: {
                type: Sequelize.STRING(50),
                allowNull: false,
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
            },
        });

        // Unique index for name
        await queryInterface.addIndex('tb_role', ['name'], {
            unique: true,
            name: 'idx_role_name_unique',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_role');
    },
};
