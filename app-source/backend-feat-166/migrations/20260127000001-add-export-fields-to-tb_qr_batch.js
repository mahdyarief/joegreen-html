"use strict";

/**
 * Migration: Add export status + export upload FK to tb_qr_batch
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("tb_qr_batch", "exportStatus", {
      type: Sequelize.ENUM("PENDING", "PROCESSING", "READY", "FAILED"),
      allowNull: false,
      defaultValue: "PENDING",
      comment: "Export status for QR batch PDF",
    });

    await queryInterface.addColumn("tb_qr_batch", "ExportUploadId", {
      type: Sequelize.CHAR(36),
      allowNull: true,
      references: {
        model: "tb_upload",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "SET NULL",
      comment: "FK to tb_upload (exported PDF)",
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("tb_qr_batch", "ExportUploadId");
    await queryInterface.removeColumn("tb_qr_batch", "exportStatus");
  },
};
