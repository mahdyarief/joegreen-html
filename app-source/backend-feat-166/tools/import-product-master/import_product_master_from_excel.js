#!/usr/bin/env node

const path = require("path");
const fs = require("fs");
const { Sequelize } = require("sequelize");
const xlsx = require("xlsx");
const { v7: uuidv7 } = require("uuid");
const { createReportWriter } = require("./lib/reportWriter");
const { buildRowsFromWorkbook } = require("./lib/importProductMaster");

/**
 * Load compiled config from dist.
 * @returns {{env: Record<string, unknown>, const: Record<string, unknown>}} App config.
 */
function loadConfig() {
  const configModule = require("../../dist/config/AllConfig");
  return configModule.default || configModule;
}

/**
 * Parse CLI arguments.
 * @param {string[]} argv - Raw process.argv.
 * @returns {{file: string, sheet: string|null, limit: number|null, batch: number, check: boolean, apply: boolean}}
 */
function parseArgs(argv) {
  const args = argv.slice(2);
  const getValue = (name, defaultValue) => {
    const idx = args.indexOf(`--${name}`);
    if (idx === -1) return defaultValue;
    return args[idx + 1];
  };

  return {
    // Excel file path (supports replacing file as long as format matches).
    file: getValue("file", "docs/xlsx/Panel_converted_per_product_v3.xlsx"),
    sheet: getValue("sheet", null),
    limit: getValue("limit", null) ? Number(getValue("limit", null)) : null,
    batch: getValue("batch", null) ? Number(getValue("batch", null)) : 300,
    check: args.includes("--check"),
    apply: args.includes("--apply"),
  };
}

/**
 * Normalize value for DB insert.
 * @param {unknown} value - Value to normalize.
 * @returns {unknown} Normalized value.
 */
function toDbValue(value) {
  if (value === undefined) return null;
  return value === null ? null : value;
}

/**
 * Main entrypoint.
 * @returns {Promise<void>} Void.
 */
async function main() {
  const opts = parseArgs(process.argv);
  if (!opts.check && !opts.apply) {
    opts.check = true;
  }

  // Load workbook (supports multi-sheet).
  const filePath = path.resolve(opts.file);
  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }

  const workbook = xlsx.readFile(filePath);
  const rows = buildRowsFromWorkbook(workbook, opts);

  // Report writer for invalid/conflict rows.
  const reportPath = path.resolve("tmp/import_validation_report.csv");
  const reportHeaders = [
    "type",
    "sheet",
    "row",
    "reason",
    "name",
    "panelType",
    "thickness",
    "diameter",
    "hollow",
    "width",
    "wireType",
    "wiredCode",
    "minLength",
    "maxLength",
    "dryWeight",
    "raw",
  ];
  const report = createReportWriter(reportPath, reportHeaders);

  const validRows = [];
  let invalidCount = 0;
  let duplicateCount = 0;
  let replacedCount = 0;
  let normalizedCount = 0;

  // Collect valid rows and write invalids to report.
  for (const row of rows) {
    if (!row.ok) {
      invalidCount += 1;
      report.writeRow({
        type: "INVALID",
        sheet: row.sheetName,
        row: row.rowNumber,
        reason: row.errors.join("; "),
        name: row.raw["Product name"] || "",
        panelType: row.raw["Panel Type"] || "",
        thickness: row.raw["Product thickness dll"] || "",
        diameter: "",
        hollow: "",
        width: "",
        wireType: row.raw["Wire/non wire"] || "",
        wiredCode: row.raw["Wired Thickness"] || "",
        minLength: row.raw["Min Length"] || "",
        maxLength: row.raw["Max Length"] || "",
        dryWeight: row.raw["Dry weight"] || "",
        raw: JSON.stringify(row.raw),
      });
      continue;
    }
    if (row.data && Array.isArray(row.data.normalizationWarnings) && row.data.normalizationWarnings.length > 0) {
      normalizedCount += 1;
      report.writeRow({
        type: "NORMALIZED",
        sheet: row.sheetName,
        row: row.rowNumber,
        reason: row.data.normalizationWarnings.join("; "),
        name: row.data.name,
        panelType: row.data.panelType,
        thickness: row.data.thicknessMm,
        diameter: row.data.diameterMm,
        hollow: row.data.hollowCount,
        width: row.data.widthMm,
        wireType: row.data.wireType,
        wiredCode: row.data.wiredCode,
        minLength: row.data.minLengthMm,
        maxLength: row.data.maxLengthMm,
        dryWeight: row.data.dryWeightPerM2,
        raw: JSON.stringify(row.raw),
      });
    }
    validRows.push(row);
  }

  // Detect duplicate codes within the Excel (valid rows only).
  const codeMap = new Map();
  for (const row of validRows) {
    const code = row.data.code;
    if (!code) continue;
    const list = codeMap.get(code) || [];
    list.push(row);
    codeMap.set(code, list);
  }

  for (const [code, list] of codeMap.entries()) {
    if (list.length < 2) continue;
    duplicateCount += list.length - 1;
    for (const item of list) {
      report.writeRow({
        type: "DUPLICATE_EXCEL",
        sheet: item.sheetName,
        row: item.rowNumber,
        reason: `DUPLICATE_CODE_IN_EXCEL:${code}`,
        name: item.data.name,
        panelType: item.data.panelType,
        thickness: item.data.thicknessMm,
        diameter: item.data.diameterMm,
        hollow: item.data.hollowCount,
        width: item.data.widthMm,
        wireType: item.data.wireType,
        wiredCode: item.data.wiredCode,
        minLength: item.data.minLengthMm,
        maxLength: item.data.maxLengthMm,
        dryWeight: item.data.dryWeightPerM2,
        raw: JSON.stringify(item.raw),
      });
    }
  }

  if (opts.check && !opts.apply) {
    report.close();
    console.log(
      `CHECK ONLY: valid=${validRows.length}, invalid=${invalidCount}, duplicateExcel=${duplicateCount}, normalized=${normalizedCount}`
    );
    console.log(`Report: ${reportPath}`);
    return;
  }

  // DB connection for apply mode.
  const config = loadConfig();
  const env = config.env;

  const sequelize = new Sequelize(
    env.DB_NAME,
    env.DB_USERNAME,
    env.DB_PASSWORD,
    {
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
      dialectOptions: env.DB_SOCKET_PATH
        ? { socketPath: env.DB_SOCKET_PATH }
        : undefined,
    }
  );

  // Preload existing codes to detect conflicts.
  const [existingRows] = await sequelize.query(
    `SELECT code, name, panelType, thicknessMm, diameterMm, hollowCount, widthMm, wireType, wiredCode, minLengthMm, maxLengthMm, dryWeightPerM2
     FROM tb_product_master`
  );
  const existingMap = new Map();
  for (const row of existingRows) {
    existingMap.set(row.code, row);
  }

  const upsertRows = [];
  const now = new Date();

  // Normalize for insert/upsert payload.
  for (const row of validRows) {
    const data = row.data;
    const existing = existingMap.get(data.code);
    if (existing) {
      replacedCount += 1;
      report.writeRow({
        type: "REPLACED",
        sheet: row.sheetName,
        row: row.rowNumber,
        reason: "REPLACED_EXISTING_CODE",
        name: data.name,
        panelType: data.panelType,
        thickness: data.thicknessMm,
        diameter: data.diameterMm,
        hollow: data.hollowCount,
        width: data.widthMm,
        wireType: data.wireType,
        wiredCode: data.wiredCode,
        minLength: data.minLengthMm,
        maxLength: data.maxLengthMm,
        dryWeight: data.dryWeightPerM2,
        raw: JSON.stringify(row.raw),
      });
    }

    upsertRows.push({
      id: uuidv7(),
      category: "PANEL",
      code: data.code,
      name: data.name,
      description: data.description,
      panelType: data.panelType,
      thicknessMm: data.thicknessMm,
      diameterMm: data.diameterMm,
      hollowCount: data.hollowCount,
      widthMm: data.widthMm,
      wireType: data.wireType,
      wiredCode: data.wiredCode,
      dryWeightPerM2: data.dryWeightPerM2,
      lengthStepMm: 50,
      minLengthMm: data.minLengthMm,
      maxLengthMm: data.maxLengthMm,
      displaySpecification: data.displaySpecification,
      unitOfMeasure: "PC",
      unitWeightKg: null,
      status: "INACTIVE",
      everPublished: false,
      isImported: true,
      notes: data.notes,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Bulk upsert per batch with notes update on duplicate.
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
    "createdAt",
    "updatedAt",
  ];

  let inserted = 0;
  let updatedNotes = 0;

  // Batch insert for performance.
  for (let i = 0; i < upsertRows.length; i += opts.batch) {
    const batch = upsertRows.slice(i, i + opts.batch);
    const placeholders = batch
      .map(() => `(${columns.map(() => "?").join(",")})`)
      .join(",");

    const replacements = [];
    for (const row of batch) {
      for (const col of columns) {
        replacements.push(toDbValue(row[col]));
      }
    }

    const sql = `INSERT INTO tb_product_master (${columns.join(
      ","
    )}) VALUES ${placeholders}
      ON DUPLICATE KEY UPDATE
        minLengthMm = VALUES(minLengthMm),
        maxLengthMm = VALUES(maxLengthMm),
        dryWeightPerM2 = VALUES(dryWeightPerM2),
        lengthStepMm = VALUES(lengthStepMm),
        unitOfMeasure = VALUES(unitOfMeasure),
        description = VALUES(description),
        displaySpecification = VALUES(displaySpecification),
        notes = VALUES(notes),
        updatedAt = VALUES(updatedAt)`;

    const [result] = await sequelize.query(sql, { replacements });

    const affected =
      result && result.affectedRows ? Number(result.affectedRows) : 0;
    const estimatedInserted = Math.min(batch.length, affected);
    inserted += estimatedInserted;
    updatedNotes += Math.max(0, affected - estimatedInserted);
  }

  report.close();
  await sequelize.close();

  console.log(
    `APPLY DONE: total=${rows.length}, valid=${validRows.length}, invalid=${invalidCount}`
  );
  console.log(`Duplicate in Excel: ${duplicateCount}`);
  console.log(`Normalized rows: ${normalizedCount}`);
  console.log(`Replaced existing DB rows: ${replacedCount}`);
  console.log(`Inserted (est): ${inserted}`);
  console.log(`Updated notes (est): ${updatedNotes}`);
  console.log(`Report: ${reportPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
