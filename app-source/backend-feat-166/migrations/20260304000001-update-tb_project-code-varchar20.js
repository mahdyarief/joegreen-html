'use strict';

/**
 * Migration: Change tb_project.code from CHAR(13) to VARCHAR(20)
 * Reason: Support manual code input with variable length (free text)
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_project', 'code', {
            type: Sequelize.STRING(20),
            allowNull: false,
            unique: true,
            comment: 'Project code (auto-generated or manual, max 20 chars)',
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.changeColumn('tb_project', 'code', {
            type: Sequelize.CHAR(13),
            allowNull: false,
            unique: true,
            comment: 'Auto-generated project code (PRJ-YYYY-NNNN)',
        })
    },
}
