import { staging } from "./staging-snapshot.js";
import { bundleRange } from "../lib/bundle-rules.js";
import { bcRunLabels } from "./bc-run-labels.js";
import { productionBcItems, productionBcItemUoms } from "./bc-production-catalog.js";

export const read = table => {
  const [fields, records] = staging[table];
  return records.map(values => Object.fromEntries(fields.map((field, i) => [field, values[i]])));
};
export const index = (rows, key = "id") => new Map(rows.map(row => [row[key], row]));
export function group(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    const value = row[key];
    if (!groups.has(value)) groups.set(value, []);
    groups.get(value).push(row);
  }
  return value => groups.get(value) ?? [];
}
export const numeric = (row, fields) => {
  for (const field of fields.split(" ")) if (row[field] != null) row[field] = Number(row[field]);
  return row;
};
export const boolean = value => value === "1";
export const iso = value => value?.replace(" ", "T").replace(/(\d\d:\d\d:\d\d)(\.\d+)?$/, "$1$2Z") ?? null;
const title = value => value ? value.slice(0, 1) + value.slice(1).toLowerCase().replaceAll("_", " ") : "";
// The project picker and order form use numeric local IDs. Keep the source UUID alongside each ID.
function localIds(rows) {
  return index(rows.map(({ previewId, ...row }) => ({ ...row, stagingId: row.id, id: previewId })), "stagingId");
}

export function stagingMasterData() {
  const products = read("tb_product_master").filter(row => !row.deletedAt).map(row => ({
    ...numeric(row, "thicknessMm diameterMm hollowCount widthMm dryWeightPerM2 lengthStepMm minLengthMm maxLengthMm unitWeightKg"),
    ...bundleRange(row.thicknessMm),
    source: row.externalKey ? "BC" : "E_ORDERING", everPublished: boolean(row.everPublished),
    isImported: boolean(row.isImported), createdAt: iso(row.createdAt), updatedAt: iso(row.updatedAt), ImageUpload: null,
  }));
  const productById = index(products);
  const accessoriesByKey = index(products.filter(row => row.category === "ACCESSORY"), "externalKey");
  const bcItemLinks = index(read("bcItemLinks"), "no");
  const productionItemNos = new Set(productionBcItems.map(item => item.no));
  const uomsFor = group([...read("tb_bc_item_uoms").filter(row => !productionItemNos.has(row.itemNo)), ...productionBcItemUoms], "itemNo");
  const bcItems = [...read("tb_bc_items").filter(row => !productionItemNos.has(row.no)), ...productionBcItems].map(row => {
    const linked = bcItemLinks.get(row.no);
    const master = productById.get(linked?.ProductMasterId) ?? accessoriesByKey.get(`BC:PRODUCT:${row.no}`);
    const uoms = uomsFor(row.no).map(uom => numeric(uom, "qtyPerUOM thickness width length"));
    return {
      ...numeric(row, "thickness hollow diameter width length kgPerM2"),
      description: row.description ?? "", uoms, pieceUom: uoms.find(uom => uom.code === "PC")?.code ?? null,
      ...(master && { normalizedProductCode: master.code }),
      ...(linked && { normalizedItemCode: linked.itemCode, hasDimensionMismatch: row.no !== linked.itemCode }),
      localStatus: { status: master ? "IMPORTED" : "NEW", productMasterId: master?.id ?? null, itemId: linked?.id ?? null },
    };
  });

  const customerByKey = localIds(read("tb_customer").filter(row => !row.deletedAt));
  const bcCustomerRows = read("tb_bc_customers");
  const bcCustomerByNo = index(bcCustomerRows, "no");
  // Mock only: use the customer number for a repeatable sample from staging tb_bc_customers.postCode.
  const postalSamples = [...new Set(bcCustomerRows.map(row => row.postCode?.trim()).filter(code => /^\d{6}$/.test(code)))].sort();
  const customers = [...customerByKey.values()].map(row => ({
    ...row, name: row.name ?? "", company: row.company ?? "", source: row.externalKey ? "BC" : "LOCAL",
    postalCode: row.postalCode?.trim() || bcCustomerByNo.get(row.registrationNumber)?.postCode?.trim()
      || postalSamples[row.id % postalSamples.length] || null,
    createdAt: iso(row.createdAt), updatedAt: iso(row.updatedAt),
  }));
  const customerByNo = index(customers, "registrationNumber");
  const bcCustomers = bcCustomerRows.map(row => ({
    ...row, name: row.name ?? "", businessRegistrationNumber: customerByNo.get(row.no)?.businessRegistrationNumber ?? "",
  }));
  const allowedFor = group(read("tb_project_allowed_product"), "ProjectId");
  const lineProductsFor = group(read("tb_project_bso_line_product"), "ProjectId");
  const members = read("tb_project_account");
  const membersFor = group(members, "ProjectId");
  const projectsFor = group(members, "AccountId");
  const projectByKey = localIds(read("tb_project").filter(row => !row.deletedAt));
  // Mock only: user enabled pickup for C-00416 / C042/02 (staging BSO-JGMPL23-00053).
  const pickupProject = [...projectByKey.values()].find(row => row.code === "C042/02" &&
    customerByKey.get(row.CustomerId)?.registrationNumber === "C-00416");
  const projects = [...projectByKey.values()].map(row => ({
    ...row,
    customerId: customerByKey.get(row.CustomerId)?.id, CustomerId: customerByKey.get(row.CustomerId)?.id,
    accountIds: membersFor(row.stagingId).map(member => member.AccountId),
    allowedProducts: allowedFor(row.stagingId).map(allowed => ({
      ProductMasterId: allowed.ProductMasterId,
      selfCollectionEnabled: row === pickupProject || boolean(allowed.selfCollectionEnabled),
      bsoLineSummary: lineProductsFor(row.stagingId).filter(line => line.ProductMasterId === allowed.ProductMasterId).map(line => ({
        id: line.BcBlanketSalesOrderLineId, bsoNo: line.bcBlanketOrderNo, bsoLineNo: Number(line.bcBlanketOrderLineNo),
        bcItemNo: line.bcBlanketOrderLineItemNo, lengthMm: line.lengthMm == null ? null : Number(line.lengthMm),
        isActiveFromBc: boolean(line.isActiveFromBc), status: boolean(line.isActiveFromBc) ? "ACTIVE" : "INACTIVE",
      })),
    })),
    createdAt: iso(row.createdAt), updatedAt: iso(row.updatedAt),
  }));
  const projectByBso = index(projects, "BcBlanketSalesOrderId");
  const bcLinesFor = group(read("tb_bc_blanket_sales_order_lines"), "documentNo");
  const bcProjects = read("tb_bc_blanket_sales_orders").map(row => ({
    ...row, displayName: row.projectName ?? "", projectCode: row.projectCode ?? "",
    linkedProjectId: projectByBso.get(row.id)?.id ?? null, sellToCustomerNo: row.sellToCustomerNo ?? "",
    status: boolean(row.isActiveFromBc) ? "ACTIVE" : "INACTIVE",
    bsoStatus: row.bsoStatus?.toUpperCase().replaceAll(" ", "_") ?? null,
    lines: bcLinesFor(row.no).map(line => ({
      id: line.id, bsoNo: line.documentNo, bsoLineNo: Number(line.lineNo), bcItemNo: line.itemNo,
      ProductMasterId: line.ProductMasterId, lengthMm: line.length == null ? null : Number(line.length),
      isActiveFromBc: boolean(line.isActiveFromBc), status: boolean(line.isActiveFromBc) ? "ACTIVE" : "INACTIVE",
    })),
  }));

  const permissionById = index(read("tb_permission"));
  const permissionsFor = group(read("tb_role_permission"), "RoleId");
  // Source: backend-feat-166/tests/fixtures/rbac.ts SEEDED_ROLE_PERMISSION_CODE_MAP.
  const customerDefaults = {
    "Customer Creator": ["order.order.create", "order.order.read_active_project", "order.order.update_own",
      "order.order.update_shipping", "order.order.print_detail", "order.replacement_claim.create",
      "order.replacement_claim.read_active_project"],
    "Customer Approver": ["order.order.read_active_project", "order.order.approve_customer",
      "order.order.print_detail", "order.replacement_claim.read_active_project"],
  };
  const roles = read("tb_role").filter(row => !row.deletedAt).map(row => {
    const codes = permissionsFor(row.id).map(link => permissionById.get(link.PermissionId).code);
    // Mock only: workflow/requirement.md MD-07 grants read access to the two customer roles.
    if (row.roleType === "EXTERNAL" && Object.hasOwn(customerDefaults, row.name)) {
      if (!codes.length) codes.push(...customerDefaults[row.name]);
      codes.push("settings.user_guide.read");
    }
    return { ...row, PermissionIds: [...new Set(codes)] };
  });
  const accounts = read("tb_account").filter(row => !row.deletedAt).map(row => ({
    ...row, email: "", CustomerId: customerByKey.get(row.CustomerId)?.id ?? null,
    ProjectIds: projectsFor(row.id).map(member => projectByKey.get(member.ProjectId)?.id).filter(id => id != null),
  }));
  const trucks = read("tb_truck").filter(row => !row.deletedAt)
    .map(row => ({ ...numeric(row, "maxLoadTon belowToleranceTon aboveToleranceTon"), ImageUpload: null }));
  const resources = read("tb_bc_resources");
  const resourceById = index(resources);
  const resourceLabel = resource => resource?.name?.trim() || resource?.name2?.trim() || resource?.no || "";
  const byLaneNo = (a, b) => a.no.localeCompare(b.no) || a.BcResourceId.localeCompare(b.BcResourceId);
  const resourcesFor = group(resources.filter(row => boolean(row.isActiveFromBc)), "YardCandidateId");
  const candidates = read("tb_yard_candidate").map(row => ({
    ...numeric(row, "availableLaneCount membershipVersion"),
    lanes: resourcesFor(row.id).map(({ id, no }) => ({ BcResourceId: id, no, name: resourceLabel(resourceById.get(id)) })).sort(byLaneNo),
  }));
  const candidateById = index(candidates);
  const yardLaneFor = group(read("tb_yard_lane_configuration"), "YardConfigurationId");
  const yards = read("tb_yard_configuration").map(row => {
    const candidate = candidateById.get(row.YardCandidateId);
    const configured = index(yardLaneFor(row.id), "BcResourceId");
    const present = new Set(candidate.lanes.map(lane => lane.BcResourceId));
    const missing = [...configured.values()].filter(lane => !present.has(lane.BcResourceId)).sort((a, b) => a.BcResourceId.localeCompare(b.BcResourceId));
    return {
      ...numeric(row, "version"), code: candidate.code, membershipVersion: candidate.membershipVersion,
      lanes: [
        ...candidate.lanes.map(({ BcResourceId, no }) => {
          const resource = resourceById.get(BcResourceId), lane = configured.get(BcResourceId);
          const capacity = lane?.capacityMeters == null ? null : Number(lane.capacityMeters);
          // A saved capacity only applies to the Resource availability cycle it was saved in (backend buildDetail).
          const current = lane && capacity !== null && capacity >= 0.001 && capacity <= 9999.999
            && Number(lane.resourceAvailabilityVersion) === Number(resource.availabilityVersion);
          return {
            BcResourceId, no, name: resourceLabel(resource),
            capacityMeters: current ? capacity : null,
            laneStatus: current ? "CONFIGURED" : lane ? "NEEDS_CONFIGURATION" : "NEW",
          };
        }),
        ...missing.map(lane => ({
          BcResourceId: lane.BcResourceId, no: resourceById.get(lane.BcResourceId)?.no ?? lane.BcResourceId,
          name: lane.resourceNameSnapshot, capacityMeters: null, laneStatus: "MISSING_FROM_BC",
        })),
      ],
    };
  });
  return { products, bcItems, customers, bcCustomers, projects, bcProjects, roles, accounts, trucks, yards, candidates };
}

export function stagingActivity(projects, orders) {
  const projectByStagingId = index(projects, "stagingId");
  const orderById = index(orders);
  const notifications = read("tb_notification").map(row => ({
    ...numeric(row, "id"), ProjectId: projectByStagingId.get(row.ProjectId)?.id ?? null, createdAt: iso(row.createdAt),
    isRead: boolean(row.isRead), title: title(row.type),
    message: orderById.get(Number(row.RefId))?.orderCode ?? row.ref,
  }));
  const logsForRun = group(read("tb_bc_sync_logs"), "BcIntegrationRunId");
  const outboxById = index(read("tb_bc_integration_outbox"));
  const entriesForOutbox = group(read("tb_bc_so_staging_entry_logs"), "BcIntegrationOutboxId");
  const bcDetails = {};
  const bcIntegrationLogs = read("tb_bc_integration_runs").map(row => {
    const outbox = outboxById.get(row.referenceId);
    bcDetails[row.id] = {
      outbox: outbox ?? null, syncLogs: logsForRun(row.id),
      soStagingEntries: outbox ? entriesForOutbox(outbox.id) : [],
    };
    return {
      ...numeric(row, "totalCount successCount failedCount skippedCount retryCount"),
      ...bcRunLabels(row), statusLabel: title(row.status), retryable: boolean(row.retryable),
      startedAt: iso(row.startedAt), finishedAt: iso(row.finishedAt), createdAt: iso(row.createdAt), updatedAt: iso(row.updatedAt),
      actions: { canRetry: boolean(row.retryable) },
    };
  });
  return { notifications, bcIntegrationLogs, bcDetails };
}
