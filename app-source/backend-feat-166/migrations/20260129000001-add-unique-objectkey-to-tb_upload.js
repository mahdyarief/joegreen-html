"use strict";

/**
 * Migration: Add unique index for tb_upload.objectKey
 * Purpose: Ensure idempotent inserts and prevent orphan duplicates on retry
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.addIndex("tb_upload", ["objectKey"], {
      unique: true,
      name: "idx_upload_object_key_unique",
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      "tb_upload",
      "idx_upload_object_key_unique",
    );
  },
};
