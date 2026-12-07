'use strict';

/**
 * Migration: Add roleType to tb_role
 * Purpose: Separate internal and external role categories
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        // 1) Add roleType as nullable first for safe backfill
        await queryInterface.addColumn('tb_role', 'roleType', {
            type: Sequelize.ENUM('INTERNAL', 'EXTERNAL'),
            allowNull: true,
            comment: 'Role category: INTERNAL (staff) or EXTERNAL (customer)',
        })

        // 2) Backfill seeded external roles
        await queryInterface.sequelize.query(`
            UPDATE tb_role
            SET roleType = 'EXTERNAL'
            WHERE id IN (
                '019bc01c-0bd3-734b-954f-f1c82c5b73bf',
                '019bc01c-0bd4-744f-8a5f-51ff05f533c3'
            )
        `)

        // 3) Set all remaining roles as INTERNAL
        await queryInterface.sequelize.query(`
            UPDATE tb_role
            SET roleType = 'INTERNAL'
            WHERE roleType IS NULL
        `)

        // 4) Enforce non-null after backfill
        await queryInterface.changeColumn('tb_role', 'roleType', {
            type: Sequelize.ENUM('INTERNAL', 'EXTERNAL'),
            allowNull: false,
            comment: 'Role category: INTERNAL (staff) or EXTERNAL (customer)',
        })

        // 5) Add index for roleType filters
        await queryInterface.addIndex('tb_role', ['roleType'], {
            name: 'idx_role_role_type',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_role', 'idx_role_role_type')
        await queryInterface.removeColumn('tb_role', 'roleType')
    },
}

