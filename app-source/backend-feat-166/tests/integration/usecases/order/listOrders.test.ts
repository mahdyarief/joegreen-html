/**
 * ListOrders Integration Tests
 * Tests for listing orders with access control, pagination, and filters
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, it, expect } from 'vitest'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'
import { listOrdersUseCase } from '../../../../src/usecases/order/ListOrdersUseCase'
import { createOrderUseCase } from '../../../../src/usecases/order/CreateOrderUseCase'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    createTestAccessoryProduct,
    createTestPanelProduct,
    createTestTruck,
    createTestOrder,
    createTestSystemSetting,
    assignProductsToProject,
    enableSelfCollectionForProjectProducts,
    ensureProjectBsoMappingsForOrderItems,
    ROLE_ID,
} from '../../../fixtures'
import { ORDER } from '../../../../src/constants/AppConstants'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { assignPermissionToRole, createTestRole } from '../../../fixtures/rbac'

describe.sequential('ListOrders', () => {
    let effects: ReturnType<typeof trackBackgroundEffects>
    afterEach(async () => { await effects?.drain() })
    afterAll(() => effects?.restore())
    let customer: { id: string }
    let customer2: { id: string }
    const customerName1 = 'Aaron Customer'
    const customerName2 = 'Zara Customer'
    const companyName1 = 'Alpha Build'
    const companyName2 = 'ZZ Top Build'
    let project1: { id: string; code: string }
    let project2: { id: string; code: string }
    let project3: { id: string; code: string }
    let customerAccount: { id: string }
    let otherCustomerAccount: { id: string }
    let projectEditorAccount: { id: string }
    let projectEditorRoleId: string
    let customerAccount2: { id: string }
    let adminAccount: { id: string }
    let truck: { id: string; size: 'STANDARD' | 'MEDIUM' | 'LARGE'; maxLoadTon: number }
    let panelProduct: { id: string }
    let accessoryProduct: { id: string }

    const createOrder = async (projectId: string, accountId: string, customerPoNumber?: string) => {
        const orders = await createTestOrder(
            { projectId, accountId, truckId: truck.id, panelProductId: panelProduct.id },
            { customerPoNumber }
        )
        return orders[0]
    }

    const listAsAdmin = (query: Record<string, any> = {}) =>
        listOrdersUseCase.execute({
            query,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
        })

    const listAsCustomer = (
        query: Record<string, any> = {},
        overrides: {
            userId?: string
            roleId?: string
            customerId?: string
            activeProjectId?: string
        } = {}
    ) =>
        listOrdersUseCase.execute({
            query,
            roleId: overrides.roleId ?? ROLE_ID.CUSTOMER_CREATOR,
            customerId: overrides.customerId ?? customer.id,
            activeProjectId: overrides.activeProjectId ?? project1.id,
            userId: overrides.userId ?? customerAccount.id,
        })

    beforeAll(async () => {
        effects = trackBackgroundEffects()
        await cleanTablesAndReseed(
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_order_change_log',
            'tb_bc_so_staging_entry_logs',
            'tb_bc_integration_outbox',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_notification',
            'tb_delivery_blackout',
            'tb_system_setting',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_truck',
            'tb_upload',
            'tb_product_master',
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

        customerAccount = await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project1.id, project2.id],
        })
        otherCustomerAccount = await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project1.id, project2.id],
        })
        const projectEditorRole = await createTestRole({
            roleType: 'EXTERNAL',
        })
        const { Permission } = (global as any).DB_PRIMARY
        const updateProjectPermission = await Permission.findOne({
            where: { code: PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT },
            attributes: ['id'],
        })
        if (!updateProjectPermission) {
            throw new Error('UPDATE_PROJECT permission not found')
        }
        await assignPermissionToRole(projectEditorRole.id, updateProjectPermission.id)
        projectEditorRoleId = projectEditorRole.id
        projectEditorAccount = await createTestCustomerAccount(customer.id, {
            RoleId: projectEditorRoleId,
            ProjectIds: [project1.id, project2.id],
        })
        customerAccount2 = await createTestCustomerAccount(customer2.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project3.id],
        })

        adminAccount = await createTestInternalAccount({
            fullName: 'Test Admin',
            RoleId: ROLE_ID.ADMIN,
        })

        truck = await createTestTruck({
            maxLoadTon: 10,
            belowToleranceTon: 1.5,
            aboveToleranceTon: 2,
        })
        panelProduct = await createTestPanelProduct()
        accessoryProduct = await createTestAccessoryProduct({ unitWeightKg: 0.5 })

        await assignProductsToProject(project1.id, [panelProduct.id, accessoryProduct.id])
        await assignProductsToProject(project2.id, [panelProduct.id, accessoryProduct.id])
        await assignProductsToProject(project3.id, [panelProduct.id, accessoryProduct.id])
        await enableSelfCollectionForProjectProducts(project1.id, [accessoryProduct.id])
        await enableSelfCollectionForProjectProducts(project2.id, [accessoryProduct.id])
        await enableSelfCollectionForProjectProducts(project3.id, [accessoryProduct.id])
        await ensureProjectBsoMappingsForOrderItems(project1.id, [
            { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
            { ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 2 },
        ])
        await ensureProjectBsoMappingsForOrderItems(project2.id, [
            { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
            { ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 2 },
        ])
        await ensureProjectBsoMappingsForOrderItems(project3.id, [
            { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
            { ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 2 },
        ])
    })

    describe('Access Control', () => {
        beforeEach(async () => {
            await cleanTablesAndReseed(
                'tb_order_status_log',
                'tb_order_item',
                'tb_order',
                'tb_notification'
            )
        })

        it('should allow customer to see only their active project orders', async () => {
            await createOrder(project1.id, customerAccount.id, 'PO-P1-001')
            await createOrder(project1.id, customerAccount.id, 'PO-P1-002')
            await createOrder(project2.id, customerAccount.id, 'PO-P2-001')

            const result = await listAsCustomer({}, { activeProjectId: project1.id })

            expect(result.count).toBe(2)
            expect(result.records.every(record => record.ProjectId === project1.id)).toBe(true)
        })

        it('should allow admin to see all orders across projects', async () => {
            await createOrder(project1.id, customerAccount.id)
            await createOrder(project2.id, customerAccount.id)

            const result = await listAsAdmin()

            expect(result.count).toBe(2)
        })

        it('should return correct response fields structure', async () => {
            await createOrder(project1.id, customerAccount.id, 'TEST-PO-001')

            const result = await listAsAdmin()
            const record = result.records[0]

            expect(record.id).toBeDefined()
            expect(record.orderCode).toMatch(new RegExp(`^${project1.code}/2026/01/\\d{6}$`))
            expect(record.status).toBe(ORDER.STATUS.ORDER_CREATED)
            expect(record.fulfillmentMethod).toBe(ORDER.FULFILLMENT_METHOD.DELIVERY)
            expect(record.customerPoNumber).toMatch(/^TEST-PO-001-DID[0-9A-Z]{6}$/)
            expect(record.isCustomerEditAllowed).toBe(false)
            expect(typeof record.isFulfilled).toBe('boolean')

            expect(record.ProjectId).toBe(project1.id)
            expect(record.TruckId).toBe(truck.id)
            expect(record.CreatedByAccountId).toBe(customerAccount.id)

            expect(record.truckSize).toBe(truck.size)
            expect(record.truckMaxLoadTon).toBe(10)
            expect(record.truckBelowToleranceTon).toBe(1.5)
            expect(record.truckAboveToleranceTon).toBe(2)
            expect(record.truckCount).toBe(1)

            expect(record.deliveryStartDate).toBe('2026-01-26')
            expect(record.deliveryEndDate).toBe('2026-01-30')

            expect(record.Project).toBeDefined()
            expect(record.Project?.id).toBe(project1.id)
            expect(record.Project?.code).toBe(project1.code)
            expect(record.Project?.Customer).toBeDefined()
            expect(record.Project?.Customer?.id).toBe(customer.id)
            expect(record.Project?.Customer?.name).toBeDefined()
            expect(record.Project?.Customer?.company).toBeDefined()

            expect(record.permissions).toBeDefined()
            expect(record.permissions.canEdit).toBe(true)
            expect(record.permissions.canAllowCustomerEdit).toBe(false)
            expect(record.permissions.canCancel).toBe(true)
            expect(typeof record.permissions.canReview).toBe('boolean')
            expect(typeof record.permissions.canMarkOnDelivery).toBe('boolean')
            expect(typeof record.permissions.canMarkDelivered).toBe('boolean')
            expect(record.createdAt).toBeDefined()
        })
    })

    describe('Pagination & Filtering', () => {
        beforeEach(async () => {
            await cleanTablesAndReseed(
                'tb_order_status_log',
                'tb_order_item',
                'tb_order',
                'tb_notification'
            )
        })

        it('should paginate results correctly', async () => {
            await createOrder(project1.id, customerAccount.id, 'PO-001')
            await createOrder(project1.id, customerAccount.id, 'PO-002')
            await createOrder(project1.id, customerAccount.id, 'PO-003')

            const page1 = await listAsAdmin({ page: 1, pageSize: 2 })
            expect(page1.count).toBe(3)
            expect(page1.records.length).toBe(2)
            expect(page1.pageNum).toBe(2)

            const page2 = await listAsAdmin({ page: 2, pageSize: 2 })
            expect(page2.records.length).toBe(1)
        })

        it('should filter by status', async () => {
            await createOrder(project1.id, customerAccount.id)

            const result = await listAsAdmin({ status: ORDER.STATUS.ORDER_CREATED })
            expect(result.count).toBe(1)
            expect(result.records[0].status).toBe(ORDER.STATUS.ORDER_CREATED)

            const noResult = await listAsAdmin({ status: ORDER.STATUS.DELIVERED })
            expect(noResult.count).toBe(0)
        })

        it('should search by orderCode or customerPoNumber', async () => {
            await createOrder(project1.id, customerAccount.id, 'ABC-123')
            await createOrder(project1.id, customerAccount.id, 'XYZ-999')

            const result = await listAsAdmin({ search: 'ABC' })
            expect(result.count).toBe(1)
            expect(result.records[0].customerPoNumber).toMatch(/^ABC-123-DID[0-9A-Z]{6}$/)
        })

        it('should filter by ProjectId (admin only)', async () => {
            await createOrder(project1.id, customerAccount.id)
            await createOrder(project1.id, customerAccount.id)
            await createOrder(project2.id, customerAccount.id)

            const result = await listAsAdmin({ ProjectId: project1.id })
            expect(result.count).toBe(2)
            expect(result.records.every(record => record.ProjectId === project1.id)).toBe(true)
        })

        it('should filter by fulfillmentMethod', async () => {
            await createOrder(project1.id, customerAccount.id, 'PO-DEL-001')

            await createOrderUseCase.execute({
                projectId: project1.id,
                CreatedByAccountId: customerAccount.id,
                actorRole: 'Customer Creator',
                data: {
                    fulfillmentMethod: ORDER.FULFILLMENT_METHOD.SELF_COLLECTION,
                    deliveryStartDate: '2026-01-26',
                    deliveryEndDate: '2026-01-30',
                    shippingName: 'Self Pickup',
                    shippingCompany: 'PT Pickup',
                    shippingPhone: '08111111111',
                    shippingAddress: 'Warehouse Gate B',
                    postalCode: '12345',
                    customerPoBase: 'PO-SC-001',
                    items: [{ ProductMasterId: accessoryProduct.id, quantity: 2, displayOrder: 1 }],
                },
            })

            const result = await listAsAdmin({
                fulfillmentMethod: ORDER.FULFILLMENT_METHOD.SELF_COLLECTION,
            })

            expect(result.count).toBe(1)
            expect(result.records[0].fulfillmentMethod).toBe(ORDER.FULFILLMENT_METHOD.SELF_COLLECTION)
            expect(result.records[0].TruckId).toBeNull()
            expect(result.records[0].truckCount).toBeNull()
        })
    })

    describe('Name Filters & Sorting', () => {
        beforeAll(async () => {
            await cleanTablesAndReseed(
                'tb_order_status_log',
                'tb_order_item',
                'tb_order',
                'tb_notification'
            )

            await createOrder(project1.id, customerAccount.id, 'PO-ALPHA-001')
            await createOrder(project2.id, customerAccount.id, 'PO-BETA-001')
            await createOrder(project3.id, customerAccount2.id, 'PO-GAMMA-001')
        })

        it('should filter by projectName using partial match', async () => {
            const result = await listAsAdmin({ projectName: 'Gamma' })

            expect(result.count).toBe(1)
            expect(result.records).toHaveLength(1)
            expect(result.records[0].Project?.name).toBe('Project Gamma')
            expect(result.records[0].Project?.Customer?.company).toBe('ZZ Top Build')
        })

        it('should filter by companyName using partial match', async () => {
            const result = await listAsAdmin({ companyName: 'ZZ Top' })

            expect(result.count).toBe(1)
            expect(result.records).toHaveLength(1)
            expect(result.records[0].Project?.Customer?.company).toBe(companyName2)
            expect(result.records[0].Project?.name).toBe('Project Gamma')
        })

        it('should sort by projectName ascending', async () => {
            const result = await listAsAdmin({ sortBy: 'projectName', sortOrder: 'ASC' })

            expect(result.records.map(record => record.Project?.name)).toEqual([
                'Project Alpha',
                'Project Beta',
                'Project Gamma',
            ])
        })

        it('should sort by projectName descending', async () => {
            const result = await listAsAdmin({ sortBy: 'projectName', sortOrder: 'DESC' })

            expect(result.records.map(record => record.Project?.name)).toEqual([
                'Project Gamma',
                'Project Beta',
                'Project Alpha',
            ])
        })

        it('should sort by companyName ascending', async () => {
            const result = await listAsAdmin({ sortBy: 'companyName', sortOrder: 'ASC' })

            expect(result.records.map(record => record.Project?.Customer?.company)).toEqual([
                companyName1,
                companyName1,
                companyName2,
            ])
        })

        it('should sort by companyName descending', async () => {
            const result = await listAsAdmin({ sortBy: 'companyName', sortOrder: 'DESC' })

            expect(result.records.map(record => record.Project?.Customer?.company)).toEqual([
                companyName2,
                companyName1,
                companyName1,
            ])
        })

        it('should combine companyName filter with projectName sort', async () => {
            const result = await listAsAdmin({
                companyName: companyName1,
                sortBy: 'projectName',
                sortOrder: 'ASC',
            })

            expect(result.count).toBe(2)
            expect(result.records.map(record => record.Project?.name)).toEqual([
                'Project Alpha',
                'Project Beta',
            ])
        })

        it('should keep customer active project scope when projectName filter is provided', async () => {
            const result = await listAsCustomer({ projectName: 'Project' }, {
                activeProjectId: project1.id,
            })

            expect(result.count).toBe(1)
            expect(result.records[0].ProjectId).toBe(project1.id)
        })
    })

    describe('Permissions in Response', () => {
        beforeEach(async () => {
            await cleanTablesAndReseed(
                'tb_order_status_log',
                'tb_order_item',
                'tb_order',
                'tb_notification'
            )
        })

        it('should include permissions for each customer-owned editable order', async () => {
            await createOrder(project1.id, customerAccount.id)

            const result = await listAsCustomer()

            expect(result.records[0].permissions).toBeDefined()
            expect(result.records[0].permissions.canEdit).toBe(true)
            expect(result.records[0].permissions.canAllowCustomerEdit).toBe(false)
            expect(result.records[0].permissions.canCancel).toBe(false)
            expect(result.records[0].isCustomerEditAllowed).toBe(false)
            expect(typeof result.records[0].permissions.canReview).toBe('boolean')
            expect(typeof result.records[0].permissions.canMarkOnDelivery).toBe('boolean')
            expect(typeof result.records[0].permissions.canMarkDelivered).toBe('boolean')
        })

        it('should hide canEdit for another customer user on the same active project', async () => {
            await createOrder(project1.id, customerAccount.id)

            const result = await listAsCustomer({}, { userId: otherCustomerAccount.id })

            expect(result.records[0].permissions.canEdit).toBe(false)
            expect(result.records[0].permissions.canAllowCustomerEdit).toBe(false)
            expect(result.records[0].permissions.canCancel).toBe(false)
        })

        it('should expose canEdit for project-scoped external user on another creator order', async () => {
            await createOrder(project1.id, customerAccount.id)

            const result = await listAsCustomer(
                {},
                {
                    userId: projectEditorAccount.id,
                    roleId: projectEditorRoleId,
                }
            )

            expect(result.records[0].permissions.canEdit).toBe(true)
            expect(result.records[0].permissions.canAllowCustomerEdit).toBe(false)
            expect(result.records[0].permissions.canCancel).toBe(false)
        })

        it('should expose canAllowCustomerEdit for admin on confirmed order only when flag is inactive', async () => {
            const createdOrder = await createOrder(project1.id, customerAccount.id)
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    status: ORDER.STATUS.ORDER_CONFIRMED,
                    isCustomerEditAllowed: false,
                    customerEditAllowedByAccountId: null,
                },
                { where: { id: createdOrder.id } }
            )

            const result = await listAsAdmin()
            const target = result.records.find(record => record.id === createdOrder.id)

            expect(target).toBeDefined()
            expect(target?.permissions.canEdit).toBe(true)
            expect(target?.permissions.canAllowCustomerEdit).toBe(true)
            expect(target?.permissions.canCancel).toBe(true)
            expect(target?.isCustomerEditAllowed).toBe(false)
        })

        it('blocks customer editing while SO staging is processing', async () => {
            const { BcIntegrationOutbox } = DB_PRIMARY
            const { id: orderId } = await createOrder(project1.id, customerAccount.id)
            expect((await listAsCustomer()).records.find(record => record.id === orderId)?.permissions.canEdit).toBe(true)
            const outbox = await BcIntegrationOutbox.create({
                flowType: 'SO_STAGING', sourceType: 'ORDER', sourceId: String(orderId),
                idempotencyKey: `SO_STAGING:ORDER:${orderId}`, requestPayload: {}, status: 'PROCESSING',
            })
            try {
                const result = await listAsCustomer()
                expect(result.records.find(record => record.id === orderId)?.permissions.canEdit).toBe(false)
            } finally {
                await outbox.destroy()
            }
        })

        it('uses the latest outbox status instead of an older processing attempt', async () => {
            const { BcIntegrationOutbox } = DB_PRIMARY
            const { id: orderId } = await createOrder(project1.id, customerAccount.id)
            const where = { flowType: 'SO_STAGING' as const, sourceType: 'ORDER' as const, sourceId: String(orderId) }
            try {
                await BcIntegrationOutbox.create({
                    ...where, idempotencyKey: `SO_STAGING:ORDER:${orderId}:old`, requestPayload: {}, status: 'PROCESSING',
                })
                await BcIntegrationOutbox.create({
                    ...where, idempotencyKey: `SO_STAGING:ORDER:${orderId}:latest`, requestPayload: {}, status: 'SUCCESS',
                })
                const result = await listAsCustomer()
                expect(result.records.find(record => record.id === orderId)?.permissions.canEdit).toBe(true)
            } finally {
                await BcIntegrationOutbox.destroy({ where })
            }
        })

        it('blocks confirmed customer edit in list even with a saved allowance', async () => {
            const createdOrder = await createOrder(project1.id, customerAccount.id)
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    status: ORDER.STATUS.ORDER_CONFIRMED,
                    isCustomerEditAllowed: true,
                    customerEditAllowedByAccountId: adminAccount.id,
                },
                { where: { id: createdOrder.id } }
            )

            const result = await listAsCustomer()
            const target = result.records.find(record => record.id === createdOrder.id)

            expect(target).toBeDefined()
            expect(target?.permissions.canEdit).toBe(false)
            expect(target?.permissions.canAllowCustomerEdit).toBe(false)
            expect(target?.permissions.canCancel).toBe(false)
            expect(target?.isCustomerEditAllowed).toBe(true)
        })

        it('should hide admin canAllowCustomerEdit when confirmed order is already unlocked', async () => {
            const createdOrder = await createOrder(project1.id, customerAccount.id)
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    status: ORDER.STATUS.ORDER_CONFIRMED,
                    isCustomerEditAllowed: true,
                    customerEditAllowedByAccountId: adminAccount.id,
                },
                { where: { id: createdOrder.id } }
            )

            const result = await listAsAdmin()
            const target = result.records.find(record => record.id === createdOrder.id)

            expect(target).toBeDefined()
            expect(target?.permissions.canEdit).toBe(true)
            expect(target?.permissions.canAllowCustomerEdit).toBe(false)
            expect(target?.permissions.canCancel).toBe(true)
            expect(target?.isCustomerEditAllowed).toBe(true)
        })

        it('should disable actions and hide canCancel after order is cancelled', async () => {
            const createdOrder = await createOrder(project1.id, customerAccount.id)
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    status: ORDER.STATUS.ORDER_CANCELLED,
                    isCustomerEditAllowed: false,
                    customerEditAllowedByAccountId: null,
                },
                { where: { id: createdOrder.id } }
            )

            const adminResult = await listAsAdmin()
            const customerResult = await listAsCustomer()
            const adminTarget = adminResult.records.find(record => record.id === createdOrder.id)
            const customerTarget = customerResult.records.find(record => record.id === createdOrder.id)

            expect(adminTarget?.permissions.canEdit).toBe(false)
            expect(adminTarget?.permissions.canAllowCustomerEdit).toBe(false)
            expect(adminTarget?.permissions.canReview).toBe(false)
            expect(adminTarget?.permissions.canCancel).toBe(false)

            expect(customerTarget?.permissions.canEdit).toBe(false)
            expect(customerTarget?.permissions.canAllowCustomerEdit).toBe(false)
            expect(customerTarget?.permissions.canReview).toBe(false)
            expect(customerTarget?.permissions.canCancel).toBe(false)
        })
    })
})
