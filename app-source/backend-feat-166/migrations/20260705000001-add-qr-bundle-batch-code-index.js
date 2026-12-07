'use strict'

module.exports = {
    async up(queryInterface) {
        await queryInterface.addIndex('tb_qr_bundle', ['QrBatchId', 'bundleCode'], {
            name: 'idx_qr_bundle_batch_bundle_code',
        })
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('tb_qr_bundle', 'idx_qr_bundle_batch_bundle_code')
    },
}
