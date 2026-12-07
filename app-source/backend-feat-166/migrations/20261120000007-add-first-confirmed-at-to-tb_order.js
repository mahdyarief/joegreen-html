"use strict";

// Additive only: deploy before the worker that writes this field. No data backfill.
module.exports = {
    /** Add the server-owned confirmation marker while leaving legacy rows null. */
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("tb_order", "firstConfirmedAt", {
            type: Sequelize.DATE,
            allowNull: true,
            defaultValue: null,
            comment:
                "UTC first successful local confirmation; null for untouched legacy",
        });
    },
    /** Remove the marker; schema-dependent worker/Monitor deployment remains owner-coordinated. */
    async down(queryInterface) {
        await queryInterface.removeColumn("tb_order", "firstConfirmedAt");
    },
};
