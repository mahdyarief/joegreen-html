import { PERMISSION } from "../AppConstants";
import { createPermission, PermissionRegistryItem } from "./types";

export const INVENTORY_CODE = {
    PRODUCTION_PLAN_REPORT: {
        READ: "inventory.production_plan_report.read",
        VALIDATE: "inventory.production_plan_report.validate",
    },
    SALES_ORDER_PLANNING_MONITOR: {
        READ: "inventory.sales_order_planning_monitor.read",
    },
    PRODUCTION_PLANNING: {
        READ: "inventory.production_planning.read",
        CREATE: "inventory.production_planning.create",
        UPDATE: "inventory.production_planning.update",
        DELETE: "inventory.production_planning.delete",
    },
    QR_BATCH: {
        READ: "inventory.qr_batch.read",
        CREATE: "inventory.qr_batch.create",
        PRINT: "inventory.qr_batch.print",
        DOWNLOAD: "inventory.qr_batch.download",
    },
    REPACKING: {
        READ: "inventory.repacking.read",
        CREATE: "inventory.repacking.create",
    },
    QR_BUNDLE: {
        READ: "inventory.qr_bundle.read",
    },
    ITEM: {
        READ: "inventory.item.read",
    },
    SCAN_REPORT: {
        READ_ALL: "inventory.scan_report.read_all",
        READ_OWN: "inventory.scan_report.read_own",
    },
    STOCK_REPORT: {
        READ: "inventory.stock_report.read",
    },
    STOCK_MOVEMENT: {
        READ: "inventory.stock_movement.read",
        STOCK_IN: "inventory.stock_movement.stock_in",
        STOCK_OUT: "inventory.stock_movement.stock_out",
        STOCK_OUT_MANUAL: "inventory.stock_movement.stock_out_manual",
        UNDO: "inventory.stock_movement.undo",
    },
} as const;

export const INVENTORY_GROUPS = {
    PRODUCTION_PLAN_REPORT: [
        createPermission({
            code: INVENTORY_CODE.PRODUCTION_PLAN_REPORT.READ,
            name: "Read Production Plan Report",
            description:
                "View production plan report lists, summaries, and Lane details.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Plan Report"],
        }),
        createPermission({
            code: INVENTORY_CODE.PRODUCTION_PLAN_REPORT.VALIDATE,
            name: "Validate Production Plan Report Lane",
            description:
                "Validate a partially stocked-in planning Lane and release its unfulfilled Sales Order allocation.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Plan Report"],
            implies: [INVENTORY_CODE.PRODUCTION_PLAN_REPORT.READ],
        }),
    ],
    // Catalog foundation only; real Monitor APIs and prototype guard changes are out of scope.
    SALES_ORDER_PLANNING_MONITOR: [
        createPermission({
            code: INVENTORY_CODE.SALES_ORDER_PLANNING_MONITOR.READ,
            name: "Read Sales Order Planning Monitor",
            description:
                "View Sales Order planning allocation summaries and drilldown within the permitted scope.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Sales Order Planning Monitor"],
        }),
    ],
    // Foundation catalog only: these permissions do not enable planning writers or replace QR Batch access.
    PRODUCTION_PLANNING: [
        createPermission({
            code: INVENTORY_CODE.PRODUCTION_PLANNING.READ,
            name: "Read Production Planning",
            description:
                "View production planning lists, details, and supporting data within the permitted scope.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Planning Management"],
        }),
        createPermission({
            code: INVENTORY_CODE.PRODUCTION_PLANNING.CREATE,
            name: "Create Production Planning",
            description:
                "Create a complete production planning draft or process a new planning record.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Planning Management"],
            implies: [INVENTORY_CODE.PRODUCTION_PLANNING.READ],
        }),
        createPermission({
            code: INVENTORY_CODE.PRODUCTION_PLANNING.UPDATE,
            name: "Update Production Planning",
            description:
                "Edit and save a production planning draft or process an existing draft.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Planning Management"],
            implies: [INVENTORY_CODE.PRODUCTION_PLANNING.READ],
        }),
        createPermission({
            code: INVENTORY_CODE.PRODUCTION_PLANNING.DELETE,
            name: "Delete Production Planning",
            description: "Delete a production planning draft.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Planning Management"],
            implies: [INVENTORY_CODE.PRODUCTION_PLANNING.READ],
        }),
    ],
    QR_GENERATOR: [
        createPermission({
            code: INVENTORY_CODE.QR_BATCH.READ,
            name: "Read Production Plans",
            description:
                "View production plan batches, including batch details, export status, and stock-in/out progress.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Planning"],
        }),
        createPermission({
            code: INVENTORY_CODE.QR_BATCH.CREATE,
            name: "Create Production Plan",
            description:
                "Create a production plan batch and generate its bundle QR codes.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Planning"],
            implies: [INVENTORY_CODE.QR_BATCH.READ],
        }),
        createPermission({
            code: INVENTORY_CODE.QR_BATCH.PRINT,
            name: "Print QR Batch",
            description: "Print QR batch PDF labels for operational use.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Planning"],
            implies: [INVENTORY_CODE.QR_BATCH.READ],
        }),
        createPermission({
            code: INVENTORY_CODE.QR_BATCH.DOWNLOAD,
            name: "Download QR Batch",
            description: "Download QR batch PDF files for sharing or reprint.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Planning"],
            implies: [INVENTORY_CODE.QR_BATCH.READ],
        }),
        createPermission({
            code: INVENTORY_CODE.QR_BUNDLE.READ,
            name: "Read QR Bundles",
            description:
                "View bundle QR code cards, including bundle code, quantity (pcs), and stock status.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Production Planning"],
            implies: [INVENTORY_CODE.QR_BATCH.READ],
        }),
    ],
    REPACKING: [
        createPermission({
            code: INVENTORY_CODE.REPACKING.READ,
            name: "Read Repacking",
            description:
                "View repacking records, including source bundles, result batches, and action history.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Repacking"],
        }),
        createPermission({
            code: INVENTORY_CODE.REPACKING.CREATE,
            name: "Create Repacking",
            description:
                "Create a repacking action by crushing source bundles and optionally generating new result batches.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Repacking"],
            implies: [INVENTORY_CODE.REPACKING.READ],
        }),
    ],
    SCAN_REPORT: [
        createPermission({
            code: INVENTORY_CODE.SCAN_REPORT.READ_ALL,
            name: "Read All Scan History",
            description:
                "View stock-in and stock-out scan history for all users and filter activities by user.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Scan History"],
            implies: [INVENTORY_CODE.SCAN_REPORT.READ_OWN],
        }),
        createPermission({
            code: INVENTORY_CODE.SCAN_REPORT.READ_OWN,
            name: "Read Own Scan History",
            description:
                "View only the authenticated user's stock-in and stock-out scan history.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Scan History"],
            implies: [INVENTORY_CODE.ITEM.READ],
        }),
    ],
    STOCK_REPORT: [
        createPermission({
            code: INVENTORY_CODE.STOCK_REPORT.READ,
            name: "Read Stock Report",
            description:
                "View batch stock-in progress and summary metrics for a selected reporting period.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Stock Report"],
            implies: [INVENTORY_CODE.ITEM.READ],
        }),
    ],
    STOCK_MANAGEMENT: [
        createPermission({
            code: INVENTORY_CODE.ITEM.READ,
            name: "Read Items",
            description:
                "View stock item records, including item code, product details, and current stock quantity.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Stock Management"],
        }),
        createPermission({
            code: INVENTORY_CODE.STOCK_MOVEMENT.READ,
            name: "Read Stock Movements",
            description:
                "View stock movement records, including stock in and stock out history.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Stock Management"],
            implies: [INVENTORY_CODE.ITEM.READ],
        }),
        createPermission({
            code: INVENTORY_CODE.STOCK_MOVEMENT.UNDO,
            name: "Undo Stock Movement",
            description:
                "Undo an eligible batch stock movement by recording a whole-movement compensation.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Stock Management"],
            implies: [INVENTORY_CODE.STOCK_MOVEMENT.READ],
        }),
        createPermission({
            code: INVENTORY_CODE.STOCK_MOVEMENT.STOCK_IN,
            name: "Stock In",
            description:
                "Record stock-in by scanning bundle QR codes and updating item stock.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Stock Management"],
            implies: [INVENTORY_CODE.ITEM.READ],
        }),
        createPermission({
            code: INVENTORY_CODE.STOCK_MOVEMENT.STOCK_OUT,
            name: "Stock Out",
            description:
                "Record stock-out by scanning bundle QR codes and reducing item stock.",
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ["Inventory", "Stock Management"],
            implies: [INVENTORY_CODE.ITEM.READ],
        }),
    ],
} as const;

export const INVENTORY_PERMISSIONS: PermissionRegistryItem[] =
    Object.values(INVENTORY_GROUPS).flat();
