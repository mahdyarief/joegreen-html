'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addIndex('tb_repacking', ['createdAt', 'id'], {
            name: 'idx_repacking_created_id',
        })

        await queryInterface.addIndex('tb_repacking_source_bundle', ['snapItemCode', 'RepackingId'], {
            name: 'idx_repacking_source_bundle_item_code_repacking',
        })

        await queryInterface.addIndex('tb_repacking_result_batch', ['snapItemCode', 'RepackingId'], {
            name: 'idx_repacking_result_batch_item_code_repacking',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_repacking_result_batch', 'idx_repacking_result_batch_item_code_repacking')
        await queryInterface.removeIndex('tb_repacking_source_bundle', 'idx_repacking_source_bundle_item_code_repacking')
        await queryInterface.removeIndex('tb_repacking', 'idx_repacking_created_id')
    },
}
