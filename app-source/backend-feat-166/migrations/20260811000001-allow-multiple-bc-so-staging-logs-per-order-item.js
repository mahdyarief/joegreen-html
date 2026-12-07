'use strict';

const TABLE_NAME = 'tb_bc_so_staging_entry_logs';
const OLD_UNIQUE_INDEX = 'idx_bc_so_staging_log_outbox_order_item_unique';
const NEW_INDEX = 'idx_bc_so_staging_log_outbox_order_item';

async function indexExists(queryInterface, indexName) {
    const indexes = await queryInterface.showIndex(TABLE_NAME);
    return indexes.some((index) => index.name === indexName);
}

module.exports = {
    async up(queryInterface) {
        // One local order item can now be split into multiple final BC staging
        // rows, so OrderItemId can no longer be unique inside one outbox.
        if (!(await indexExists(queryInterface, NEW_INDEX))) {
            await queryInterface.addIndex(TABLE_NAME, ['BcIntegrationOutboxId', 'OrderItemId'], {
                unique: false,
                name: NEW_INDEX,
            });
        }

        if (await indexExists(queryInterface, OLD_UNIQUE_INDEX)) {
            await queryInterface.removeIndex(TABLE_NAME, OLD_UNIQUE_INDEX);
        }
    },

    async down(queryInterface) {
        // Roll back to the previous MVP contract: one order item log per outbox.
        if (!(await indexExists(queryInterface, OLD_UNIQUE_INDEX))) {
            await queryInterface.addIndex(TABLE_NAME, ['BcIntegrationOutboxId', 'OrderItemId'], {
                unique: true,
                name: OLD_UNIQUE_INDEX,
            });
        }

        if (await indexExists(queryInterface, NEW_INDEX)) {
            await queryInterface.removeIndex(TABLE_NAME, NEW_INDEX);
        }
    },
};
