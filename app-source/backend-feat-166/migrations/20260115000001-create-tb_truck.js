'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_truck', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            name: {
                type: Sequelize.STRING(100),
                allowNull: false,
                comment: 'Truck name/identifier (UNIQUE)',
            },
            transporter: {
                type: Sequelize.STRING(100),
                allowNull: false,
                comment: 'Transporter company name',
            },
            size: {
                type: Sequelize.ENUM('SMALL', 'MEDIUM', 'LARGE'),
                allowNull: false,
                comment: 'Truck size category',
            },
            maxLoadTon: {
                type: Sequelize.DECIMAL(5, 2),
                allowNull: false,
                comment: 'Maximum load capacity in tons',
            },
            status: {
                type: Sequelize.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
                comment: 'Truck status',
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
        });

        await queryInterface.addIndex('tb_truck', ['name'], {
            unique: true,
            name: 'idx_truck_name_unique',
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_truck');
    },
};
