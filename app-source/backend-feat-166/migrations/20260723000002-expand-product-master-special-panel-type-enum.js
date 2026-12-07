"use strict";

const TABLE_NAME = "tb_product_master";
const COLUMN_NAME = "panelType";

const OLD_PANEL_TYPES = ["X5", "X3", "X2", "X1", "UL"];

const NEW_PANEL_TYPES = [
  "XS",
  "XS_WATERPROOF",
  "XS_L_SHAPE",
  "XS_T_SHAPE",
  "X3",
  "X3_WATERPROOF",
  "X3_L_SHAPE",
  "X3_T_SHAPE",
  "X2",
  "X2_WATERPROOF",
  "X2_L_SHAPE",
  "X2_T_SHAPE",
  "X1",
  "X1_WATERPROOF",
  "X1_L_SHAPE",
  "X1_T_SHAPE",
  "UL",
  "UL_WATERPROOF",
  "UL_L_SHAPE",
  "UL_T_SHAPE",
];

const ROLLBACK_SAFE_PANEL_TYPES = ["XS", "X3", "X2", "X1", "UL"];
const enumComment = "Panel type for Product Master and generated Item code prefix.";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn(TABLE_NAME, COLUMN_NAME, {
      type: Sequelize.ENUM(...NEW_PANEL_TYPES, "X5"),
      allowNull: true,
      comment: enumComment,
    });

    await queryInterface.sequelize.query(`
      UPDATE ${TABLE_NAME}
      SET ${COLUMN_NAME} = 'XS'
      WHERE ${COLUMN_NAME} = 'X5'
    `);

    await queryInterface.changeColumn(TABLE_NAME, COLUMN_NAME, {
      type: Sequelize.ENUM(...NEW_PANEL_TYPES),
      allowNull: true,
      comment: enumComment,
    });
  },

  async down(queryInterface, Sequelize) {
    const [rows] = await queryInterface.sequelize.query(`
      SELECT COUNT(*) AS count
      FROM ${TABLE_NAME}
      WHERE ${COLUMN_NAME} IS NOT NULL
        AND ${COLUMN_NAME} NOT IN (${ROLLBACK_SAFE_PANEL_TYPES.map(value => `'${value}'`).join(", ")})
    `);

    const count = Number(rows?.[0]?.count || 0);
    if (count > 0) {
      throw new Error(
        `Cannot rollback ${TABLE_NAME}.${COLUMN_NAME}: ${count} rows still use special panelType values.`
      );
    }

    await queryInterface.changeColumn(TABLE_NAME, COLUMN_NAME, {
      type: Sequelize.ENUM(...OLD_PANEL_TYPES, "XS"),
      allowNull: true,
      comment: enumComment,
    });

    await queryInterface.sequelize.query(`
      UPDATE ${TABLE_NAME}
      SET ${COLUMN_NAME} = 'X5'
      WHERE ${COLUMN_NAME} = 'XS'
    `);

    await queryInterface.changeColumn(TABLE_NAME, COLUMN_NAME, {
      type: Sequelize.ENUM(...OLD_PANEL_TYPES),
      allowNull: true,
      comment: enumComment,
    });
  },
};
