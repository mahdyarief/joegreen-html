'use strict';

const TABLE_NAME = 'tb_bc_so_staging_entry_logs';
const SEQUENCE_TABLE = 'tb_sequence';
const ENTRY_NO_INDEX = 'idx_bc_so_staging_entry_logs_entry_no_unique';
const SEQUENCE_NAME = 'bc_so_staging_entry_no';
const SEQUENCE_PERIOD = '0';
const SEQUENCE_START = 900000000;

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn(TABLE_NAME, 'entryNo', {
            type: Sequelize.INTEGER.UNSIGNED,
            allowNull: true,
            comment: 'Unique BC JGP Sales Order Entries Entry No. sent to staging',
            after: 'blanketOrderLineNo',
        });

        await queryInterface.addIndex(TABLE_NAME, ['entryNo'], {
            unique: true,
            name: ENTRY_NO_INDEX,
        });

        await queryInterface.sequelize.query(
            `
            INSERT INTO ${SEQUENCE_TABLE} (name, period, currentValue)
            VALUES (:name, :period, :currentValue)
            ON DUPLICATE KEY UPDATE currentValue = GREATEST(currentValue, VALUES(currentValue))
            `,
            {
                replacements: {
                    name: SEQUENCE_NAME,
                    period: SEQUENCE_PERIOD,
                    currentValue: SEQUENCE_START,
                },
            }
        );
    },

    async down(queryInterface) {
        await queryInterface.removeIndex(TABLE_NAME, ENTRY_NO_INDEX);
        await queryInterface.removeColumn(TABLE_NAME, 'entryNo');

        await queryInterface.sequelize.query(
            `
            DELETE FROM ${SEQUENCE_TABLE}
            WHERE name = :name
              AND period = :period
              AND currentValue = :currentValue
            `,
            {
                replacements: {
                    name: SEQUENCE_NAME,
                    period: SEQUENCE_PERIOD,
                    currentValue: SEQUENCE_START,
                },
            }
        );
    },
};
