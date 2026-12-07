"""Export a linked, browser-sized data sample from a MySQL staging dump."""
import gzip
from pathlib import Path
import re
from collections import defaultdict
import json
import sys

table_def = re.compile(r"^CREATE TABLE `(\w+)`")
column_def = re.compile(r"^  `([\w]+)` ")
table_insert = re.compile(r"^INSERT INTO `(\w+)` VALUES ")
row_pattern = re.compile(r"\((('(?:[^'\\]|\\.)*'|[^,()]+)(,('(?:[^'\\]|\\.)*'|[^,()]+))*)\)")
token_pattern = re.compile(r"'(?:[^'\\]|\\.)*'|[^,()]+")
escapes = {"0": "\x00", "b": "\b", "n": "\n", "r": "\r", "t": "\t", "Z": "\x1a"}
def decode(v):
    if v.startswith("'"):
        return re.sub(r"\\(.)", lambda m: escapes.get(m[1], m[1]), v[1:-1])
    return None if v == "NULL" else v

def load(dump, wanted):
    schemas = defaultdict(list)
    data = defaultdict(list)
    current = None
    with gzip.open(dump, "rt", encoding="utf-8") as raw:
        for line in raw:
            if m := table_def.match(line):
                current = m[1] if m[1] in wanted else None
            if current and (m := column_def.match(line)):
                schemas[current].append(m[1])
            if line.startswith(")"):
                current = None
            if not (m := table_insert.match(line)) or m[1] not in wanted:
                continue
            table = m[1]
            columns = schemas[table]
            keep = wanted[table]
            indexes = {i: k for i, k in enumerate(columns) if k in keep}
            for row in row_pattern.finditer(line, m.end()):
                result = {}
                values = list(token_pattern.finditer(row[1]))
                if len(values) != len(columns):
                    raise ValueError(f"{table}: got {len(values)} fields, expected {len(columns)}")
                for i, key in indexes.items():
                    result[key] = decode(values[i][0])
                data[table].append(result)
    for table, fields in wanted.items():
        if table not in schemas or set(fields) - set(schemas[table]):
            raise ValueError(f"{table}: schema does not match the fixture projection")
    return {table: data[table] for table in wanted}


# Use explicit fields so credentials, raw BC payloads, and contact channels are never exported.
DERIVED_FIELDS = {"bcItemLinks": "no id ProductMasterId itemCode",
                  "bsoDeliveredLines": "id documentNo lineNo itemNo ProductMasterId length quantity outstandingQuantity uom"}
FIELDS = {
    "tb_account": "id fullName status RoleId CustomerId createdAt updatedAt deletedAt",
    "tb_role": "id name roleType createdAt updatedAt deletedAt",
    "tb_permission": "id code",
    "tb_role_permission": "RoleId PermissionId",
    "tb_customer": "id registrationNumber businessRegistrationNumber company name postalCode fullAddress status createdAt updatedAt deletedAt externalKey",
    "tb_bc_customers": "id no name postCode",
    "tb_product_master": "id category code name panelType thicknessMm diameterMm hollowCount widthMm wiredCode dryWeightPerM2 lengthStepMm minLengthMm maxLengthMm displaySpecification unitOfMeasure unitWeightKg status everPublished createdAt updatedAt description wireType isImported deletedAt externalKey",
    "tb_bc_items": "no description description2 baseUOM thickness hollow diameter width length wiredNonWired kgPerM2 panel remarks",
    "tb_bc_item_uoms": "itemNo code qtyPerUOM thickness width length",
    "tb_project": "id code name CustomerId status siteAddress shipToContact createdAt updatedAt postalCode deletedAt BcBlanketSalesOrderId externalKey bcBlanketOrderNo bsoStatus",
    "tb_project_account": "ProjectId AccountId",
    "tb_project_allowed_product": "ProjectId ProductMasterId selfCollectionEnabled",
    "tb_project_bso_line_product": "ProjectId ProductMasterId BcBlanketSalesOrderLineId bcBlanketOrderNo bcBlanketOrderLineNo bcBlanketOrderLineItemNo lengthMm isActiveFromBc",
    "tb_bc_blanket_sales_orders": "id no sellToCustomerNo status projectName projectCode shipToAddress shipToContact shipToPostCode bsoStatus isActiveFromBc",
    "tb_bc_blanket_sales_order_lines": "id documentNo lineNo itemNo ProductMasterId length quantity outstandingQuantity uom isActiveFromBc",
    "tb_truck": "id size maxLoadTon status createdAt updatedAt deletedAt belowToleranceTon aboveToleranceTon",
    "tb_yard_candidate": "id code suggestedName availableLaneCount membershipVersion",
    "tb_yard_configuration": "id YardCandidateId name status version createdAt updatedAt",
    "tb_yard_lane_configuration": "YardConfigurationId BcResourceId capacityMeters resourceAvailabilityVersion resourceNameSnapshot",
    "tb_bc_resources": "id no name name2 isActiveFromBc YardCandidateId availabilityVersion",
    "tb_order": "id orderCode ProjectId TruckId CreatedByAccountId status truckMaxLoadTon lorryCrane totalWeightKg deliveryStartDate deliveryEndDate shippingName shippingCompany shippingAddress postalCode customerPoNumber actualDeliveryDate createdAt updatedAt isCustomerEditAllowed truckSize isFulfilled truckCount fulfillmentMethod truckBelowToleranceTon truckAboveToleranceTon bcBlanketOrderNo customerPoBase customerPoSuffix orderCreationMode deliveryPeriod firstConfirmedAt",
    "tb_order_item": "id OrderId ProductMasterId itemHash snapProductCode snapProductName snapDescription snapDisplaySpecification category snapWidthMm snapDryWeightPerM2 lengthMm snapUnitOfMeasure snapUnitWeightKg quantity totalWeightKg ItemId itemCode createdAt updatedAt qtyOut fulfillmentStatus displayOrder BcBlanketSalesOrderLineId bcBlanketOrderNo bcBlanketOrderLineNo bcBlanketOrderLineItemNo qtyProductionPlanned",
    "tb_order_status_log": "id OrderId fromStatus toStatus ActionByAccountId actorRole createdAt eventType OrderReplacementClaimId",
    "tb_production_planning": "id code status productionDueDate YardConfigurationId yardCodeSnapshot sourceCategory salesOrderCount laneCount totalPcs totalBundles totalLengthMm concreteVolumeM3 volumeState version CreatedByAccountId ProcessedByAccountId processedAt createdAt updatedAt stockInBundles stockInPcs completedLaneCount notCompletedLaneCount reportStatus stockOutBundles shift",
    "tb_production_planning_lane": "id ProductionPlanningId BcResourceId laneCodeSnapshot capacityMm plannedBundles plannedPcs stockInBundles stockInPcs reportStatus stockInValidatedAt StockInValidatedByAccountId stockInValidationNote validatedGapBundles validatedGapPcs exportStatus qrPrintedAt",
    "tb_production_planning_po": "id ProductionPlanningId ProductionPlanningLaneId poType bcProdOrderNo bcProductionOrderCreateStatus createdAt updatedAt",
    "tb_production_planning_po_line": "id ProductionPlanningPoId ProductionPlanningSourceId ProductionPlanningLaneId allocatedQty plannedBundles stockInBundles stockInPcs",
    "tb_production_planning_source": "id ProductionPlanningId sourceType OrderId OrderItemId ProductMasterId productCodeSnapshot itemCodeSnapshot productNameSnapshot lengthMm plannedQty thicknessMm diameterMm minPcsPerBundle maxPcsPerBundle widthMm dryWeightPerM2 densityUsedKgPerM3 isDensityEstimated concreteVolumeM3 ItemId",
    "tb_production_planning_bundle": "id ProductionPlanningPoLineId bundleCode piecesCount createdAt updatedAt status stockInGapAt",
    "tb_item": "id ProductMasterId itemCode lengthMm stockPcs createdAt updatedAt externalKey",
    "tb_inventory_movement": "id movementCode ItemId CreatedByAccountId movementType qty qtyBefore qtyAfter refType refId refCode UndoOfInventoryMovementId undoReasonCode createdAt updatedAt",
    "tb_inventory_movement_bundle": "InventoryMovementId ProductionPlanningBundleId piecesCount laneCodeSnapshot",
    "tb_system_setting": "id key value valueType status description createdAt updatedAt",
    "tb_notification": "id UserId ProjectId type ref RefId isRead createdAt updatedAt",
    "tb_bc_integration_runs": "id direction domain action triggerType status sourceType sourceId referenceType referenceId startedAt finishedAt totalCount successCount failedCount skippedCount retryable retryCount lastErrorCode createdAt updatedAt",
    "tb_bc_sync_logs": "id entityType externalNo status reasonCode localEntityId BcIntegrationRunId createdAt",
    "tb_bc_integration_outbox": "id flowType sourceType sourceId status bcDocumentNo bcEntryNo lastErrorCode",
    "tb_bc_so_staging_entry_logs": "id BcIntegrationOutboxId OrderId OrderItemId externalDocumentNo blanketOrderNo blanketOrderLineNo status bcStagingId lastErrorCode",
}


def filter_rows(data, table, field, values):
    data[table] = [row for row in data[table] if row[field] in values]


def sample(data):
    # BC sometimes stores a phone number or email beside the ship-to name.
    contact_channel = re.compile(r"(?<!\w)\+?\d[\d .()\-]{6,}\d(?!\w)|[^\s@]+@[^\s@]+")
    for table, field in (("tb_order", "shippingName"), ("tb_project", "shipToContact"),
                         ("tb_bc_blanket_sales_orders", "shipToContact")):
        for row in data[table]:
            if row[field]:
                row[field] = contact_channel.sub("", row[field]).strip(" ,/;-") or None

    # Join project ownership using the database foreign key. Keep existing preview IDs for saved edits and links.
    customers = [row for row in data["tb_customer"] if not row["deletedAt"]]
    customer_ids = {row["id"] for row in customers}
    projects = sorted(data["tb_project"], key=lambda row: row["code"])
    order_projects = {row["ProjectId"] for row in data["tb_order"]}
    order_projects.update(row["ProjectId"] for row in data["tb_notification"])
    previous_projects = [row for row in projects if not row["deletedAt"]
                         and (row["id"] in order_projects or row in projects[:30])]
    previous_ids = {row["id"]: i for i, row in enumerate(previous_projects, 1)}
    projects = [row for row in projects if not row["deletedAt"] and row["CustomerId"] in customer_ids]
    owners = {row["CustomerId"] for row in projects}
    data["tb_customer"] = [dict(row, previewId=i) for i, row in enumerate(customers, 1) if row["id"] in owners]
    # Earlier local project imports used IDs directly after the previous sample. Reserve those IDs for saved imports.
    data["tb_project"] = [dict(row, previewId=previous_ids.get(row["id"], len(projects) + i))
                          for i, row in enumerate(projects, 1)]
    project_ids = {row["id"] for row in projects}
    for table in ("tb_project_account", "tb_project_allowed_product", "tb_project_bso_line_product"):
        filter_rows(data, table, "ProjectId", project_ids)

    customer_nos = {row["registrationNumber"] for row in data["tb_customer"]}
    filter_rows(data, "tb_bc_customers", "no", customer_nos)
    orders = sorted(data["tb_bc_blanket_sales_orders"], key=lambda row: row["no"])
    linked = {row["BcBlanketSalesOrderId"] for row in projects}
    unlinked = [row for row in orders if row["id"] not in linked and row["sellToCustomerNo"] in customer_nos]
    importable = [row for row in unlinked if row["bsoStatus"] == "In Progress"][:15]
    historical = [row for row in unlinked if row["bsoStatus"] != "In Progress"]
    candidates = importable + historical[:30 - len(importable)]
    data["tb_bc_blanket_sales_orders"] = [row for row in orders if row["id"] in linked or row in candidates]
    # Imported projects already have their own BSO line snapshot. Keep full BC response lines for import candidates
    # and preserve coverage of BC items from the original preview.
    sample_bso_ids = {row["BcBlanketSalesOrderId"] for row in previous_projects}
    sample_bso_ids.update(row["id"] for row in candidates)
    sample_bso_numbers = {row["no"] for row in orders if row["id"] in sample_bso_ids}
    # Order volume: the BSO lines each linked project has already received from BC (quantity minus outstanding).
    # BC holds placeholders (999999999000) and credit lines (negative); only plain partial or full deliveries count.
    project_bsos = {row["bcBlanketOrderNo"] for row in projects if row["bsoStatus"] == "IN_PROGRESS"}
    delivered = defaultdict(list)
    for row in data["tb_bc_blanket_sales_order_lines"]:
        quantity, outstanding = float(row["quantity"] or 0), float(row["outstandingQuantity"] or 0)
        if (row["documentNo"] in project_bsos and row["ProductMasterId"] and row["isActiveFromBc"] == "1"
                and 0 < quantity < 1e9 and 0 <= outstanding < quantity):
            delivered[row["documentNo"]].append(row)
    data["bsoDeliveredLines"] = []
    for no in sorted(delivered):
        rows = sorted(delivered[no], key=lambda row: (row["uom"] != "M2", float(row["outstandingQuantity"]) - float(row["quantity"]), int(row["lineNo"])))
        panels = [row for row in rows if row["uom"] == "M2"][:6]
        data["bsoDeliveredLines"] += panels + [row for row in rows if row["uom"] != "M2"][:2]
    filter_rows(data, "tb_bc_blanket_sales_order_lines", "documentNo", sample_bso_numbers)

    item_ids = {row["ItemId"] for table in ("tb_order_item", "tb_production_planning_source", "tb_inventory_movement") for row in data[table]}
    items = sorted(data["tb_item"], key=lambda row: row["itemCode"])
    first_item = {}
    for row in items:
        first_item.setdefault(row["ProductMasterId"], row["id"])
    sample_ids = set(list(first_item.values())[:24])
    sample_ids.update(row["id"] for row in items if int(row["stockPcs"] or 0))
    filter_rows(data, "tb_item", "id", item_ids | sample_ids)

    # Keep a real BC item for each linked master and the items referenced by sampled BSO lines.
    bc_by_no = {row["no"]: row for row in data["tb_bc_items"]}
    linked_items = {}
    representatives = {}
    for item in items:
        external = item["externalKey"] or ""
        if not external.startswith("BC:ITEM:"):
            continue
        no = external.removeprefix("BC:ITEM:")
        if no in bc_by_no:
            linked_items[no] = item
            representatives.setdefault(item["ProductMasterId"], no)
    line_items = {row["itemNo"] for row in data["tb_bc_blanket_sales_order_lines"]}
    # These acceptance examples were identified in the staging item/sync tables during the BC audit.
    audit_examples = {
        "PC10064076000500V30", "PC10064076000550V30", "PW10064076003000W30",
        "PW10064076003300W30", "PW10064076005200W30", "PC08040082002160N00",
        "PG10064076003000N00", "PC10040046000100N0B", "PC15000006000100W30",
    }
    # Accessories link directly to Product Master (SearchBcItemsUseCase.resolveLocalStatus).
    accessory_nos = {row["externalKey"].removeprefix("BC:PRODUCT:")
                     for row in data["tb_product_master"] if row["category"] == "ACCESSORY"
                     and row["externalKey"] and row["externalKey"].startswith("BC:PRODUCT:")}
    keep = line_items | set(representatives.values()) | audit_examples | accessory_nos
    filter_rows(data, "tb_bc_items", "no", keep)
    filter_rows(data, "tb_bc_item_uoms", "itemNo", keep)
    data["bcItemLinks"] = [dict(no=no, **{key: item[key] for key in ("id", "ProductMasterId", "itemCode")})
                           for no, item in sorted(linked_items.items()) if no in keep]

    # Keep bounded detail per integration run, while the run counters retain the actual totals. Sample per status and
    # reason so skipped rows (UNKNOWN_WIRE_TAIL, UNKNOWN_PANEL_PREFIX, ...) survive next to the synced ones.
    limits = defaultdict(int)
    logs = []
    for row in data["tb_bc_sync_logs"]:
        run = row["BcIntegrationRunId"]
        key = (run, row["status"], row["reasonCode"])
        if run and limits[key] < 5:
            limits[key] += 1
            logs.append(row)
    data["tb_bc_sync_logs"] = logs
    return data


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 scripts/extract-staging-fixtures.py <staging.sql.gz>")
    dump = Path(sys.argv[1])
    data = sample(load(dump, {key: value.split() for key, value in FIELDS.items()}))
    output = Path(__file__).resolve().parents[1] / "js/mock/staging-snapshot.js"
    with output.open("w", encoding="utf-8") as handle:
        handle.write(f"// Generated from {dump.name} by scripts/extract-staging-fixtures.py. Each tb_* key names its source table. bcItemLinks uses tb_item.externalKey. bsoDeliveredLines are tb_bc_blanket_sales_order_lines with delivered quantity, per linked project. previewId preserves local references.\n")
        handle.write("export const staging = {\n")
        for table, rows in data.items():
            # Project table rows into tuples to avoid shipping repeated field names.
            fields = (FIELDS.get(table) or DERIVED_FIELDS[table]).split()
            if table in {"tb_customer", "tb_project"}:
                fields.append("previewId")
            handle.write(f"  {table}: [{json.dumps(fields, separators=(',', ':'))}, [\n")
            for row in rows:
                handle.write(f"    {json.dumps([row[key] for key in fields], ensure_ascii=True, separators=(',', ':'))},\n")
            handle.write("  ]],\n")
        handle.write("};\n")


if __name__ == "__main__":
    main()
