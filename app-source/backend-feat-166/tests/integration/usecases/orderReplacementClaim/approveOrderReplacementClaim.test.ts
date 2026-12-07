import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanTables, cleanTablesAndReseed } from '../../../setup'
import {
    assignProductsToProject,
    createTestAccessoryProduct,
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestOrder,
    createTestPanelProduct,
    createTestProject,
    createTestSystemSetting,
    createTestTruck,
    ROLE_ID,
} from '../../../fixtures'
import { createOrderReplacementClaimUseCase } from '../../../../src/usecases/orderReplacementClaim/CreateOrderReplacementClaimUseCase'
import { approveOrderReplacementClaimUseCase } from '../../../../src/usecases/orderReplacementClaim/ApproveOrderReplacementClaimUseCase'
import { listOrderStatusLogsUseCase } from '../../../../src/usecases/orderStatusLog'
import { ORDER, ORDER_LOG_EVENT_TYPE, ORDER_REPLACEMENT_CLAIM } from '../../../../src/constants/AppConstants'
import { mockEmailService } from '../../../mocks/MockEmailService'

describe.sequential('ApproveOrderReplacementClaimUseCase', () => {
    let customer: { id: string }
    let project: { id: string }
    let claimCreator: { id: string }
    let customerApprover: { id: string }
    let reviewer: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let accessoryProduct: { id: string }
    let claimCreatorEmail: string
    let customerApproverEmail: string
    let reviewerEmail: string

    const getDb = () => (global as any).DB_PRIMARY
    const uniqueEmail = (prefix: string) =>
        `${prefix}-${Math.random().toString(36).slice(2)}@example.com`

    const waitForEmailCalls = async (count: number) => {
        await vi.waitFor(() => {
            expect(mockEmailService.sendTemplate).toHaveBeenCalledTimes(count)
        })
    }

    const createConfirmedOrder = async (includeAccessory = false) => {
        const orders = await createTestOrder(
            {
                projectId: project.id,
                accountId: claimCreator.id,
                truckId: truck.id,
                panelProductId: panelProduct.id,
            },
            includeAccessory ? {
                items: [
                    { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 5 },
                    { ProductMasterId: accessoryProduct.id, quantity: 8 },
                ],
            } : {}
        )
        const createdOrder = orders[0]
        await waitForEmailCalls(1)
        mockEmailService.sendTemplate.mockClear()

        const { Order, OrderItem } = getDb()
        await Order.update(
            { status: ORDER.STATUS.ORDER_CONFIRMED },
            { where: { id: createdOrder.id } }
        )

        const orderItems = await OrderItem.findAll({
            where: { OrderId: createdOrder.id },
            attributes: ['id', 'category'],
            order: [['displayOrder', 'ASC']],
        })

        return {
            orderId: createdOrder.id,
            orderCode: createdOrder.orderCode,
            firstOrderItemId: orderItems[0].id,
            accessoryOrderItemId: orderItems.find((item: any) => item.category === 'ACCESSORY')?.id,
        }
    }

    const createSubmittedClaim = async (
        orderId: number,
        orderItemId: string,
        type = ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT
    ) => {
        const claim = await createOrderReplacementClaimUseCase.execute({
            data: {
                OrderId: orderId,
                type,
                items: [
                    {
                        OrderItemId: orderItemId,
                        claimQty: 1,
                        displayOrder: 1,
                        reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CRACK_BROKEN_PANEL,
                    },
                ],
            },
            CreatedByAccountId: claimCreator.id,
            customerId: customer.id,
            activeProjectId: project.id,
        })

        return claim
    }

    const buildApprovalItems = async (claimId: string) => {
        const { OrderReplacementClaimItem } = getDb()
        const claimItems = await OrderReplacementClaimItem.findAll({
            where: { OrderReplacementClaimId: claimId },
            attributes: ['id', 'claimQty'],
        })
        return claimItems.map((item: any) => ({
            id: item.id,
            approvedQty: Number(item.claimQty),
        }))
    }

    const expectNoReplacementClaimOrderLog = async (params: { orderId: string; claimId: string; eventTypeCode: number }) => {
        const logs = await listOrderStatusLogsUseCase.execute({
            orderId: params.orderId,
            query: { sortBy: 'id', sortOrder: 'DESC' },
        })
        expect(logs.records.some((log: any) => log.eventTypeCode === params.eventTypeCode)).toBe(false)
        expect(logs.records.some((log: any) => log.OrderReplacementClaimId === params.claimId)).toBe(false)
    }

    beforeAll(async () => {
        await cleanTablesAndReseed(
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_notification',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_truck',
            'tb_product_master',
            'tb_system_setting',
            'tb_sequence'
        )

        await createTestSystemSetting({
            key: 'delivery.leadTimeDays',
            value: '7',
            valueType: 'INT',
            status: 'ACTIVE',
        })

        customer = await createTestCustomer()
        project = await createTestProject(customer.id)
        claimCreatorEmail = uniqueEmail('claim-creator')
        customerApproverEmail = uniqueEmail('claim-approver')
        claimCreator = await createTestCustomerAccount(customer.id, {
            email: claimCreatorEmail,
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id],
        })
        customerApprover = await createTestCustomerAccount(customer.id, {
            email: customerApproverEmail,
            RoleId: ROLE_ID.CUSTOMER_APPROVER,
            ProjectIds: [project.id],
        })
        reviewerEmail = uniqueEmail('claim-reviewer')
        reviewer = await createTestInternalAccount({
            email: reviewerEmail,
            RoleId: ROLE_ID.ADMIN,
        })
        truck = await createTestTruck()
        panelProduct = await createTestPanelProduct()
        accessoryProduct = await createTestAccessoryProduct()
        await assignProductsToProject(project.id, [panelProduct.id, accessoryProduct.id])
    })

    beforeEach(async () => {
        await cleanTables(
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_notification'
        )
    })

    describe('Critical Path', () => {
        it('should mark submitted claim as under review without persisting order log while PM hold is active', async () => {
            const { orderId, firstOrderItemId } = await createConfirmedOrder()
            const claim = await createSubmittedClaim(orderId, firstOrderItemId)

            const result = await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW },
            })

            expect(result.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW)
            expect(result.code).toBeNull()

            const { OrderReplacementClaim } = getDb()
            const saved = await OrderReplacementClaim.findByPk(claim.id)
            expect(saved.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW)
            expect(saved.ReviewedByAccountId).toBeNull()
            expect(saved.reviewedAt).toBeNull()

            // PM update 18/05/2026: replacement claim timeline logs are kept as constants/contracts
            // but temporarily disabled from persistence.
            await expectNoReplacementClaimOrderLog({
                orderId,
                claimId: claim.id,
                eventTypeCode: ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_UNDER_REVIEW,
            })

            await waitForEmailCalls(1)
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                'replacementClaimUnderReview',
                expect.objectContaining({
                    to: expect.arrayContaining([
                        claimCreatorEmail,
                        customerApproverEmail,
                    ]),
                    data: expect.objectContaining({
                        rows: expect.arrayContaining([
                            expect.objectContaining({
                                label: 'Replacement ID',
                                value: '-',
                            }),
                            expect.objectContaining({
                                label: 'Replacement Type',
                                value: 'Physical Replacement',
                            }),
                        ]),
                        replacementClaimItems: [
                            expect.objectContaining({
                                itemName: expect.any(String),
                                productCode: expect.any(String),
                                quantity: '1',
                                claimReason: 'Crack / Broken Panel',
                            }),
                        ],
                    }),
                })
            )
        })

        it('should email the Others label from reasonCode without stored free text', async () => {
            const { orderId, accessoryOrderItemId } = await createConfirmedOrder(true)
            const claim = await createOrderReplacementClaimUseCase.execute({
                data: {
                    OrderId: orderId,
                    type: ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT,
                    items: [{
                        OrderItemId: accessoryOrderItemId,
                        claimQty: 1,
                        displayOrder: 1,
                        reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.OTHERS,
                    }],
                },
                CreatedByAccountId: claimCreator.id,
                customerId: customer.id,
                activeProjectId: project.id,
            })

            const { OrderReplacementClaimItem } = getDb()
            const claimItem = await OrderReplacementClaimItem.findOne({
                where: { OrderReplacementClaimId: claim.id },
                attributes: ['reasonCode', 'reason'],
            })
            expect(claimItem.reasonCode).toBe(ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.OTHERS)
            expect(claimItem.reason).toBeNull()

            await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW },
            })
            await waitForEmailCalls(1)
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                'replacementClaimUnderReview',
                expect.objectContaining({
                    data: expect.objectContaining({
                        replacementClaimItems: [expect.objectContaining({ claimReason: 'Others' })],
                    }),
                })
            )
            mockEmailService.sendTemplate.mockClear()

            await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: {
                    action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE,
                    items: await buildApprovalItems(claim.id),
                },
            })
            await waitForEmailCalls(1)
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                'replacementClaimCreditReturnReminder',
                expect.objectContaining({
                    data: expect.objectContaining({
                        replacementClaimItems: [expect.objectContaining({ claimReason: 'Others' })],
                    }),
                })
            )
        })

        it('should reject second under-review attempt', async () => {
            const { orderId, firstOrderItemId } = await createConfirmedOrder()
            const claim = await createSubmittedClaim(orderId, firstOrderItemId)

            await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW },
            })
            await waitForEmailCalls(1)
            mockEmailService.sendTemplate.mockClear()

            await expect(
                approveOrderReplacementClaimUseCase.execute({
                    replacementClaimId: claim.id,
                    ReviewedByAccountId: reviewer.id,
                    data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW },
                })
            ).rejects.toThrow()
        })

        it('should approve submitted claims and generate per-order increment code', async () => {
            const { orderId, orderCode, firstOrderItemId } = await createConfirmedOrder()
            const claim1 = await createSubmittedClaim(orderId, firstOrderItemId)
            const claim2 = await createSubmittedClaim(orderId, firstOrderItemId)
            const approvalItems1 = await buildApprovalItems(claim1.id)
            const approvalItems2 = await buildApprovalItems(claim2.id)

            const approved1 = await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim1.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE, items: approvalItems1 },
            })
            const approved2 = await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim2.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE, items: approvalItems2 },
            })

            expect(approved1.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED)
            expect(approved2.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED)
            expect(orderCode).toMatch(/^.+\/2026\/01\/\d{6}$/)
            expect(approved1.code).toBe(`${ORDER_REPLACEMENT_CLAIM.CODE_PREFIX}-${orderCode}-1`)
            expect(approved2.code).toBe(`${ORDER_REPLACEMENT_CLAIM.CODE_PREFIX}-${orderCode}-2`)

            const { OrderReplacementClaim } = getDb()
            const [saved1, saved2] = await Promise.all([
                OrderReplacementClaim.findByPk(claim1.id),
                OrderReplacementClaim.findByPk(claim2.id),
            ])
            const { OrderReplacementClaimItem } = getDb()
            const [claim1Items, claim2Items] = await Promise.all([
                OrderReplacementClaimItem.findAll({
                    where: { OrderReplacementClaimId: claim1.id },
                    attributes: ['claimQty', 'approvedQty'],
                }),
                OrderReplacementClaimItem.findAll({
                    where: { OrderReplacementClaimId: claim2.id },
                    attributes: ['claimQty', 'approvedQty'],
                }),
            ])
            expect(saved1.approvalSequence).toBe(1)
            expect(saved2.approvalSequence).toBe(2)
            expect(saved1.ReviewedByAccountId).toBe(reviewer.id)
            expect(saved2.ReviewedByAccountId).toBe(reviewer.id)
            expect(saved1.reviewedAt).toBeDefined()
            expect(saved2.reviewedAt).toBeDefined()
            expect(claim1Items).toHaveLength(1)
            expect(claim2Items).toHaveLength(1)
            expect(Number(claim1Items[0].approvedQty)).toBe(Number(claim1Items[0].claimQty))
            expect(Number(claim2Items[0].approvedQty)).toBe(Number(claim2Items[0].claimQty))
            await waitForEmailCalls(2)
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                'replacementClaimPhysicalReplacementReminder',
                expect.objectContaining({
                    to: expect.arrayContaining([reviewerEmail]),
                    data: expect.objectContaining({
                        rows: expect.arrayContaining([
                            expect.objectContaining({
                                label: 'Replacement ID',
                                value: approved1.code,
                            }),
                            expect.objectContaining({
                                label: 'Replacement Type',
                                value: 'Physical Replacement',
                            }),
                        ]),
                        replacementClaimItems: [
                            expect.objectContaining({
                                quantity: '1',
                                approvedQuantity: '1',
                                claimReason: 'Crack / Broken Panel',
                            }),
                        ],
                        buttonUrl: expect.stringMatching(/\/orders\/order-list-and-tracking\/\d+\?pid=/),
                    }),
                })
            )
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                'replacementClaimPhysicalReplacementReminder',
                expect.objectContaining({
                    to: expect.arrayContaining([reviewerEmail]),
                    data: expect.objectContaining({
                        rows: expect.arrayContaining([
                            expect.objectContaining({
                                label: 'Replacement ID',
                                value: approved2.code,
                            }),
                        ]),
                        replacementClaimItems: [
                            expect.objectContaining({
                                approvedQuantity: '1',
                            }),
                        ],
                    }),
                })
            )
        })

        it('should send credit return reminder to internal replacement claim approvers for approved credit claims', async () => {
            const { orderId, firstOrderItemId } = await createConfirmedOrder()
            const claim = await createSubmittedClaim(
                orderId,
                firstOrderItemId,
                ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT
            )
            const approvalItems = await buildApprovalItems(claim.id)

            const approved = await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE, items: approvalItems },
            })

            expect(approved.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED)
            await waitForEmailCalls(1)
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                'replacementClaimCreditReturnReminder',
                expect.objectContaining({
                    to: expect.arrayContaining([reviewerEmail]),
                    data: expect.objectContaining({
                        rows: expect.arrayContaining([
                            expect.objectContaining({
                                label: 'Replacement ID',
                                value: approved.code,
                            }),
                            expect.objectContaining({
                                label: 'Replacement Type',
                                value: 'Credit',
                            }),
                        ]),
                        replacementClaimItems: [
                            expect.objectContaining({
                                quantity: '1',
                                approvedQuantity: '1',
                                claimReason: 'Crack / Broken Panel',
                            }),
                        ],
                        buttonUrl: expect.stringMatching(/\/orders\/order-list-and-tracking\/\d+\?pid=/),
                    }),
                })
            )
        })

        it('should approve claim from under review', async () => {
            const { orderId, firstOrderItemId } = await createConfirmedOrder()
            const claim = await createSubmittedClaim(orderId, firstOrderItemId)

            await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW },
            })
            await waitForEmailCalls(1)
            mockEmailService.sendTemplate.mockClear()

            const approved = await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: {
                    action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE,
                    items: await buildApprovalItems(claim.id),
                },
            })

            expect(approved.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED)
            await waitForEmailCalls(1)
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                'replacementClaimPhysicalReplacementReminder',
                expect.objectContaining({
                    to: expect.arrayContaining([reviewerEmail]),
                    data: expect.objectContaining({
                        rows: expect.arrayContaining([
                            expect.objectContaining({
                                label: 'Replacement Type',
                                value: 'Physical Replacement',
                            }),
                        ]),
                    }),
                })
            )

            await expectNoReplacementClaimOrderLog({
                orderId,
                claimId: claim.id,
                eventTypeCode: ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_APPROVED,
            })
        })

        it('should reject claim from under review', async () => {
            const { orderId, firstOrderItemId } = await createConfirmedOrder()
            const claim = await createSubmittedClaim(orderId, firstOrderItemId)

            await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW },
            })
            await waitForEmailCalls(1)
            mockEmailService.sendTemplate.mockClear()

            const rejected = await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.REJECT, note: 'Needs new evidence' },
            })

            expect(rejected.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.REJECTED)
            expect(mockEmailService.sendTemplate).not.toHaveBeenCalled()

            await expectNoReplacementClaimOrderLog({
                orderId,
                claimId: claim.id,
                eventTypeCode: ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_REJECTED,
            })
        })

        it('should reject submitted claim and store reject reason without code', async () => {
            const { orderId, firstOrderItemId } = await createConfirmedOrder()
            const claim = await createSubmittedClaim(orderId, firstOrderItemId)
            const rejectNote = 'Item damage not eligible for replacement'

            const rejected = await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.REJECT, note: rejectNote },
            })

            expect(rejected.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.REJECTED)
            expect(rejected.code).toBeNull()

            const { OrderReplacementClaim, OrderReplacementClaimItem } = getDb()
            const saved = await OrderReplacementClaim.findByPk(claim.id)
            const claimItems = await OrderReplacementClaimItem.findAll({
                where: { OrderReplacementClaimId: claim.id },
                attributes: ['approvedQty'],
            })
            expect(saved.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.REJECTED)
            expect(saved.rejectReason).toBe(rejectNote)
            expect(saved.approvalSequence).toBeNull()
            expect(saved.ReviewedByAccountId).toBe(reviewer.id)
            expect(saved.reviewedAt).toBeDefined()
            expect(claimItems).toHaveLength(1)
            expect(Number(claimItems[0].approvedQty)).toBe(0)
            expect(mockEmailService.sendTemplate).not.toHaveBeenCalled()
        })

        it('should reject approve action when all approvedQty are zero', async () => {
            const { orderId, firstOrderItemId } = await createConfirmedOrder()
            const claim = await createSubmittedClaim(orderId, firstOrderItemId)
            const approvalItems = await buildApprovalItems(claim.id)

            await expect(
                approveOrderReplacementClaimUseCase.execute({
                    replacementClaimId: claim.id,
                    ReviewedByAccountId: reviewer.id,
                    data: {
                        action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE,
                        items: approvalItems.map((item: any) => ({
                            id: item.id,
                            approvedQty: 0,
                        })),
                    },
                })
            ).rejects.toThrow()
        })

        it('should reject second review attempt for already reviewed claim', async () => {
            const { orderId, firstOrderItemId } = await createConfirmedOrder()
            const claim = await createSubmittedClaim(orderId, firstOrderItemId)
            const approvalItems = await buildApprovalItems(claim.id)

            await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE, items: approvalItems },
            })
            await waitForEmailCalls(1)

            await expect(
                approveOrderReplacementClaimUseCase.execute({
                    replacementClaimId: claim.id,
                    ReviewedByAccountId: reviewer.id,
                    data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.REJECT, note: 'should fail' },
                })
            ).rejects.toThrow()
        })

        it('should reject re-review after a rejected claim', async () => {
            const { orderId, firstOrderItemId } = await createConfirmedOrder()
            const claim = await createSubmittedClaim(orderId, firstOrderItemId)

            await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.REJECT, note: 'Not eligible' },
            })

            await expect(
                approveOrderReplacementClaimUseCase.execute({
                    replacementClaimId: claim.id,
                    ReviewedByAccountId: reviewer.id,
                    data: { action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE, items: [] },
                })
            ).rejects.toThrow()
        })
    })
})
