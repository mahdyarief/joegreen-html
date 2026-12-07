#!/usr/bin/env node

const { Sequelize } = require("sequelize");
const { v7: uuidv7 } = require("uuid");

/**
 * Usage:
 * 1) Build (script loads dist config):
 *    yarn build
 * 2) Run import:
 *    node tools/import-product-master/import_accessory_master_from_list.js
 */

/**
 * Load compiled config from dist.
 * @returns {{env: Record<string, unknown>, const: Record<string, unknown>}} App config.
 */
function loadConfig() {
  const configModule = require("../../dist/config/AllConfig");
  return configModule.default || configModule;
}

function mapStatus(status) {
  return status === "Active" ? "PUBLISHED" : "INACTIVE";
}

function getAccessoryRows() {
  return [
    { code: "20000001", name: "Accessories - Joe Bond Adhesive", displaySpecification: "40kg / Bag", unitWeightKg: 40, unitOfMeasure: "BAG", status: "Active" },
    { code: "20000002", name: "Accessories - Crack Shield with UV Resistant", displaySpecification: "0.5mm, 40meter/Roll", unitWeightKg: 1.35, unitOfMeasure: "ROLL", status: "Active" },
    { code: "20000003", name: "Accessories - Stopper Cap 40mm", displaySpecification: "500pc / Box", unitWeightKg: 0.7, unitOfMeasure: "PC", status: "Active" },
    { code: "20000004", name: "Accessories - Stopper Cap 60mm", displaySpecification: "500pc / Box", unitWeightKg: 1, unitOfMeasure: "PC", status: "Active" },
    { code: "20000005", name: "Accessories - Sleeve Anchorage", displaySpecification: "500pc / Box", unitWeightKg: 12, unitOfMeasure: "PC", status: "Active" },
    { code: "20000006", name: "Accessories - Gravity Anchorage", displaySpecification: "50pc / Box", unitWeightKg: 0, unitOfMeasure: "PC", status: "Active" },
    { code: "20000007", name: "Accessories - L Bracket", displaySpecification: "40pc / Box", unitWeightKg: 3.65, unitOfMeasure: "PC", status: "Active" },
    { code: "20000008", name: "Accessories - Joe Bond Shield PU Foam", displaySpecification: "750ml / Can", unitWeightKg: 0, unitOfMeasure: "CAN", status: "Inactive" },
    { code: "20000009", name: "Accessories - Joe Flexshield", displaySpecification: "28 Litre / Tub", unitWeightKg: 0, unitOfMeasure: "TUB", status: "Inactive" },
    { code: "20000010", name: "Accessories - Acryshield (Can)", displaySpecification: "350ml / Bottle", unitWeightKg: 0.5, unitOfMeasure: "BTL", status: "Inactive" },
    { code: "20000011", name: "Accessories - Fibre Mesh", displaySpecification: "45m2 / Pc", unitWeightKg: 0, unitOfMeasure: "PC", status: "Active" },
    { code: "20000012", name: "Accessories - AShield A", displaySpecification: "350ml / Bottle", unitWeightKg: 0, unitOfMeasure: "BTL", status: "Inactive" },
    { code: "20000013", name: "Accessories - L Bracket (Hot Dipped)", displaySpecification: "40pc / Box", unitWeightKg: 3.65, unitOfMeasure: "PC", status: "Active" },
    { code: "20000014", name: "Accessories - JOE Gap Pump", displaySpecification: "", unitWeightKg: 0, unitOfMeasure: "PC", status: "Active" },
  ];
}

async function main() {
  const rows = getAccessoryRows();
  const config = loadConfig();
  const env = config.env;

  const sequelize = new Sequelize(env.DB_NAME, env.DB_USERNAME, env.DB_PASSWORD, {
    host: env.DB_HOST,
    port: env.DB_PORT,
    dialect: env.DB_DIALECT,
    logging: false,
    pool: {
      max: env.DB_POOL_MAX || 10,
      min: env.DB_POOL_MIN || 0,
      acquire: env.DB_POOL_ACQUIRE || 30000,
      idle: env.DB_POOL_IDLE || 10000,
    },
    dialectOptions: env.DB_SOCKET_PATH ? { socketPath: env.DB_SOCKET_PATH } : undefined,
  });

  const [existingRows] = await sequelize.query(
    `SELECT code FROM tb_product_master WHERE code IN (${rows.map(() => "?").join(",")})`,
    { replacements: rows.map((r) => r.code) }
  );
  const existingCodes = new Set(existingRows.map((r) => r.code));

  const now = new Date();
  const toInsert = rows
    .filter((row) => !existingCodes.has(row.code))
    .map((row) => {
      const mappedStatus = mapStatus(row.status);
      return {
        id: uuidv7(),
        category: "ACCESSORY",
        code: row.code,
        name: row.name,
        description: null,
        panelType: null,
        thicknessMm: null,
        diameterMm: null,
        hollowCount: null,
        widthMm: null,
        wireType: null,
        wiredCode: null,
        dryWeightPerM2: null,
        lengthStepMm: null,
        minLengthMm: null,
        maxLengthMm: null,
        displaySpecification: row.displaySpecification || null,
        unitOfMeasure: row.unitOfMeasure,
        unitWeightKg: row.unitWeightKg || 0,
        status: mappedStatus,
        everPublished: mappedStatus === "PUBLISHED",
        isImported: true,
        notes: null,
        ImageUploadId: null,
        createdAt: now,
        updatedAt: now,
      };
    });

  const columns = [
    "id",
    "category",
    "code",
    "name",
    "description",
    "panelType",
    "thicknessMm",
    "diameterMm",
    "hollowCount",
    "widthMm",
    "wireType",
    "wiredCode",
    "dryWeightPerM2",
    "lengthStepMm",
    "minLengthMm",
    "maxLengthMm",
    "displaySpecification",
    "unitOfMeasure",
    "unitWeightKg",
    "status",
    "everPublished",
    "isImported",
    "notes",
    "ImageUploadId",
    "createdAt",
    "updatedAt",
  ];

  await sequelize.transaction(async (transaction) => {
    await sequelize.query(
      `INSERT INTO tb_sequence (name, period, currentValue)
       VALUES ('product_master_accessory', '0', 0)
       ON DUPLICATE KEY UPDATE currentValue = 0`,
      { transaction }
    );

    if (toInsert.length > 0) {
      const placeholders = toInsert
        .map(() => `(${columns.map(() => "?").join(",")})`)
        .join(",");

      const replacements = [];
      for (const row of toInsert) {
        for (const col of columns) {
          replacements.push(row[col]);
        }
      }

      await sequelize.query(
        `INSERT INTO tb_product_master (${columns.join(",")}) VALUES ${placeholders}
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           description = VALUES(description),
           displaySpecification = VALUES(displaySpecification),
           unitOfMeasure = VALUES(unitOfMeasure),
           unitWeightKg = VALUES(unitWeightKg),
           status = VALUES(status),
           everPublished = VALUES(everPublished),
           isImported = VALUES(isImported),
           updatedAt = VALUES(updatedAt)`,
        { replacements, transaction }
      );
    }

    await sequelize.query(
      `INSERT INTO tb_sequence (name, period, currentValue)
       VALUES ('product_master_accessory', '0', 14)
       ON DUPLICATE KEY UPDATE currentValue = 14`,
      { transaction }
    );
  });

  await sequelize.close();

  console.log(
    `IMPORT DONE: total=${rows.length}, inserted=${toInsert.length}, updated=${existingCodes.size}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
