"use strict";

const TABLE_NAME = "tb_product_master";
const COLUMN_NAME = "wireType";

const OLD_WIRE_TYPES = [
  "WIRED",
  "NON_WIRE",
  "NON_WIRE_V",
];

const NEW_WIRE_TYPES = [
  ...OLD_WIRE_TYPES,
  "V_SHAPE",
  "TWELVE",
  "REAR",
  "NON_WIRE_V_GROOVE",
];

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn(TABLE_NAME, COLUMN_NAME, {
      type: Sequelize.ENUM(...NEW_WIRE_TYPES),
      allowNull: true,
      comment: "Wire type: WIRED, NON_WIRE, NON_WIRE_V, V_SHAPE, TWELVE, REAR, NON_WIRE_V_GROOVE",
    });
  },

  async down(queryInterface, Sequelize) {
    const [rows] = await queryInterface.sequelize.query(`
      SELECT COUNT(*) AS count
      FROM ${TABLE_NAME}
      WHERE ${COLUMN_NAME} IS NOT NULL
        AND ${COLUMN_NAME} NOT IN (${OLD_WIRE_TYPES.map(value => `'${value}'`).join(", ")})
    `);

    const count = Number(rows?.[0]?.count || 0);
    if (count > 0) {
      throw new Error(
        `Cannot rollback ${TABLE_NAME}.${COLUMN_NAME}: ${count} rows still use new wireType values.`
      );
    }

    await queryInterface.changeColumn(TABLE_NAME, COLUMN_NAME, {
      type: Sequelize.ENUM(...OLD_WIRE_TYPES),
      allowNull: true,
      comment: "Wire type: WIRED, NON_WIRE, NON_WIRE_V",
    });
  },
};
