import { describe, expect, it } from 'vitest'
import {
    buildComparableOrderChangeLogItem,
    buildComparableOrderInformation,
    buildOrderChangeLogSummary,
} from '../../../../src/usecases/order/helpers/OrderChangeLogHelper'

describe('OrderChangeLogHelper', () => {
    const beforeOrderInformation = buildComparableOrderInformation({
        customerPoNumber: 'PO-001',
        fulfillmentMethod: 'DELIVERY',
        truckSize: 'MEDIUM',
        truckMaxLoadTon: 10,
        truckCount: 1,
        lorryCrane: false,
        deliveryStartDate: '2026-01-26',
        deliveryEndDate: '2026-01-30',
        shippingName: 'Old Name',
        shippingCompany: 'Old Company',
        shippingPhone: '08123456789',
        shippingAddress: 'Old Address',
        postalCode: '12345',
        shippingOtherDetails: null,
    })

    const afterOrderInformation = buildComparableOrderInformation({
        customerPoNumber: 'PO-002',
        fulfillmentMethod: 'DELIVERY',
        truckSize: 'MEDIUM',
        truckMaxLoadTon: 15,
        truckCount: 2,
        lorryCrane: true,
        deliveryStartDate: '2026-01-27',
        deliveryEndDate: '2026-01-31',
        shippingName: 'New Name',
        shippingCompany: 'New Company',
        shippingPhone: '08222222222',
        shippingAddress: 'New Address',
        postalCode: '22222',
        shippingOtherDetails: 'Gate B',
    })

    it('should build order information changes with business-facing display values', () => {
        const summary = buildOrderChangeLogSummary({
            before: beforeOrderInformation,
            after: afterOrderInformation,
            beforeItems: [],
            afterItems: [],
        })

        expect(summary.orderInformationChanges).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    field: 'customerPoNumber',
                    label: 'Customer PO',
                    before: 'PO-001',
                    after: 'PO-002',
                }),
                expect.objectContaining({
                    field: 'truckCapacity',
                    label: 'Truck Capacity',
                    before: 'Medium (10 ton)',
                    after: 'Medium (15 ton)',
                }),
                expect.objectContaining({
                    field: 'lorryCrane',
                    before: 'No',
                    after: 'Yes',
                }),
            ])
        )
    })

    it('should build panel item add, remove, and update changes', () => {
        const beforeItems = [
            buildComparableOrderChangeLogItem({
                category: 'PANEL',
                ProductMasterId: 'panel-updated',
                productCode: 'PANEL-UPDATED',
                productName: 'Panel Updated',
                displaySpecification: '100x600x3000',
                lengthMm: 3000,
                quantity: 5,
                totalWeightKg: 1200,
            }),
            buildComparableOrderChangeLogItem({
                category: 'PANEL',
                ProductMasterId: 'panel-removed',
                productCode: 'PANEL-REMOVED',
                productName: 'Panel Removed',
                displaySpecification: '100x600x4000',
                lengthMm: 4000,
                quantity: 2,
                totalWeightKg: 800,
            }),
        ]
        const afterItems = [
            buildComparableOrderChangeLogItem({
                category: 'PANEL',
                ProductMasterId: 'panel-updated',
                productCode: 'PANEL-UPDATED',
                productName: 'Panel Updated',
                displaySpecification: '100x600x3000',
                lengthMm: 3000,
                quantity: 6,
                totalWeightKg: 1440,
            }),
            buildComparableOrderChangeLogItem({
                category: 'PANEL',
                ProductMasterId: 'panel-added',
                productCode: 'PANEL-ADDED',
                productName: 'Panel Added',
                displaySpecification: '100x600x5000',
                lengthMm: 5000,
                quantity: 1,
                totalWeightKg: 500,
            }),
        ]

        const summary = buildOrderChangeLogSummary({
            before: beforeOrderInformation,
            after: beforeOrderInformation,
            beforeItems,
            afterItems,
        })

        expect(summary.panelItemsChanged).toBe(true)
        expect(summary.panelItemSummary).toEqual({
            added: 1,
            removed: 1,
            updated: 1,
        })
        expect(summary.itemChanges.panels).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    orderItemKey: 'PANEL::panel-updated::3000',
                    changeKind: 'UPDATED',
                }),
                expect.objectContaining({
                    orderItemKey: 'PANEL::panel-removed::4000',
                    changeKind: 'REMOVED',
                }),
                expect.objectContaining({
                    orderItemKey: 'PANEL::panel-added::5000',
                    changeKind: 'ADDED',
                }),
            ])
        )
    })

    it('should build accessory item add, remove, and update changes', () => {
        const beforeItems = [
            buildComparableOrderChangeLogItem({
                category: 'ACCESSORY',
                ProductMasterId: 'acc-updated',
                productCode: 'ACC-UPDATED',
                productName: 'Accessory Updated',
                displaySpecification: null,
                lengthMm: null,
                quantity: 5,
                totalWeightKg: 5,
            }),
            buildComparableOrderChangeLogItem({
                category: 'ACCESSORY',
                ProductMasterId: 'acc-removed',
                productCode: 'ACC-REMOVED',
                productName: 'Accessory Removed',
                displaySpecification: null,
                lengthMm: null,
                quantity: 2,
                totalWeightKg: 2,
            }),
        ]
        const afterItems = [
            buildComparableOrderChangeLogItem({
                category: 'ACCESSORY',
                ProductMasterId: 'acc-updated',
                productCode: 'ACC-UPDATED',
                productName: 'Accessory Updated',
                displaySpecification: null,
                lengthMm: null,
                quantity: 10,
                totalWeightKg: 10,
            }),
            buildComparableOrderChangeLogItem({
                category: 'ACCESSORY',
                ProductMasterId: 'acc-added',
                productCode: 'ACC-ADDED',
                productName: 'Accessory Added',
                displaySpecification: null,
                lengthMm: null,
                quantity: 1,
                totalWeightKg: 1,
            }),
        ]

        const summary = buildOrderChangeLogSummary({
            before: beforeOrderInformation,
            after: beforeOrderInformation,
            beforeItems,
            afterItems,
        })

        expect(summary.accessoryItemsChanged).toBe(true)
        expect(summary.accessoryItemSummary).toEqual({
            added: 1,
            removed: 1,
            updated: 1,
        })
        expect(summary.itemChanges.accessories).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    orderItemKey: 'ACCESSORY::acc-updated',
                    changeKind: 'UPDATED',
                }),
                expect.objectContaining({
                    orderItemKey: 'ACCESSORY::acc-removed',
                    changeKind: 'REMOVED',
                }),
                expect.objectContaining({
                    orderItemKey: 'ACCESSORY::acc-added',
                    changeKind: 'ADDED',
                }),
            ])
        )
    })

    it('should ignore display-order-only semantics because item identity and state are unchanged', () => {
        const beforeItems = [
            buildComparableOrderChangeLogItem({
                category: 'PANEL',
                ProductMasterId: 'panel-1',
                productCode: 'PANEL-1',
                productName: 'Panel',
                displaySpecification: '100x600x3000',
                lengthMm: 3000,
                quantity: 5,
                totalWeightKg: 1200,
            }),
        ]
        const afterItems = [
            buildComparableOrderChangeLogItem({
                category: 'PANEL',
                ProductMasterId: 'panel-1',
                productCode: 'PANEL-1',
                productName: 'Panel',
                displaySpecification: '100x600x3000',
                lengthMm: 3000,
                quantity: 5,
                totalWeightKg: 1200,
            }),
        ]

        const summary = buildOrderChangeLogSummary({
            before: beforeOrderInformation,
            after: beforeOrderInformation,
            beforeItems,
            afterItems,
        })

        expect(summary.panelItemsChanged).toBe(false)
        expect(summary.itemChanges.panels).toEqual([])
    })

    it('should return empty diff for no-op changes', () => {
        const summary = buildOrderChangeLogSummary({
            before: beforeOrderInformation,
            after: beforeOrderInformation,
            beforeItems: [],
            afterItems: [],
        })

        expect(summary).toEqual({
            orderInformationChanges: [],
            panelItemsChanged: false,
            accessoryItemsChanged: false,
            panelItemSummary: { added: 0, removed: 0, updated: 0 },
            accessoryItemSummary: { added: 0, removed: 0, updated: 0 },
            itemChanges: {
                panels: [],
                accessories: [],
            },
        })
    })
})
