#!/usr/bin/env node

/**
 * Read-only BC helper to find BSO lines that can be used for SO smoke tests.
 *
 * It scans BSO headers + lines, checks each line with
 * JGPIntegrationMgt_fnGetBSOLineLineAvailability, then prints candidates grouped
 * by customer. It never creates staging rows and never calls CreateSOFromStaging.
 */

const fs = require("fs");
const path = require("path");
const axios = require("axios");
const dotenv = require("dotenv");

const repoRoot = path.resolve(__dirname, "../../..");

loadEnv(path.join(repoRoot, ".env"));
loadEnv(path.join(repoRoot, "docs", "navision", "http", ".env"), false);

function loadEnv(filePath, override = false) {
  if (fs.existsSync(filePath)) {
    dotenv.config({ path: filePath, override, quiet: true });
  }
}

function parseArgs(argv) {
  const args = {
    minAvailability: 1,
    limit: 30,
    maxBso: 80,
    maxChecks: 120,
    concurrency: 4,
    distinctCustomers: null,
    json: false,
    quiet: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      args.json = true;
      continue;
    }
    if (arg === "--quiet") {
      args.quiet = true;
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

    if (["minAvailability"].includes(key)) args[key] = Number(value);
    else if (["limit", "maxBso", "maxChecks", "concurrency", "distinctCustomers"].includes(key)) args[key] = Number.parseInt(value, 10);
    else if (["companyId", "tenantId", "environment"].includes(key)) args[key] = value;
    else throw new Error(`Unknown option: --${key}`);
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
    baseUrl,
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

async function fetchAll(http, firstUrl, maxRows) {
  const rows = [];
  let url = firstUrl;

  while (url && rows.length < maxRows) {
    const response = await http.get(url);
    const value = Array.isArray(response.data?.value) ? response.data.value : [];
    rows.push(...value);
    url = response.data?.["@odata.nextLink"] || null;
  }

  return rows.slice(0, maxRows);
}

function progress(options, message) {
  if (!options.quiet) console.error(`[progress] ${message}`);
}

async function getAvailability(http, baseUrl, companyId, blanketOrderNo, blanketOrderLineNo) {
  const response = await http.post(
    `${baseUrl}/ODataV4/JGPIntegrationMgt_fnGetBSOLineLineAvailability?company=${companyId}`,
    {
      blanketOrderNo,
      blanketOrderLineNo: Number(blanketOrderLineNo),
    }
  );

  return Number(response.data?.value);
}

function firstValue(row, keys) {
  for (const key of keys) {
    if (row && row[key] !== undefined && row[key] !== null && row[key] !== "") return row[key];
  }
  return null;
}

function normalizeLine(header, line) {
  const documentNo = firstValue(line, ["documentNo", "blanketOrderNo", "Document_No", "Document No."]) ||
    firstValue(header, ["no", "number", "documentNo"]);
  const lineNo = firstValue(line, ["lineNo", "lineNumber", "blanketOrderLineNo", "Line_No", "Line No."]);
  const itemNo = firstValue(line, ["itemNo", "no", "number", "itemNumber", "Item_No", "No."]);

  return {
    customerNo: firstValue(header, ["sellToCustomerNo", "customerNo", "sellToCustomerNumber", "billToCustomerNo"]),
    customerName: firstValue(header, ["sellToCustomerName", "customerName", "billToName", "name"]),
    blanketOrderNo: documentNo,
    blanketOrderLineNo: lineNo,
    itemNo,
    description: firstValue(line, ["description", "itemDescription", "Description"]),
    quantity: toNumberOrNull(firstValue(line, ["quantity", "Quantity"])),
    outstandingQuantity: toNumberOrNull(firstValue(line, ["outstandingQuantity", "Outstanding_Quantity"])),
    uomCode: firstValue(line, ["unitOfMeasureCode", "uomCode", "uom", "Unit_of_Measure_Code"]),
    quantity2nd: toNumberOrNull(firstValue(line, ["quantity2nd", "quantity2Nd", "Quantity_2nd"])),
    uom2ndCode: firstValue(line, ["unitOfMeasure2ndCode", "uom2ndCode", "uom2NdCode", "uom2nd", "Unit_of_Measure_2nd_Code"]),
    width: toNumberOrNull(firstValue(line, ["width", "Width"])),
    length: toNumberOrNull(firstValue(line, ["length", "Length"])),
  };
}

function toNumberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getLines(header) {
  const possible = [
    header.actJGPBSOLines,
    header.actJGPBsoLines,
    header.lines,
    header.salesLines,
    header.blanketSalesOrderLines,
  ];

  return possible.find(Array.isArray) || [];
}

function hasUsableLineIdentity(candidate) {
  return Boolean(candidate.blanketOrderNo && candidate.blanketOrderLineNo && candidate.itemNo);
}

function customerKey(candidate) {
  return `${candidate.customerNo || "-"} | ${candidate.customerName || "-"}`;
}

function suggestedQuantity(candidate) {
  const quantity2nd = candidate.uom2ndCode ? 1 : null;
  if (candidate.uom2ndCode === "PC" && candidate.quantity && candidate.quantity2nd) {
    const perPc = candidate.quantity / candidate.quantity2nd;
    if (Number.isFinite(perPc) && perPc > 0 && perPc <= candidate.availability) {
      return {
        quantity: round(perPc, 5),
        uomCode: candidate.uomCode,
        quantity2nd,
        uom2ndCode: candidate.uom2ndCode,
      };
    }
  }

  if (candidate.uom2ndCode === "PC" && candidate.uomCode === "M2" && candidate.width && candidate.length) {
    const m2PerPc = (candidate.width * candidate.length) / 1000000;
    if (Number.isFinite(m2PerPc) && m2PerPc > 0 && m2PerPc <= candidate.availability) {
      return {
        quantity: round(m2PerPc, 5),
        uomCode: candidate.uomCode,
        quantity2nd,
        uom2ndCode: candidate.uom2ndCode,
      };
    }
  }

  return {
    quantity: Math.min(1, candidate.availability),
    uomCode: candidate.uomCode,
    quantity2nd,
    uom2ndCode: candidate.uom2ndCode,
  };
}

function round(value, digits) {
  const multiplier = 10 ** digits;
  return Math.round(value * multiplier) / multiplier;
}

function printText({ companyId, companyName, candidates, options, scanned }) {
  console.log(`Company: ${companyName}`);
  console.log(`Company ID: ${companyId}`);
  console.log(`Min availability: ${options.minAvailability}`);
  if (options.distinctCustomers) console.log(`Target distinct customers: ${options.distinctCustomers}`);
  if (scanned) {
    console.log(`Scanned BSO headers: ${scanned.bsoHeaders}`);
    console.log(`Usable BSO lines: ${scanned.bsoLines}`);
    console.log(`Availability checks: ${scanned.availabilityChecked}/${scanned.bsoLinesLimitedForAvailabilityCheck}`);
    console.log(`Distinct customers found: ${scanned.distinctCustomersFound}`);
  }
  console.log(`Candidates: ${candidates.length}`);
  console.log("");

  if (candidates.length === 0) {
    console.log("No candidate found. Try increasing --maxBso or lowering --minAvailability.");
    return;
  }

  const byCustomer = new Map();
  for (const candidate of candidates) {
    const key = customerKey(candidate);
    if (!byCustomer.has(key)) byCustomer.set(key, []);
    byCustomer.get(key).push(candidate);
  }

  for (const [customer, rows] of byCustomer) {
    console.log(`Customer: ${customer}`);
    for (const row of rows) {
      const suggested = row.suggestedPayload;
      console.log(`- BSO ${row.blanketOrderNo} line ${row.blanketOrderLineNo}`);
      console.log(`  Item: ${row.itemNo}${row.description ? ` | ${row.description}` : ""}`);
      console.log(`  Availability: ${row.availability} ${row.uomCode || ""}`.trim());
      if (row.uom2ndCode) console.log(`  Second UOM: ${row.uom2ndCode}${row.quantity2nd ? ` | line quantity2nd ${row.quantity2nd}` : ""}`);
      console.log(`  Suggested payload: quantity=${suggested.quantity}${suggested.uomCode ? ` ${suggested.uomCode}` : ""}${suggested.quantity2nd ? `, quantity2nd=${suggested.quantity2nd} ${suggested.uom2ndCode}` : ""}`);
    }
    console.log("");
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const tenantId = envOrArg(options, "tenantId", "BC_TENANT_ID");
  const environment = envOrArg(options, "environment", "BC_ENVIRONMENT");
  const companyId = options.companyId;

  if (!tenantId) throw new Error("Missing --tenantId or BC_TENANT_ID");
  if (!environment) throw new Error("Missing --environment or BC_ENVIRONMENT");
  if (!companyId) throw new Error("Missing --companyId");
  if (!Number.isFinite(options.minAvailability)) throw new Error("--minAvailability must be a number");
  if (!Number.isInteger(options.limit) || options.limit <= 0) throw new Error("--limit must be a positive integer");
  if (!Number.isInteger(options.maxBso) || options.maxBso <= 0) throw new Error("--maxBso must be a positive integer");
  if (!Number.isInteger(options.maxChecks) || options.maxChecks <= 0) throw new Error("--maxChecks must be a positive integer");
  if (!Number.isInteger(options.concurrency) || options.concurrency <= 0) throw new Error("--concurrency must be a positive integer");
  if (options.distinctCustomers !== null && (!Number.isInteger(options.distinctCustomers) || options.distinctCustomers <= 0)) {
    throw new Error("--distinctCustomers must be a positive integer");
  }

  const urls = buildUrls({ tenantId, environment, companyId });
  const accessToken = await getAccessToken(tenantId);
  const http = axios.create({
    timeout: Number(process.env.BC_REQUEST_TIMEOUT_MS || 30000),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
  });

  const companyName = await getCompanyName(http, urls.standardApiBaseUrl);
  progress(options, `Company loaded: ${companyName}`);

  const bsoUrl = `${urls.apiBaseUrl}/actJGPBSOs?$expand=actJGPBSOLines`;
  progress(options, `Fetching BSO headers, maxBso=${options.maxBso}`);
  const bsoHeaders = await fetchAll(http, bsoUrl, options.maxBso);
  progress(options, `Fetched BSO headers: ${bsoHeaders.length}`);

  const rawCandidates = [];

  for (const header of bsoHeaders) {
    for (const line of getLines(header)) {
      const candidate = normalizeLine(header, line);
      if (hasUsableLineIdentity(candidate)) rawCandidates.push(candidate);
    }
  }
  progress(options, `Collected usable BSO lines: ${rawCandidates.length}`);

  const candidates = [];
  const foundCustomerKeys = new Set();
  let checkedCount = 0;

  const candidatesToCheck = rawCandidates
    .filter((candidate) => candidate.outstandingQuantity === null || candidate.outstandingQuantity > 0)
    .sort((left, right) => (right.outstandingQuantity || 0) - (left.outstandingQuantity || 0))
    .slice(0, options.maxChecks);
  progress(options, `Availability check queue: ${candidatesToCheck.length}/${rawCandidates.length} lines`);

  const hasEnoughCandidates = () => {
    if (options.distinctCustomers) return foundCustomerKeys.size >= options.distinctCustomers;
    return candidates.length >= options.limit;
  };

  for (let start = 0; start < candidatesToCheck.length && !hasEnoughCandidates(); start += options.concurrency) {
    const chunk = candidatesToCheck.slice(start, start + options.concurrency);
    const checkedChunk = await Promise.all(chunk.map(async (candidate) => {
      try {
        const availability = await getAvailability(
          http,
          urls.baseUrl,
          companyId,
          candidate.blanketOrderNo,
          candidate.blanketOrderLineNo
        );

        return {
          ...candidate,
          availability,
          availabilityCheckOk: true,
        };
      } catch (err) {
        return {
          ...candidate,
          availability: null,
          availabilityCheckOk: false,
          availabilityError: err.response?.data?.error?.message || err.response?.data || err.message,
        };
      }
    }));

    checkedCount += checkedChunk.length;

    for (const candidate of checkedChunk) {
      if (
        candidate.availabilityCheckOk &&
        Number.isFinite(candidate.availability) &&
        candidate.availability >= options.minAvailability
      ) {
        const enrichedCandidate = {
          ...candidate,
          suggestedPayload: suggestedQuantity(candidate),
        };
        const key = customerKey(enrichedCandidate);

        if (options.distinctCustomers) {
          if (!foundCustomerKeys.has(key)) {
            foundCustomerKeys.add(key);
            candidates.push(enrichedCandidate);
          }
        } else {
          foundCustomerKeys.add(key);
          candidates.push(enrichedCandidate);
        }
      }

      if (hasEnoughCandidates()) break;
    }

    progress(
      options,
      `Checked ${checkedCount}/${candidatesToCheck.length}; candidates=${candidates.length}; distinctCustomers=${foundCustomerKeys.size}`
    );
  }

  const scanned = {
    bsoHeaders: bsoHeaders.length,
    bsoLines: rawCandidates.length,
    bsoLinesLimitedForAvailabilityCheck: candidatesToCheck.length,
    availabilityChecked: checkedCount,
    distinctCustomersFound: foundCustomerKeys.size,
  };

  const output = {
    generatedAt: new Date().toISOString(),
    tenantId,
    environment,
    companyId,
    companyName,
    options,
    scanned,
    candidates,
  };

  if (options.json) {
    console.log(JSON.stringify(output, null, 2));
  } else {
    printText({ companyId, companyName, candidates, options, scanned });
  }
}

main().catch((err) => {
  console.error(`[find-so-test-candidates] ${err.message}`);
  process.exit(1);
});
