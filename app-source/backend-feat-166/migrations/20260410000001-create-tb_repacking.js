'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_repacking', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            code: {
                type: Sequelize.STRING(30),
                allowNull: false,
                comment: 'Repacking code (RPK-YYMM-XXXX)',
            },
            CreatedByAccountId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                references: {
                    model: 'tb_account',
                    key: 'id',
                },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
                comment: 'Account who created the repacking action',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Record last update timestamp',
            },
        })

        await queryInterface.addIndex('tb_repacking', ['code'], {
            unique: true,
            name: 'idx_repacking_code_unique',
        })

        await queryInterface.addIndex('tb_repacking', ['CreatedByAccountId', 'createdAt'], {
            name: 'idx_repacking_creator_created',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_repacking')
    },
}
