/**
 * ListOrderReplacementClaimsUseCase Integration Tests
 * Critical-path tests for global replacement claim listing.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { cleanTablesAndReseed } from '../../../setup'
import {
    assignProductsToProject,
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
import { listOrderReplacementClaimsUseCase } from '../../../../src/usecases/orderReplacementClaim/ListOrderReplacementClaimsUseCase'
import { ORDER, ORDER_REPLACEMENT_CLAIM } from '../../../../src/constants/AppConstants'

describe.sequential('ListOrderReplacementClaimsUseCase', () => {
    let customer: { id: string }
    let customer2: { id: string }
    const customerName1 = 'Aaron Customer'
    const customerName2 = 'Zara Customer'
    const companyName1 = 'Alpha Build'
    const companyName2 = 'ZZ Top Build'
    let project1: { id: string }
    let project2: { id: string }
    let project3: { id: string }
    let claimCreator: { id: string }
    let claimCreator2: { id: string }
    let reviewer: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let approvedProject1OrderCode: string
    let approvedProject1PoNumber: string
    let approvedProject3OrderCode: string

    const getDb = () => (global as any).DB_PRIMARY

    const createConfirmedOrderWithSingleItem = async (projectId: string, accountId: string) => {
        const orders = await createTestOrder({
            projectId,
            accountId,
            truckId: truck.id,
            panelProductId: panelProduct.id,
        })
        const createdOrder = orders[0]

        const { Order, OrderItem } = getDb()
        await Order.update(
            { status: ORDER.STATUS.ORDER_CONFIRMED },
            { where: { id: createdOrder.id } }
        )

        const firstItem = await OrderItem.findOne({
            where: { OrderId: createdOrder.id },
            attributes: ['id'],
            order: [['createdAt', 'ASC']],
        })

        return {
            orderId: createdOrder.id,
            orderCode: createdOrder.orderCode,
            orderItemId: firstItem.id,
        }
    }

    const createClaimForProject = async (
        projectId: string,
        accountId: string,
        customerId: string,
        status: 'SUBMITTED' | 'APPROVED' | 'REJECTED',
        type: (typeof ORDER_REPLACEMENT_CLAIM.TYPE)[keyof typeof ORDER_REPLACEMENT_CLAIM.TYPE] =
            ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
        customerPoNumber?: string
    ) => {
        const { orderId, orderCode, orderItemId } = await createConfirmedOrderWithSingleItem(projectId, accountId)
        if (customerPoNumber) {
            const { Order } = getDb()
            await Order.update(
                { customerPoNumber },
                { where: { id: orderId } }
            )
        }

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
            CreatedByAccountId: accountId,
            customerId,
            activeProjectId: projectId,
        })

        if (status === 'APPROVED') {
            const { OrderReplacementClaimItem } = getDb()
            const claimItems = await OrderReplacementClaimItem.findAll({
                where: { OrderReplacementClaimId: claim.id },
                attributes: ['id', 'claimQty'],
            })
            await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: {
                    action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE,
                    items: claimItems.map((item: any) => ({
                        id: item.id,
                        approvedQty: Number(item.claimQty),
                    })),
                },
            })
        }

        if (status === 'REJECTED') {
            await approveOrderReplacementClaimUseCase.execute({
                replacementClaimId: claim.id,
                ReviewedByAccountId: reviewer.id,
                data: {
                    action: ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.REJECT,
                    note: 'Not eligible',
                },
            })
        }

        return {
            claimId: claim.id,
            orderId,
            orderCode,
            customerPoNumber: customerPoNumber || null,
        }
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

        customer = await createTestCustomer({
            company: companyName1,
            name: customerName1,
        })
        customer2 = await createTestCustomer({
            company: companyName2,
            name: customerName2,
        })
        project1 = await createTestProject(customer.id, { name: 'Project Alpha' })
        project2 = await createTestProject(customer.id, { name: 'Project Beta' })
        project3 = await createTestProject(customer2.id, { name: 'Project Gamma' })

        claimCreator = await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project1.id],
        })
        await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project2.id],
        })
        claimCreator2 = await createTestCustomerAccount(customer2.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project3.id],
        })
        reviewer = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
        })

        truck = await createTestTruck()
        panelProduct = await createTestPanelProduct()
        await assignProductsToProject(project1.id, [panelProduct.id])
        await assignProductsToProject(project2.id, [panelProduct.id])
        await assignProductsToProject(project3.id, [panelProduct.id])

        // Shared immutable dataset for all read-only list tests:
        // - project1: SUBMITTED + APPROVED (PHYSICAL_REPLACEMENT)
        // - project2: REJECTED (CREDIT)
        await createClaimForProject(project1.id, claimCreator.id, customer.id, 'SUBMITTED')
        const approvedProject1 = await createClaimForProject(
            project1.id,
            claimCreator.id,
            customer.id,
            'APPROVED',
            ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
            'PO-CLAIM-APPROVED-001'
        )
        await createClaimForProject(
            project2.id,
            claimCreator.id,
            customer.id,
            'REJECTED',
            ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT
        )
        const approvedProject3 = await createClaimForProject(
            project3.id,
            claimCreator2.id,
            customer2.id,
            'APPROVED'
        )
        approvedProject1OrderCode = approvedProject1.orderCode
        approvedProject1PoNumber = approvedProject1.customerPoNumber!
        approvedProject3OrderCode = approvedProject3.orderCode
    })

    describe('Critical Path', () => {
        it('should allow internal account to list all claims across projects', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: {},
                roleId: ROLE_ID.ADMIN,
                customerId: null,
            })

            expect(result.count).toBe(4)
            expect(result.records).toHaveLength(4)
            expect(result.records.every((record: any) => record.Order)).toBe(true)
            expect(result.records.every((record: any) => record.Order.orderCode)).toBe(true)
            expect(result.records.every((record: any) => record.Order.Project)).toBe(true)
            expect(result.records.every((record: any) => record.Order.Project.id)).toBe(true)
            expect(result.records.every((record: any) => record.Order.Project.code)).toBe(true)
            expect(result.records.every((record: any) => record.Order.Project.name)).toBe(true)

            // Customer include (via Project)
            expect(result.records.every((record: any) => record.Order.Project.Customer)).toBe(true)
            expect(result.records.every((record: any) => record.Order.Project.Customer.id)).toBe(true)
            expect(result.records.every((record: any) => record.Order.Project.Customer.company)).toBe(true)
            expect(
                result.records.every((record: any) =>
                    Object.values(ORDER_REPLACEMENT_CLAIM.TYPE).includes(record.type)
                )
            ).toBe(true)
            const submittedRecord = result.records.find(
                (record: any) => record.status === ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED
            )
            expect(submittedRecord.permissions).toEqual({
                canMarkUnderReview: true,
                canApprove: true,
                canReject: true,
            })
        })

        it('should scope external account list by active project', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: {},
                roleId: ROLE_ID.CUSTOMER_CREATOR,
                customerId: customer.id,
                activeProjectId: project1.id,
            })

            expect(result.count).toBe(2)
            expect(result.records).toHaveLength(2)
            expect(result.records.every((record: any) => record.Order.ProjectId === project1.id)).toBe(true)
            expect(result.records.every((record: any) => record.type)).toBe(true)
            expect(
                result.records.every((record: any) =>
                    record.permissions.canMarkUnderReview === false &&
                    record.permissions.canApprove === false &&
                    record.permissions.canReject === false
                )
            ).toBe(true)
        })

        it('should support status filter, orderCode search, and pagination', async () => {
            const filtered = await listOrderReplacementClaimsUseCase.execute({
                query: {
                    status: ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED,
                    search: approvedProject1OrderCode,
                },
                roleId: ROLE_ID.ADMIN,
                customerId: null,
            })

            expect(filtered.count).toBe(1)
            expect(filtered.records).toHaveLength(1)
            expect(filtered.records[0].status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED)
            expect(filtered.records[0].Order.orderCode).toContain(approvedProject1OrderCode)
            expect(filtered.records[0].type).toBe(ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT)
            expect(filtered.records[0].permissions).toEqual({
                canMarkUnderReview: false,
                canApprove: false,
                canReject: false,
            })

            const page1 = await listOrderReplacementClaimsUseCase.execute({
                query: { page: 1, pageSize: 2, sortOrder: 'DESC' },
                customerId: null,
            })
            const page2 = await listOrderReplacementClaimsUseCase.execute({
                query: { page: 2, pageSize: 2, sortOrder: 'DESC' },
                customerId: null,
            })

            expect(page1.count).toBe(4)
            expect(page1.records).toHaveLength(2)
            expect(page1.pageNum).toBe(2)
            expect(page2.records).toHaveLength(2)
        })

        it('should support type filter', async () => {
            const filtered = await listOrderReplacementClaimsUseCase.execute({
                query: {
                    type: ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT,
                },
                customerId: null,
            })

            expect(filtered.count).toBe(1)
            expect(filtered.records).toHaveLength(1)
            expect(filtered.records[0].type).toBe(ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT)
        })

        it('should filter by poNumber using partial match', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: { poNumber: 'CLAIM-APPROVED' },
                customerId: null,
            })

            expect(result.count).toBe(1)
            expect(result.records).toHaveLength(1)
            expect(result.records[0].Order.customerPoNumber).toBe(approvedProject1PoNumber)
            expect(result.records[0].Order.orderCode).toBe(approvedProject1OrderCode)
        })

        it('should filter by projectName using partial match', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: { projectName: 'Gamma' },
                customerId: null,
            })

            expect(result.count).toBe(1)
            expect(result.records).toHaveLength(1)
            expect(result.records[0].Order.Project.name).toBe('Project Gamma')
            expect(result.records[0].Order.orderCode).toContain(approvedProject3OrderCode)
        })

        it('should filter by companyName using partial match', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: { companyName: 'ZZ Top' },
                customerId: null,
            })

            expect(result.count).toBe(1)
            expect(result.records).toHaveLength(1)
            expect(result.records[0].Order.Project.Customer.company).toBe(companyName2)
            expect(result.records[0].Order.Project.name).toBe('Project Gamma')
        })

        it('should sort by projectName ascending', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: { sortBy: 'projectName', sortOrder: 'ASC' },
                customerId: null,
            })

            expect(result.records.map((record: any) => record.Order.Project.name)).toEqual([
                'Project Alpha',
                'Project Alpha',
                'Project Beta',
                'Project Gamma',
            ])
        })

        it('should sort by projectName descending', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: { sortBy: 'projectName', sortOrder: 'DESC' },
                customerId: null,
            })

            expect(result.records.map((record: any) => record.Order.Project.name)).toEqual([
                'Project Gamma',
                'Project Beta',
                'Project Alpha',
                'Project Alpha',
            ])
        })

        it('should sort by companyName ascending', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: { sortBy: 'companyName', sortOrder: 'ASC' },
                customerId: null,
            })

            expect(result.records.map((record: any) => record.Order.Project.Customer.company)).toEqual([
                companyName1,
                companyName1,
                companyName1,
                companyName2,
            ])
        })

        it('should sort by companyName descending', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: { sortBy: 'companyName', sortOrder: 'DESC' },
                customerId: null,
            })

            expect(result.records.map((record: any) => record.Order.Project.Customer.company)).toEqual([
                companyName2,
                companyName1,
                companyName1,
                companyName1,
            ])
        })

        it('should combine companyName filter with projectName sort', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: {
                    companyName: companyName1,
                    sortBy: 'projectName',
                    sortOrder: 'ASC',
                },
                customerId: null,
            })

            expect(result.count).toBe(3)
            expect(result.records.map((record: any) => record.Order.Project.name)).toEqual([
                'Project Alpha',
                'Project Alpha',
                'Project Beta',
            ])
        })

        it('should keep external account scope when companyName filter is provided', async () => {
            const result = await listOrderReplacementClaimsUseCase.execute({
                query: { companyName: 'Build' },
                customerId: customer.id,
                activeProjectId: project1.id,
            })

            expect(result.count).toBe(2)
            expect(result.records.every((record: any) => record.Order.ProjectId === project1.id)).toBe(true)
        })
    })
})
