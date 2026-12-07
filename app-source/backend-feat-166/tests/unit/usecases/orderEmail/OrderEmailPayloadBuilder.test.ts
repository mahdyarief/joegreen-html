import { describe, expect, it } from 'vitest'
import { orderEmailPayloadBuilder } from '../../../../src/usecases/orderEmail/helpers/OrderEmailPayloadBuilder'
import { ORDER_EMAIL_EVENT } from '../../../../src/usecases/orderEmail/types'

describe('OrderEmailPayloadBuilder', () => {
    it('should build preview payload with standard order summary rows', async () => {
        const payload = await orderEmailPayloadBuilder.buildPreview(
            ORDER_EMAIL_EVENT.ORDER_CREATED
        )

        expect(payload.heading).toBe('New Order Created')
        expect(payload.rows).toHaveLength(8)
        expect(payload.rows[0]).toEqual({
            label: 'Order Code',
            value: 'ABCDEFGHIJKLMNO/2026/05/000001',
        })
        expect(payload.rows[6]).toEqual({
            label: 'Truck Capacity',
            value: 'Standard (30 ton)',
        })
        expect(payload.rows[7]).toEqual({
            label: 'Total Weight',
            value: '34,000.50 KG',
        })
        expect(payload.buttonText).toBe('OPEN ORDER')
        expect(payload.buttonUrl).toContain('/projects/order-history/1?pid=project-preview')
    })

    it('should append creator and approver rows for admin review emails', async () => {
        const payload = await orderEmailPayloadBuilder.buildPreview(
            ORDER_EMAIL_EVENT.ORDER_APPROVED_ADMIN
        )

        expect(payload.rows).toHaveLength(10)
        expect(payload.rows[0]).toEqual({
            label: 'Order Code',
            value: 'ABCDEFGHIJKLMNO/2026/05/000001',
        })
        expect(payload.rows[8]).toEqual({
            label: 'Customer Creator',
            value: 'James W',
        })
        expect(payload.rows[9]).toEqual({
            label: 'Customer Approver',
            value: 'Khine Thant',
        })
        expect(payload.buttonUrl).toContain('/orders/order-list-and-tracking/1?pid=project-preview')
    })

    it('should use customer-facing order history path for admin-approved customer copy emails', async () => {
        const payload = await orderEmailPayloadBuilder.buildPreview(
            ORDER_EMAIL_EVENT.ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY
        )

        expect(payload.buttonUrl).toContain('/projects/order-history/1?pid=project-preview')
    })

    it('should build replacement claim under-review preview payload with claim summary and items', async () => {
        const payload = await orderEmailPayloadBuilder.buildPreview(
            ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW
        )

        expect(payload.heading).toBe('Replacement Claim Under Review')
        expect(payload.rows).toEqual([
            { label: 'Replacement ID', value: '-' },
            { label: 'Order ID', value: 'ABCDEFGHIJKLMNO/2026/05/000001' },
            { label: 'Customer PO', value: 'PO-001' },
            { label: 'Company Name', value: 'GUO SHENG CONSTRUCTION PTE LTD' },
            { label: 'Project Name', value: '16 LOYANG DRIVE' },
            { label: 'Project Code', value: 'ABCDEFGHIJKLMNO' },
            { label: 'Replacement Type', value: 'Credit' },
            { label: 'Replacement Request Date', value: '30 May 2025' },
        ])
        expect(payload.replacementClaimItems).toEqual([
            {
                itemName: '75mm T Shape Hollow Panel With Extra Long Product Name For Email Wrapping Layout Verification',
                productCode: 'PC0750006002700N00-LONG-CODE-WRAP-CHECK-20260519',
                quantity: '5',
                claimReason: 'Chipped Edges',
            },
            {
                itemName: '90mm Hollow Panel',
                productCode: 'PC0900006002700N00',
                quantity: '2',
                claimReason: 'Surface Flatness',
            },
        ])
        expect(payload.replacementClaimItems?.[0].approvedQuantity).toBeUndefined()
        expect(payload.buttonUrl).toContain('/projects/order-history/1?pid=project-preview')
    })

    it('should build credit return reminder preview payload with approved quantities and internal CTA', async () => {
        const payload = await orderEmailPayloadBuilder.buildPreview(
            ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER
        )

        expect(payload.heading).toBe('Replacement Claim Credit Return Reminder')
        expect(payload.rows).toEqual([
            { label: 'Replacement ID', value: 'RPLC-ABCDEFGHIJKLMNO/2026/05/000004-2' },
            { label: 'Order ID', value: 'ABCDEFGHIJKLMNO/2026/05/000001' },
            { label: 'Customer PO', value: 'PO-001' },
            { label: 'Company Name', value: 'GUO SHENG CONSTRUCTION PTE LTD' },
            { label: 'Project Name', value: '16 LOYANG DRIVE' },
            { label: 'Project Code', value: 'ABCDEFGHIJKLMNO' },
            { label: 'Replacement Type', value: 'Credit' },
            { label: 'Replacement Request Date', value: '30 May 2025' },
        ])
        expect(payload.replacementClaimItems?.[0]).toEqual(expect.objectContaining({
            quantity: '5',
            approvedQuantity: '2',
        }))
        expect(payload.buttonUrl).toContain('/orders/order-list-and-tracking/1?pid=project-preview')
    })

    it('should build physical replacement reminder preview payload with approved quantities and internal CTA', async () => {
        const payload = await orderEmailPayloadBuilder.buildPreview(
            ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER
        )

        expect(payload.heading).toBe('Physical Replacement Preparation Reminder')
        expect(payload.rows).toContainEqual({
            label: 'Replacement Type',
            value: 'Physical Replacement',
        })
        expect(payload.replacementClaimItems?.[0]).toEqual(expect.objectContaining({
            quantity: '5',
            approvedQuantity: '2',
        }))
        expect(payload.buttonUrl).toContain('/orders/order-list-and-tracking/1?pid=project-preview')
    })

    it.each([
        ORDER_EMAIL_EVENT.ORDER_EDITING_ALLOWED_BY_ADMIN,
        ORDER_EMAIL_EVENT.ORDER_UPDATED,
    ])('should use customer-facing order history path for %s', async (eventType) => {
        const payload = await orderEmailPayloadBuilder.buildPreview(eventType)

        expect(payload.rows).toHaveLength(8)
        expect(payload.buttonUrl).toContain('/projects/order-history/1?pid=project-preview')
    })

    it.each([
        ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_CUSTOMER,
        ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_ADMIN,
    ])('should append reject reason row for %s', async (eventType) => {
        const payload = await orderEmailPayloadBuilder.buildPreview(eventType)

        expect(payload.rows).toHaveLength(9)
        expect(payload.rows[8]).toEqual({
            label: 'Reject Reason',
            value: 'Please revise the order quantity and delivery details.',
        })
    })

    it.each([
        [
            ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_ADMIN,
            'Order Updated by Admin',
        ],
        [
            ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_PROJECT_EDITOR,
            'Order Updated by Customer Approver',
        ],
    ])('should build what-changed preview payload for %s', async (eventType, expectedHeading) => {
        const payload = await orderEmailPayloadBuilder.buildPreview(eventType)

        expect(payload.heading).toBe(expectedHeading)
        expect(payload.rows).toHaveLength(8)
        expect(payload.whatChanged).toEqual({
            orderInformationChanges: [
                {
                    label: 'Truck Capacity',
                    before: 'Standard (30 ton)',
                    after: 'Medium (40 ton)',
                },
                {
                    label: 'Shipping Other Details',
                    before: 'Existing access note: use the north-side unloading point and coordinate arrival with the site supervisor before entering the loading zone.',
                    after: 'Updated access note: use the temporary east-side unloading point, contact the site supervisor 30 minutes before arrival, and follow the revised crane positioning instruction during unloading.',
                },
            ],
            panelItemsMessage: 'Items have been updated (quantity and/or specifications).',
            accessoryItemsMessage: 'Accessories have been updated, including revised quantity allocation and supporting installation notes for the site coordination team.',
        })
        expect(payload.buttonUrl).toContain('/projects/order-history/1?pid=project-preview')
    })

    it('should omit whatChanged for non-edit email previews', async () => {
        const payload = await orderEmailPayloadBuilder.buildPreview(
            ORDER_EMAIL_EVENT.ORDER_CREATED
        )

        expect(payload.whatChanged).toBeUndefined()
    })
})
