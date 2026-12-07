"use strict";

/**
 * Migration: Update tb_product_master panelType + wireType and add ImageUploadId
 * - Replace panelType enum values (PX/XS -> X5)
 * - Replace wired(boolean) with wireType(enum)
 * - Add ImageUploadId FK to tb_upload (onDelete SET NULL)
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Step 1: expand enum to include new value (X5) before data update
    await queryInterface.changeColumn("tb_product_master", "panelType", {
      type: Sequelize.ENUM("PX", "X1", "X2", "X3", "XS", "UL", "X5"),
      allowNull: true,
      comment: "Panel type (transition)",
    });

    // Map legacy panelType values before narrowing enum
    await queryInterface.sequelize.query(
      "UPDATE tb_product_master SET panelType = 'X5' WHERE panelType IN ('PX', 'XS')"
    );

    // Add wireType enum
    await queryInterface.addColumn("tb_product_master", "wireType", {
      type: Sequelize.ENUM("WIRED", "NON_WIRE", "NON_WIRE_V"),
      allowNull: true,
      comment: "Wire type: WIRED, NON_WIRE, NON_WIRE_V",
    });

    // Backfill wireType from old wired boolean
    await queryInterface.sequelize.query(
      "UPDATE tb_product_master SET wireType = CASE WHEN wired = 1 THEN 'WIRED' ELSE 'NON_WIRE' END"
    );

    // Drop legacy wired column
    await queryInterface.removeColumn("tb_product_master", "wired");

    // Update panelType enum values (drop legacy)
    await queryInterface.changeColumn("tb_product_master", "panelType", {
      type: Sequelize.ENUM("X5", "X3", "X2", "X1", "UL"),
      allowNull: true,
      comment: "Panel type (PANEL only)",
    });

    // Add ImageUploadId FK
    await queryInterface.addColumn("tb_product_master", "ImageUploadId", {
      type: Sequelize.CHAR(36),
      allowNull: true,
      references: {
        model: "tb_upload",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "SET NULL",
      comment: "FK to tb_upload (product image)",
    });
  },

  async down(queryInterface, Sequelize) {
    // Remove ImageUploadId
    await queryInterface.removeColumn("tb_product_master", "ImageUploadId");

    // Re-add wired boolean
    await queryInterface.addColumn("tb_product_master", "wired", {
      type: Sequelize.BOOLEAN,
      allowNull: true,
      comment: "Legacy wired flag",
    });

    // Backfill wired from wireType
    await queryInterface.sequelize.query(
      "UPDATE tb_product_master SET wired = CASE WHEN wireType = 'WIRED' THEN 1 ELSE 0 END"
    );

    // Drop wireType enum
    await queryInterface.removeColumn("tb_product_master", "wireType");

    // Revert panelType enum values
    await queryInterface.changeColumn("tb_product_master", "panelType", {
      type: Sequelize.ENUM("PX", "X1", "X2", "X3", "XS", "UL"),
      allowNull: true,
      comment: "Panel type (legacy)",
    });

    // Revert mapped panelType values
    await queryInterface.sequelize.query(
      "UPDATE tb_product_master SET panelType = 'PX' WHERE panelType = 'X5'"
    );
  },
};
