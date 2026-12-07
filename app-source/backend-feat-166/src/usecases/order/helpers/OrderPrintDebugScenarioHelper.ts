import { BuildOrderPrintPdfInput } from './OrderPrintPdfHelper'
import { OrderPrintPdfQueryDto } from '../../../schemas/OrderSchema'

type DebugScenario = NonNullable<OrderPrintPdfQueryDto['debugScenario']>

type DebugScenarioResult = {
    orderCode: string
    pdfInput: BuildOrderPrintPdfInput
}

const DEBUG_ORDER_CODE = 'ABCDEFGHIJKLMNO/2026/05/000001'

/**
 * Shared baseline payload so each debug scenario only overrides the fields it
 * needs to stress-test for print layout validation.
 */
function buildBaseInput(): BuildOrderPrintPdfInput {
    return {
        orderCode: DEBUG_ORDER_CODE,
        companyDetailLeft: [
            { label: 'COMPANY NAME', value: 'DEBUG CONSTRUCTION PTE LTD' },
            { label: 'REGISTRATION NUMBER', value: 'UEN-DEBUG-001' },
        ],
        companyDetailRight: [
            { label: 'COMPANY ADDRESS', value: '123 DEBUG STREET, LEVEL 8, BAY 4' },
            { label: 'COMPANY PHONE', value: '6123 4567' },
        ],
        shippingDetailLeft: [
            { label: 'PROJECT NAME', value: 'DEBUG PROJECT ALPHA' },
            { label: 'SHIPPING ADDRESS', value: '123 DEBUG STREET, LEVEL 8, BAY 4' },
        ],
        shippingDetailRight: [
            { label: 'POSTAL CODE', value: '408999' },
            { label: 'CONTACT PERSON & PHONE', value: 'DEBUG RECEIVER 6123 4567 EXT 999' },
        ],
        orderDetailLeft: [
            { label: 'ORDER DATE', value: '24-04-2026' },
            { label: 'CUSTOMER PO', value: 'PO-DEBUG-001' },
            { label: 'ORDER ID', value: DEBUG_ORDER_CODE },
        ],
        orderDetailRight: [
            { label: 'TRUCK CAPACITY', value: 'STANDARD (30 TON)' },
            { label: 'NUMBER OF TRUCK', value: '3' },
            { label: 'DELIVERY PERIOD', value: '24-04-2026 - 29-04-2026' },
            { label: 'ORDER STATUS', value: 'ORDER CONFIRMED' },
        ],
        panelItems: [
            {
                no: '1',
                itemName: '200mm 64 dia Hollow Panel',
                itemCode: 'DBG20064146004000W60',
                description: '200 x 64 x 14 x 600 mm (W60)',
                quantity: '51',
                weightKg: '33,941.52',
            },
        ],
        accessoryItems: [
            {
                no: '1',
                itemName: 'Accessories - Joe Gap Pump',
                itemCode: '20000014',
                description: 'Joe Gap Pump accessory',
                quantity: '2',
                weightKg: '0.00',
            },
            {
                no: '2',
                itemName: 'Accessories - L Bracket (Hot Dipped)',
                itemCode: '20000013',
                description: 'Hot dipped L bracket accessory',
                quantity: '10',
                weightKg: '36.50',
            },
        ],
        totalWeight: '33,978.02 KG',
        footerRows: [
            { label: 'CREATED BY', value: 'JOHN DEBUG' },
            { label: 'APPROVED BY', value: 'JANE DEBUG' },
        ],
    }
}

/**
 * Generate many panel rows to validate pagination, zebra striping, and compact
 * row density without relying on database fixtures.
 */
function buildPanelRows(count: number) {
    return Array.from({ length: count }, (_, index) => ({
        no: String(index + 1),
        itemName: `${100 + (index % 5) * 25}mm Debug Panel Variant ${index + 1}`,
        itemCode: `DBG${String(index + 1).padStart(6, '0')}W${30 + (index % 4) * 15}`,
        description: `${100 + (index % 5) * 25} x 64 x ${2 + (index % 9)} x ${100 + (index % 6) * 100} mm (W${30 + (index % 4) * 15})`,
        quantity: String(2 + (index % 40)),
        weightKg: `${(40 + index * 3.75).toFixed(2)}`,
    }))
}

/**
 * Generate many accessory rows to validate the continuation page and footer
 * placement after long accessory sections.
 */
function buildAccessoryRows(count: number) {
    return Array.from({ length: count }, (_, index) => ({
        no: String(index + 1),
        itemName: `Debug Accessory Component ${index + 1} - Extended Variant For Layout Validation`,
        itemCode: `2000${String(index + 1).padStart(4, '0')}`,
        description: `Debug accessory display specification variant ${index + 1}`,
        quantity: String(1 + (index % 12)),
        weightKg: `${(1.5 + index * 0.35).toFixed(2)}`,
    }))
}

function applyStressRows<T extends { itemName: string; description: string; weightKg: string }>(
    rows: T[]
) {
    return rows.map((row, index) => {
        if (index === 2 || index === 17 || index === 46) {
            return {
                ...row,
                itemName: `${row.itemName} EXTENDED LONG NAME FOR MULTI LINE VALIDATION ROW ${index + 1} WITH ADDITIONAL DEBUG CONTENT`,
                description: `${row.description} EXTENDED DESCRIPTION CONTENT ROW ${index + 1} FOR FOUR LINE VALIDATION`,
            }
        }

        if (index === 8 || index === 31 || index === 72) {
            return {
                ...row,
                weightKg: `123,456,789,012.${String(index + 11).padStart(2, '0')}`,
            }
        }

        return row
    })
}

/**
 * Add representative 5, 8, and 10 digit quantities for width validation.
 */
function applyQuantityStressRows<T extends { quantity: string }>(rows: T[]) {
    const quantityByIndex: Record<number, string> = {
        2: '99999',
        17: '99999999',
        46: '4294967295',
    }

    return rows.map((row, index) => ({
        ...row,
        quantity: quantityByIndex[index] || row.quantity,
    }))
}

/**
 * Resolve a named debug scenario into a fully-renderable PDF payload.
 */
export function buildOrderPrintDebugScenario(
    scenario: DebugScenario
): DebugScenarioResult {
    const base = buildBaseInput()

    switch (scenario) {
        case 'long-content':
            return {
                orderCode: DEBUG_ORDER_CODE,
                pdfInput: {
                    ...base,
                    orderCode: DEBUG_ORDER_CODE,
                    companyDetailLeft: [
                        {
                            label: 'COMPANY NAME',
                            value: 'DEBUG CONSTRUCTION AND ENGINEERING INTEGRATED MANUFACTURING PTE LTD',
                        },
                        { label: 'REGISTRATION NUMBER', value: 'UEN-DEBUG-LONG-2026-0001-REV-B' },
                    ],
                    companyDetailRight: [
                        {
                            label: 'COMPANY ADDRESS',
                            value: '123 DEBUG STREET, TOWER NORTH, LEVEL 8, BAY 4, INDUSTRIAL DISTRICT EXTENSION',
                        },
                        { label: 'COMPANY PHONE', value: '6123 4567 EXT 999 / MOBILE 9000 1111' },
                    ],
                    shippingDetailLeft: [
                        {
                            label: 'PROJECT NAME',
                            value: 'MULTI PHASE ECO INDUSTRIAL CAMPUS EXPANSION ZONE NORTH',
                        },
                        {
                            label: 'SHIPPING ADDRESS',
                            value: '123 DEBUG STREET, TOWER NORTH, LEVEL 8, BAY 4, INDUSTRIAL DISTRICT EXTENSION',
                        },
                    ],
                    shippingDetailRight: [
                        { label: 'POSTAL CODE', value: '408999' },
                        {
                            label: 'CONTACT PERSON & PHONE',
                            value: 'MAXIMILIAN RECEIVER DEBUG CONTACT 6123 4567 EXT 999 / MOBILE 9000 1111',
                        },
                    ],
                    orderDetailLeft: [
                        { label: 'ORDER DATE', value: '24-04-2026' },
                        { label: 'CUSTOMER PO', value: 'PO-DEBUG-LONG-2026-00001-REV-B' },
                        { label: 'ORDER ID', value: DEBUG_ORDER_CODE },
                    ],
                    panelItems: base.panelItems.map((item) => ({
                        ...item,
                        description: `${item.description} EXTENDED PANEL DESCRIPTION FOR MULTI LINE VALIDATION`,
                        quantity: '4294967295',
                    })),
                    accessoryItems: base.accessoryItems.map((item, index) => ({
                        ...item,
                        description: `${item.description} EXTENDED ACCESSORY DESCRIPTION FOR MULTI LINE VALIDATION`,
                        quantity: index === 0 ? '99999' : '99999999',
                    })),
                    footerRows: [
                        { label: 'CREATED BY', value: 'MAXIMILIAN DEBUG CREATOR' },
                        { label: 'APPROVED BY', value: 'ALEXANDRA DEBUG APPROVER' },
                    ],
                },
            }
        case 'many-panels':
            return {
                orderCode: DEBUG_ORDER_CODE,
                pdfInput: {
                    ...base,
                    orderCode: DEBUG_ORDER_CODE,
                    panelItems: applyStressRows(buildPanelRows(100)),
                    accessoryItems: buildAccessoryRows(4),
                    totalWeight: '123,456,789,012.99 KG',
                },
            }
        case 'many-accessories':
            return {
                orderCode: DEBUG_ORDER_CODE,
                pdfInput: {
                    ...base,
                    orderCode: DEBUG_ORDER_CODE,
                    panelItems: buildPanelRows(4),
                    accessoryItems: applyStressRows(buildAccessoryRows(100)),
                    totalWeight: '123,456,789,012.99 KG',
                },
            }
        case 'stress-all':
            return {
                orderCode: DEBUG_ORDER_CODE,
                pdfInput: {
                    ...base,
                    orderCode: DEBUG_ORDER_CODE,
                    companyDetailLeft: [
                        {
                            label: 'COMPANY NAME',
                            value: 'DEBUG CONSTRUCTION AND ENGINEERING INTEGRATED MANUFACTURING PTE LTD',
                        },
                        { label: 'REGISTRATION NUMBER', value: 'UEN-DEBUG-STRESS-2026-00001-REV-Z' },
                    ],
                    companyDetailRight: [
                        {
                            label: 'COMPANY ADDRESS',
                            value: '123 DEBUG STREET, TOWER NORTH, LEVEL 8, BAY 4, INDUSTRIAL DISTRICT EXTENSION SINGAPORE',
                        },
                        {
                            label: 'COMPANY PHONE',
                            value: '6123 4567 EXT 999 / MOBILE 9000 1111 / ALT 8111 2222',
                        },
                    ],
                    shippingDetailLeft: [
                        {
                            label: 'PROJECT NAME',
                            value: 'MULTI PHASE ECO INDUSTRIAL CAMPUS EXPANSION ZONE NORTH CLUSTER',
                        },
                        {
                            label: 'SHIPPING ADDRESS',
                            value: '123 DEBUG STREET, TOWER NORTH, LEVEL 8, BAY 4, INDUSTRIAL DISTRICT EXTENSION SINGAPORE',
                        },
                    ],
                    shippingDetailRight: [
                        { label: 'POSTAL CODE', value: '408999' },
                        {
                            label: 'CONTACT PERSON & PHONE',
                            value: 'MAXIMILIAN RECEIVER DEBUG CONTACT PRIMARY 6123 4567 EXT 999 / MOBILE 9000 1111 / ALT 8111 2222',
                        },
                    ],
                    orderDetailLeft: [
                        { label: 'ORDER DATE', value: '24-04-2026' },
                        { label: 'CUSTOMER PO', value: 'PO-DEBUG-STRESS-2026-00001-REV-Z' },
                        { label: 'ORDER ID', value: DEBUG_ORDER_CODE },
                    ],
                    orderDetailRight: [
                        { label: 'TRUCK CAPACITY', value: 'STANDARD (30 TON)' },
                        { label: 'NUMBER OF TRUCK', value: '12' },
                        { label: 'DELIVERY PERIOD', value: '24-04-2026 - 29-04-2026' },
                        { label: 'ORDER STATUS', value: 'ORDER CONFIRMED' },
                    ],
                    panelItems: applyQuantityStressRows(
                        applyStressRows(
                            buildPanelRows(100).map((item, index) => ({
                                ...item,
                                itemName: `${item.itemName} EXTENDED LONG NAME ${index + 1}`,
                                description: `${item.description} EXTENDED SPECIFICATION ${index + 1}`,
                            }))
                        )
                    ),
                    accessoryItems: applyQuantityStressRows(
                        applyStressRows(buildAccessoryRows(100))
                    ),
                    totalWeight: '123,456,789,012.99 KG',
                    footerRows: [
                        {
                            label: 'CREATED BY',
                            value: 'MAXIMILIAN JOHNSON DEBUG MAXIMILIAN JOHNSON DEBUG MAXIMILIAN JOHNSON DEBUG',
                        },
                        {
                            label: 'APPROVED BY',
                            value: 'ALEXANDRA MAXIMILIAN DEBUG APPROVER PRIMARY SIGNATORY',
                        },
                    ],
                },
            }
        case 'hardening-check':
            return {
                orderCode: DEBUG_ORDER_CODE,
                pdfInput: {
                    ...base,
                    orderCode: DEBUG_ORDER_CODE,
                    companyDetailLeft: [
                        {
                            label: 'COMPANY NAME',
                            value: 'DEBUG CONSTRUCTION AND ENGINEERING INTEGRATED MANUFACTURING PTE LTD',
                        },
                        { label: 'REGISTRATION NUMBER', value: 'UEN-DEBUG-HARDENING-2026-00001-REV-Z' },
                    ],
                    companyDetailRight: [
                        {
                            label: 'COMPANY ADDRESS',
                            value: '123 DEBUG STREET, TOWER NORTH, LEVEL 8, BAY 4, INDUSTRIAL DISTRICT EXTENSION SINGAPORE',
                        },
                        {
                            label: 'COMPANY PHONE',
                            value: '6123 4567 EXT 999 / MOBILE 9000 1111 / ALT 8111 2222',
                        },
                    ],
                    shippingDetailLeft: [
                        {
                            label: 'PROJECT NAME',
                            value: 'MULTI PHASE ECO INDUSTRIAL CAMPUS EXPANSION ZONE NORTH CLUSTER HARDENING VALIDATION',
                        },
                        {
                            label: 'SHIPPING ADDRESS',
                            value: '123 DEBUG STREET, TOWER NORTH, LEVEL 8, BAY 4, INDUSTRIAL DISTRICT EXTENSION SINGAPORE',
                        },
                    ],
                    shippingDetailRight: [
                        { label: 'POSTAL CODE', value: '408999' },
                        {
                            label: 'CONTACT PERSON & PHONE',
                            value: 'MAXIMILIAN RECEIVER DEBUG CONTACT PRIMARY OPERATIONS 6123 4567 EXT 999 / MOBILE 9000 1111 / ALT 8111 2222',
                        },
                    ],
                    orderDetailLeft: [
                        { label: 'ORDER DATE', value: '24-04-2026' },
                        { label: 'CUSTOMER PO', value: 'PO-DEBUG-HARDENING-2026-00001-REV-Z' },
                        { label: 'ORDER ID', value: DEBUG_ORDER_CODE },
                    ],
                    panelItems: applyStressRows(buildPanelRows(12)),
                    accessoryItems: applyStressRows(buildAccessoryRows(88)),
                    totalWeight: '123,456,789,012,345,678.99 KG',
                    footerRows: [
                        {
                            label: 'CREATED BY',
                            value: 'MAXIMILIAN JOHNSON DEBUG CREATOR PRIMARY CONTACT FOR HARDENING VALIDATION',
                        },
                        {
                            label: 'APPROVED BY',
                            value: 'ALEXANDRA MAXIMILIAN DEBUG APPROVER PRIMARY SIGNATORY FOR HARDENING VALIDATION',
                        },
                    ],
                },
            }
        case 'self-collection':
            return {
                orderCode: DEBUG_ORDER_CODE,
                pdfInput: {
                    ...base,
                    orderCode: DEBUG_ORDER_CODE,
                    shippingDetailLeft: [
                        { label: 'PROJECT NAME', value: 'DEBUG PROJECT ALPHA' },
                        { label: 'SHIPPING ADDRESS', value: '-' },
                    ],
                    shippingDetailRight: [
                        { label: 'POSTAL CODE', value: '-' },
                        { label: 'CONTACT PERSON & PHONE', value: '-' },
                    ],
                    orderDetailRight: [
                        { label: 'TRUCK CAPACITY', value: 'SELF COLLECTION' },
                        { label: 'DELIVERY PERIOD', value: '24-04-2026 - 29-04-2026' },
                        { label: 'ORDER STATUS', value: 'ORDER CONFIRMED' },
                    ],
                    panelItems: buildPanelRows(8),
                    accessoryItems: buildAccessoryRows(8),
                    totalWeight: '12,845.30 KG',
                },
            }
        case 'cancelled':
            return {
                orderCode: DEBUG_ORDER_CODE,
                pdfInput: {
                    ...base,
                    orderCode: DEBUG_ORDER_CODE,
                    orderDetailLeft: [
                        { label: 'ORDER DATE', value: '24-04-2026' },
                        { label: 'CUSTOMER PO', value: 'PO-DEBUG-001' },
                        { label: 'ORDER ID', value: DEBUG_ORDER_CODE },
                    ],
                    orderDetailRight: [
                        { label: 'TRUCK CAPACITY', value: 'STANDARD (30 TON)' },
                        { label: 'NUMBER OF TRUCK', value: '3' },
                        { label: 'DELIVERY PERIOD', value: '24-04-2026 - 29-04-2026' },
                        { label: 'ORDER STATUS', value: 'ORDER CANCELLED' },
                    ],
                    footerRows: [
                        { label: 'CREATED BY', value: 'JOHN DEBUG' },
                        { label: 'APPROVED BY', value: '-' },
                    ],
                },
            }
        default:
            return {
                orderCode: DEBUG_ORDER_CODE,
                pdfInput: base,
            }
    }
}
