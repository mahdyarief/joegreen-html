"use strict";

/**
 * Migration: Create tb_product_master table
 * Purpose: Product Master for manufacturing system (PANEL and ACCESSORY)
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("tb_product_master", {
      id: {
        type: Sequelize.CHAR(36),
        primaryKey: true,
        allowNull: false,
        comment: "Primary key (UUID v7)",
      },

      // Core identity
      category: {
        type: Sequelize.ENUM("PANEL", "ACCESSORY"),
        allowNull: false,
        comment:
          "Product category: PANEL or ACCESSORY (immutable after create)",
      },
      code: {
        type: Sequelize.STRING(40),
        allowNull: false,
        comment:
          "Auto-generated product code (immutable). PANEL: PX1006407600XXXXW30, ACCESSORY: ACC20000001",
      },
      name: {
        type: Sequelize.STRING(150),
        allowNull: false,
        comment: "Human-readable product name",
      },

      // Panel dimension components (NULL for ACCESSORY)
      panelType: {
        type: Sequelize.ENUM("PX", "X1", "X2", "X3", "XS", "UL"),
        allowNull: true,
        comment: "Panel type prefix code (PANEL only)",
      },
      thicknessMm: {
        type: Sequelize.SMALLINT.UNSIGNED,
        allowNull: true,
        comment: "Panel thickness in mm (PANEL only)",
      },
      diameterMm: {
        type: Sequelize.TINYINT.UNSIGNED,
        allowNull: true,
        comment: "Hollow diameter in mm (PANEL only)",
      },
      hollowCount: {
        type: Sequelize.TINYINT.UNSIGNED,
        allowNull: true,
        comment: "Number of hollow (PANEL only)",
      },
      widthMm: {
        type: Sequelize.SMALLINT.UNSIGNED,
        allowNull: true,
        comment: "Panel width in mm (PANEL only)",
      },

      // Wiring (PANEL only)
      wired: {
        type: Sequelize.BOOLEAN,
        allowNull: true,
        comment: "Whether the panel is wired (PANEL only)",
      },
      wiredCode: {
        type: Sequelize.CHAR(2),
        allowNull: true,
        comment: "Wire code: 00 (none), 30 (3.0mm), 45 (4.5mm) (PANEL only)",
      },

      // Panel configuration (PANEL only)
      dryWeightPerM2: {
        type: Sequelize.DECIMAL(6, 2),
        allowNull: true,
        comment: "Panel weight per square meter in kg/m² (PANEL only)",
      },
      lengthStepMm: {
        type: Sequelize.SMALLINT.UNSIGNED,
        allowNull: true,
        comment: "Allowed length step for item generation in mm (PANEL only)",
      },
      minLengthMm: {
        type: Sequelize.SMALLINT.UNSIGNED,
        allowNull: true,
        comment: "Minimum allowed length in mm (PANEL only)",
      },
      maxLengthMm: {
        type: Sequelize.SMALLINT.UNSIGNED,
        allowNull: true,
        comment: "Maximum allowed length in mm (PANEL only)",
      },

      // Unified display / specification
      displaySpecification: {
        type: Sequelize.STRING(120),
        allowNull: true,
        comment:
          "Dimension display for search. PANEL: auto-generated, ACCESSORY: manual input",
      },

      // Unit & weight
      unitOfMeasure: {
        type: Sequelize.STRING(10),
        allowNull: true,
        comment: "Selling unit: PC, KIT, etc.",
      },
      unitWeightKg: {
        type: Sequelize.DECIMAL(6, 2),
        allowNull: true,
        comment: "Weight per unit in kg (ACCESSORY only)",
      },

      // Lifecycle
      status: {
        type: Sequelize.ENUM("DRAFT", "PUBLISHED", "INACTIVE"),
        allowNull: false,
        defaultValue: "DRAFT",
        comment: "Lifecycle status",
      },
      everPublished: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: "Lock flag: TRUE = dimension fields locked forever",
      },
      notes: {
        type: Sequelize.STRING(500),
        allowNull: true,
        comment: "Optional internal notes",
      },

      // Timestamps
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        comment: "Record creation timestamp",
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: "Record last update timestamp",
      },
    });

    // Unique index for code
    await queryInterface.addIndex("tb_product_master", ["code"], {
      unique: true,
      name: "idx_product_master_code_unique",
    });

    // // Index for status filter
    // await queryInterface.addIndex('tb_product_master', ['status'], {
    //     name: 'idx_product_master_status',
    // });

    // // Index for category filter
    // await queryInterface.addIndex('tb_product_master', ['category'], {
    //     name: 'idx_product_master_category',
    // });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("tb_product_master");
  },
};
