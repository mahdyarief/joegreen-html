#!/usr/bin/env node

/**
 * Read-only BC helper to audit BSO header fields used by BSO-as-Project.
 *
 * It scans actJGPBSOs and reports projectcode blanks, duplicates, missing
 * required references, and values that exceed the intended local DB lengths.
 * It never writes to BC or local DB.
 */

const fs = require("fs");
const path = require("path");
const axios = require("axios");
const dotenv = require("dotenv");

const repoRoot = path.resolve(__dirname, "../../..");

loadEnv(path.join(repoRoot, ".env"));
loadEnv(path.join(repoRoot, "docs", "navision", "http", ".env"), false);

const FIELD_LIMITS = {
  no: 20,
  projectcode: 20,
  projectName: 50,
  sellToCustomerNo: 20,
  shipToAddress: 100,
  shipToAddress2: 50,
  shipToContact: 100,
  shipToPostCode: 20,
};

function loadEnv(filePath, override = false) {
  if (fs.existsSync(filePath)) {
    dotenv.config({ path: filePath, override, quiet: true });
  }
}

function parseArgs(argv) {
  const args = {
    maxRows: 5000,
    pageSize: 200,
    json: false,
    output: null,
    outputDir: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      args.json = true;
      continue;
    }
    if (!arg.startsWith("--")) {
      throw new Error(`Unknown positional argument: ${arg}`);
    }

    const key = arg.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for --${key}`);
    }
    i += 1;

    if (["maxRows", "pageSize"].includes(key)) args[key] = Number.parseInt(value, 10);
    else if (["companyId", "tenantId", "environment", "output", "outputDir"].includes(key)) args[key] = value;
    else throw new Error(`Unknown option: --${key}`);
  }

  if (!Number.isInteger(args.maxRows) || args.maxRows <= 0) {
    throw new Error("--maxRows must be a positive integer");
  }
  if (!Number.isInteger(args.pageSize) || args.pageSize <= 0 || args.pageSize > 1000) {
    throw new Error("--pageSize must be an integer between 1 and 1000");
  }

  return args;
}

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env ${name}. Check .env or docs/navision/http/.env`);
  return value;
}

function envOrArg(args, argName, envName) {
  return args[argName] || process.env[envName];
}

function buildUrls({ tenantId, environment, companyId }) {
  const baseUrl = `https://api.businesscentral.dynamics.com/v2.0/${tenantId}/${environment}`;
  return {
    apiBaseUrl: `${baseUrl}/api/appCentric/actJGP/v2.0/companies(${companyId})`,
    standardApiBaseUrl: `${baseUrl}/api/v2.0/companies(${companyId})`,
  };
}

async function getAccessToken(tenantId) {
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: requiredEnv("BC_CLIENT_ID"),
    client_secret: requiredEnv("BC_CLIENT_SECRET"),
    scope: process.env.BC_SCOPE || "https://api.businesscentral.dynamics.com/.default",
  });

  const response = await axios.post(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    body.toString(),
    { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
  );

  return response.data.access_token;
}

async function getCompanyName(http, standardApiBaseUrl) {
  try {
    const response = await http.get(standardApiBaseUrl);
    return response.data?.displayName || response.data?.name || response.data?.id || "Unknown company";
  } catch (_err) {
    return "Unknown company";
  }
}

async function fetchAllBsoHeaders(http, apiBaseUrl, { maxRows, pageSize }) {
  const select = [
    "no",
    "projectcode",
    "projectName",
    "sellToCustomerNo",
    "shipToAddress",
    "shipToAddress2",
    "shipToContact",
    "shipToPostCode",
    "status",
  ].join(",");

  const rows = [];
  const baseUrl = `${apiBaseUrl}/actJGPBSOs?$select=${select}`;
  let skip = 0;
  let url = `${baseUrl}&$top=${pageSize}`;

  while (url && rows.length < maxRows) {
    const response = await http.get(url);
    const value = Array.isArray(response.data?.value) ? response.data.value : [];
    rows.push(...value);

    if (response.data?.["@odata.nextLink"]) {
      url = response.data["@odata.nextLink"];
      continue;
    }

    // Some custom BC endpoints return a full page without @odata.nextLink.
    // Continue with $skip when the page is full, stop when BC returns a short page.
    if (value.length < pageSize) {
      url = null;
    } else {
      skip += pageSize;
      url = `${baseUrl}&$top=${pageSize}&$skip=${skip}`;
    }
  }

  return rows.slice(0, maxRows);
}

function valueLength(value) {
  return String(value ?? "").length;
}

function trimmed(value) {
  return String(value ?? "").trim();
}

function pickHeader(row) {
  return {
    no: row.no ?? null,
    projectcode: row.projectcode ?? null,
    projectName: row.projectName ?? null,
    sellToCustomerNo: row.sellToCustomerNo ?? null,
    shipToAddress: row.shipToAddress ?? null,
    shipToAddress2: row.shipToAddress2 ?? null,
    shipToContact: row.shipToContact ?? null,
    shipToPostCode: row.shipToPostCode ?? null,
    status: row.status ?? null,
  };
}

function analyze(rows) {
  const uniqueByNo = new Map();
  rows.forEach(row => {
    const no = trimmed(row.no);
    if (no && !uniqueByNo.has(no)) uniqueByNo.set(no, row);
  });

  const uniqueRows = [...uniqueByNo.values()];
  const blankNo = rows.filter(row => !trimmed(row.no)).map(pickHeader);
  const blankProjectCode = uniqueRows.filter(row => !trimmed(row.projectcode)).map(pickHeader);
  const missingSellToCustomerNo = uniqueRows
    .filter(row => !trimmed(row.sellToCustomerNo))
    .map(pickHeader);

  const byProjectCode = new Map();
  uniqueRows.forEach(row => {
    const key = trimmed(row.projectcode);
    if (!key) return;
    if (!byProjectCode.has(key)) byProjectCode.set(key, []);
    byProjectCode.get(key).push(pickHeader(row));
  });

  const duplicateProjectCodes = [...byProjectCode.entries()]
    .filter(([, group]) => group.length > 1)
    .map(([projectcode, rowsForCode]) => ({
      projectcode,
      count: rowsForCode.length,
      rows: rowsForCode,
    }));

  const overLength = {};
  Object.entries(FIELD_LIMITS).forEach(([field, limit]) => {
    const rowsOverLimit = uniqueRows
      .filter(row => valueLength(row[field]) > limit)
      .map(row => ({
        no: row.no ?? null,
        projectcode: row.projectcode ?? null,
        field,
        length: valueLength(row[field]),
        limit,
        value: row[field] ?? null,
      }));

    if (rowsOverLimit.length) overLength[field] = rowsOverLimit;
  });

  const maxLengths = {};
  Object.keys(FIELD_LIMITS).forEach(field => {
    maxLengths[field] = uniqueRows.reduce(
      (max, row) => Math.max(max, valueLength(row[field])),
      0
    );
  });

  return {
    summary: {
      fetchedRows: rows.length,
      uniqueBsoNos: uniqueRows.length,
      blankNo: blankNo.length,
      blankProjectCode: blankProjectCode.length,
      duplicateProjectCodeGroups: duplicateProjectCodes.length,
      missingSellToCustomerNo: missingSellToCustomerNo.length,
      overLengthFields: Object.keys(overLength).length,
      maxLengths,
    },
    invalid: {
      blankNo,
      blankProjectCode,
      duplicateProjectCodes,
      missingSellToCustomerNo,
      overLength,
    },
  };
}

function printHuman(result, context) {
  const { summary, invalid } = result;
  console.log("BC BSO Project Code Audit");
  console.log("=========================");
  console.log(`Company       : ${context.companyName}`);
  console.log(`Company ID    : ${context.companyId}`);
  console.log(`Environment   : ${context.environment}`);
  console.log(`Fetched rows  : ${summary.fetchedRows}`);
  console.log(`Unique BSO No : ${summary.uniqueBsoNos}`);
  console.log("");
  console.log("Summary");
  console.log("-------");
  console.log(`Blank BSO no              : ${summary.blankNo}`);
  console.log(`Blank projectcode         : ${summary.blankProjectCode}`);
  console.log(`Duplicate projectcode grp : ${summary.duplicateProjectCodeGroups}`);
  console.log(`Missing sellToCustomerNo  : ${summary.missingSellToCustomerNo}`);
  console.log(`Over-length fields        : ${summary.overLengthFields}`);
  console.log("");
  console.log("Max lengths");
  console.table(summary.maxLengths);

  if (invalid.blankProjectCode.length) {
    console.log("\nBlank projectcode samples");
    console.table(invalid.blankProjectCode.slice(0, 20));
  }

  if (invalid.duplicateProjectCodes.length) {
    console.log("\nDuplicate projectcode groups");
    invalid.duplicateProjectCodes.slice(0, 20).forEach(group => {
      console.log(`- ${group.projectcode} (${group.count})`);
      console.table(group.rows);
    });
  }

  if (invalid.missingSellToCustomerNo.length) {
    console.log("\nMissing sellToCustomerNo samples");
    console.table(invalid.missingSellToCustomerNo.slice(0, 20));
  }

  if (Object.keys(invalid.overLength).length) {
    console.log("\nOver-length values");
    Object.entries(invalid.overLength).forEach(([field, rows]) => {
      console.log(`- ${field}`);
      console.table(rows.slice(0, 20));
    });
  }
}

function buildTimestampForFileName(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, "-");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const tenantId = envOrArg(args, "tenantId", "BC_TENANT_ID");
  const environment = envOrArg(args, "environment", "BC_ENVIRONMENT");
  const companyId = envOrArg(args, "companyId", "BC_SALES_COMPANY_ID");

  if (!tenantId) throw new Error("Missing --tenantId or BC_TENANT_ID");
  if (!environment) throw new Error("Missing --environment or BC_ENVIRONMENT");
  if (!companyId) throw new Error("Missing --companyId or BC_SALES_COMPANY_ID");

  const { apiBaseUrl, standardApiBaseUrl } = buildUrls({ tenantId, environment, companyId });
  const accessToken = await getAccessToken(tenantId);
  const http = axios.create({
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 30000,
  });

  const [companyName, rows] = await Promise.all([
    getCompanyName(http, standardApiBaseUrl),
    fetchAllBsoHeaders(http, apiBaseUrl, args),
  ]);

  const result = {
    checkedAt: new Date().toISOString(),
    context: {
      companyName,
      companyId,
      environment,
      maxRows: args.maxRows,
      pageSize: args.pageSize,
    },
    ...analyze(rows),
  };

  const outputPath = args.output
    ? path.resolve(args.output)
    : args.outputDir
      ? path.resolve(
          args.outputDir,
          `bc-bso-project-code-audit-${buildTimestampForFileName()}.json`
        )
      : null;

  if (outputPath) {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
  }

  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    printHuman(result, result.context);
    if (outputPath) console.log(`\nJSON written to ${outputPath}`);
  }
}

main().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
