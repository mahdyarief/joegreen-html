'use strict';

const SEQUENCE_TABLE = 'tb_sequence';
const ENTRY_LOG_TABLE = 'tb_bc_so_staging_entry_logs';
const SEQUENCE_NAME = 'bc_so_staging_entry_no';
const SEQUENCE_PERIOD = '0';
const DEFAULT_START = 900000000;
const INT32_MAX = 2147483647;

function readPositiveIntegerEnv(name, fallback) {
    const rawValue = process.env[name];
    if (!rawValue) {
        return fallback;
    }

    const value = Number(rawValue);
    if (!Number.isSafeInteger(value) || value <= 0) {
        throw new Error(`${name} must be a positive integer`);
    }

    return value;
}

function getEntryNoRange() {
    const start = readPositiveIntegerEnv('BC_SO_STAGING_ENTRY_NO_START', DEFAULT_START);
    const max = readPositiveIntegerEnv('BC_SO_STAGING_ENTRY_NO_MAX', 999999999);

    if (start > max) {
        throw new Error('BC_SO_STAGING_ENTRY_NO_START must be less than or equal to BC_SO_STAGING_ENTRY_NO_MAX');
    }

    if (max > INT32_MAX) {
        throw new Error('BC_SO_STAGING_ENTRY_NO_MAX must not exceed BC Int32 max');
    }

    return { start, max };
}

module.exports = {
    async up(queryInterface) {
        const { start } = getEntryNoRange();
        const initialCurrentValue = start - 1;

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
                    currentValue: initialCurrentValue,
                },
            }
        );

        await queryInterface.sequelize.query(
            `
            UPDATE ${SEQUENCE_TABLE} seq
            SET seq.currentValue = :currentValue
            WHERE seq.name = :name
              AND seq.period = :period
              AND seq.currentValue = :legacyCurrentValue
              AND NOT EXISTS (
                  SELECT 1
                  FROM ${ENTRY_LOG_TABLE} log
                  WHERE log.entryNo IS NOT NULL
                  LIMIT 1
              )
            `,
            {
                replacements: {
                    name: SEQUENCE_NAME,
                    period: SEQUENCE_PERIOD,
                    currentValue: initialCurrentValue,
                    legacyCurrentValue: DEFAULT_START,
                },
            }
        );
    },

    async down() {
        // No-op by design. Sequence values should never be lowered automatically.
    },
};
