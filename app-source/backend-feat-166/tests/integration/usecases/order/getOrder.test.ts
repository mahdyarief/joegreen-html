/**
 * GetOrder Integration Tests
 * Tests for getting single order with access control and related data
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'
import { getOrderUseCase } from '../../../../src/usecases/order/GetOrderUseCase'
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
    assignProductsToProject,
    enableSelfCollectionForProjectProducts,
    ensureProjectBsoMappingsForOrderItems,
    ROLE_ID,
} from '../../../fixtures'
import { ORDER } from '../../../../src/constants/AppConstants'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { assignPermissionToRole, createTestRole } from '../../../fixtures/rbac'

describe('GetOrder', () => {
    let customer: { id: string; registrationNumber: string; businessRegistrationNumber: string }
    let project1: { id: string }
    let project2: { id: string }
    let customerAccount: { id: string }
    let otherCustomerAccount: { id: string }
    let projectEditorAccount: { id: string }
    let projectEditorRoleId: string
    let adminAccount: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let accessoryProduct: { id: string }
    let order1: { id: number; orderCode: string }
    let order2: { id: number; orderCode: string }
    let effects: ReturnType<typeof trackBackgroundEffects>

    beforeEach(async () => {
        // Reuse the two baseline orders, but reset fields mutated by permission cases.
        await (global as any).DB_PRIMARY.Order.update({
            status: ORDER.STATUS.ORDER_CREATED, rejectNote: null,
            isCustomerEditAllowed: false, customerEditAllowedByAccountId: null,
            orderCreationMode: null, deliveryPeriod: null,
        }, { where: { id: [order1.id, order2.id] } })
    })
    afterEach(async () => { await effects?.drain() })
    afterAll(() => effects?.restore())

    const getAsAdmin = (orderId: string | number) =>
        getOrderUseCase.execute({
            orderId,
            roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id,
        })

    const getAsCustomer = (
        orderId: string | number,
        overrides: {
            userId?: string
            roleId?: string
            customerId?: string
            activeProjectId?: string
        } = {}
    ) =>
        getOrderUseCase.execute({
            orderId,
            roleId: overrides.roleId ?? ROLE_ID.CUSTOMER_CREATOR,
            userId: overrides.userId ?? customerAccount.id,
            customerId: overrides.customerId ?? customer.id,
            activeProjectId: overrides.activeProjectId ?? project1.id,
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

        customer = {
            ...(await createTestCustomer()),
            businessRegistrationNumber: '202401234H',
        }
        await (global as any).DB_PRIMARY.Customer.update(
            { businessRegistrationNumber: customer.businessRegistrationNumber },
            { where: { id: customer.id } }
        )
        project1 = await createTestProject(customer.id, { name: 'Project Alpha' })
        project2 = await createTestProject(customer.id, { name: 'Project Beta' })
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
        adminAccount = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
            fullName: 'Test Admin',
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
        await enableSelfCollectionForProjectProducts(project1.id, [accessoryProduct.id])
        await enableSelfCollectionForProjectProducts(project2.id, [accessoryProduct.id])
        await ensureProjectBsoMappingsForOrderItems(project1.id, [
            { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
            { ProductMasterId: panelProduct.id, lengthMm: 3200, quantity: 1, displayOrder: 2 },
            { ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 3 },
        ])
        await ensureProjectBsoMappingsForOrderItems(project2.id, [
            { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
            { ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 2 },
        ])

        order1 = (
            await createTestOrder(
                {
                    projectId: project1.id,
                    accountId: customerAccount.id,
                    truckId: truck.id,
                    panelProductId: panelProduct.id,
                },
                { customerPoNumber: 'PO-P1' }
            )
        )[0]
        order2 = (
            await createTestOrder(
                {
                    projectId: project2.id,
                    accountId: customerAccount.id,
                    truckId: truck.id,
                    panelProductId: panelProduct.id,
                },
                { customerPoNumber: 'PO-P2' }
            )
        )[0]
        await effects.drain()
    })

    describe('Happy Path', () => {
        it.each([
            { orderCreationMode: null, deliveryPeriod: null },
            { orderCreationMode: 'REPEAT', deliveryPeriod: 'WEEK' },
            { orderCreationMode: 'SPLIT', deliveryPeriod: 'MONTH' },
        ])('returns nullable metadata to both authorized audiences: %j', async (metadata) => {
            await (global as any).DB_PRIMARY.Order.update(metadata, { where: { id: order1.id } })
            for (const read of [getAsAdmin, getAsCustomer]) {
                const result = await read(order1.id)
                expect(result).toHaveProperty('orderCreationMode', metadata.orderCreationMode)
                expect(result).toHaveProperty('deliveryPeriod', metadata.deliveryPeriod)
            }
        })

        it('should return order with all related data for admin', async () => {
            const result = await getAsAdmin(String(order1.id))

            expect(result.id).toBe(order1.id)
            expect(result.orderCode).toBe(order1.orderCode)
            expect(result.status).toBe(ORDER.STATUS.ORDER_CREATED)
            expect(result.fulfillmentMethod).toBe(ORDER.FULFILLMENT_METHOD.DELIVERY)
            expect(result.truckSize).toBe('MEDIUM')
            expect(Number(result.truckMaxLoadTon)).toBe(10)
            expect(Number(result.truckBelowToleranceTon)).toBe(1.5)
            expect(Number(result.truckAboveToleranceTon)).toBe(2)
            expect(result.rejectNote).toBeNull()
            expect(result.isCustomerEditAllowed).toBe(false)
            expect(typeof (result as any).isFulfilled).toBe('boolean')
            expect((result as any).truckCount).toBe(1)

            expect(result.Items).toBeDefined()
            expect(result.Items.length).toBeGreaterThan(0)
            expect(result.Items[0].snapProductCode).toBeDefined()
            expect(result.Items[0].ProductMaster).toBeDefined()
            expect(result.Items[0].ProductMaster.name).toBeDefined()
            expect(result.Items[0].ProductMaster).toHaveProperty('ImageUpload')
            if (result.Items[0].ProductMaster.ImageUpload) {
                expect(result.Items[0].ProductMaster.ImageUpload.url).toBeDefined()
            }

            expect(result.CreatedByAccount).toBeDefined()
            expect(result.CreatedByAccount.id).toBe(customerAccount.id)
            expect(result.Project).toBeDefined()
            expect(result.Project.id).toBe(project1.id)
            expect(result.Project.Customer).toBeDefined()
            expect(result.Project.Customer.registrationNumber).toBe(customer.registrationNumber)
            expect(result.Project.Customer.businessRegistrationNumber).toBe(customer.businessRegistrationNumber)

            expect(result.permissions).toBeDefined()
            expect(result.permissions.canEdit).toBe(true)
            expect(result.permissions.canAllowCustomerEdit).toBe(false)
            expect(result.permissions.canCancel).toBe(true)
            expect(typeof result.permissions.canReview).toBe('boolean')
            expect(typeof result.permissions.canMarkOnDelivery).toBe('boolean')
            expect(typeof result.permissions.canMarkDelivered).toBe('boolean')
        })

        it('should return rejectNote when order is rejected', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                { status: ORDER.STATUS.ORDER_REJECTED_BY_ADMIN, rejectNote: 'Not implemented' },
                { where: { id: order1.id } }
            )

            const result = await getAsAdmin(String(order1.id))

            expect(result.status).toBe(ORDER.STATUS.ORDER_REJECTED_BY_ADMIN)
            expect(result.rejectNote).toBe('Not implemented')
        })

        it('should return null truck + shipping fields for SELF_COLLECTION order', async () => {
            const selfCollectionOrder = (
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
                        customerPoBase: 'PO-SC-GET-001',
                        items: [{ ProductMasterId: accessoryProduct.id, quantity: 2, displayOrder: 1 }],
                    },
                })
            ).orders[0]

            const result = await getAsAdmin(String(selfCollectionOrder.id))

            expect(result.fulfillmentMethod).toBe(ORDER.FULFILLMENT_METHOD.SELF_COLLECTION)
            expect(result.orderCreationMode).toBeNull()
            expect(result.deliveryPeriod).toBeNull()
            expect(result.TruckId).toBeNull()
            expect(result.truckCount).toBeNull()
            expect(result.truckSize).toBeNull()
            expect(result.truckMaxLoadTon).toBeNull()
            expect(result.truckBelowToleranceTon).toBeNull()
            expect(result.truckAboveToleranceTon).toBeNull()
            expect(result.lorryCrane).toBeNull()
            expect(result.shippingName).toBeNull()
            expect(result.shippingCompany).toBeNull()
            expect(result.shippingPhone).toBeNull()
            expect(result.shippingAddress).toBeNull()
            expect(result.postalCode).toBeNull()
            expect(result.shippingOtherDetails).toBeNull()
        })

        it('should return items sorted by displayOrder ascending', async () => {
            const created = (
                await createOrderUseCase.execute({
                    projectId: project1.id,
                    CreatedByAccountId: customerAccount.id,
                    actorRole: 'Customer Creator',
                    data: {
                        fulfillmentMethod: ORDER.FULFILLMENT_METHOD.DELIVERY,
                        TruckId: truck.id,
                        truckCount: 1,
                        lorryCrane: false,
                        deliveryStartDate: '2026-01-26',
                        deliveryEndDate: '2026-01-30',
                        shippingName: 'John Doe',
                        shippingCompany: 'Test Company',
                        shippingPhone: '08123456789',
                        shippingAddress: 'Jl. Test No. 123',
                        postalCode: '12345',
                        customerPoBase: 'PO-ORDERING-001',
                        items: [
                            { ProductMasterId: panelProduct.id, lengthMm: 3200, quantity: 1, displayOrder: 2 },
                            { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
                        ],
                    },
                })
            ).orders[0]

            const result = await getAsAdmin(String(created.id))

            expect(result.Items.map((item: any) => item.displayOrder)).toEqual([1, 2])
            expect(result.Items[0].lengthMm).toBe(3000)
            expect(result.Items[1].lengthMm).toBe(3200)
        })
    })

    describe('Permissions', () => {
        it('should allow customer creator to see canEdit on own editable order', async () => {
            const result = await getAsCustomer(String(order1.id))

            expect(result.permissions.canEdit).toBe(true)
            expect(result.permissions.canAllowCustomerEdit).toBe(false)
            expect(result.permissions.canCancel).toBe(false)
            expect(result.isCustomerEditAllowed).toBe(false)
        })

        it('should hide canEdit for another customer user on the same project', async () => {
            const result = await getAsCustomer(String(order1.id), {
                userId: otherCustomerAccount.id,
            })

            expect(result.permissions.canEdit).toBe(false)
            expect(result.permissions.canAllowCustomerEdit).toBe(false)
            expect(result.permissions.canCancel).toBe(false)
        })

        it('should expose canEdit for project-scoped external user on another creator order', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    status: ORDER.STATUS.ORDER_CREATED,
                    isCustomerEditAllowed: false,
                    customerEditAllowedByAccountId: null,
                },
                { where: { id: order1.id } }
            )

            const result = await getAsCustomer(String(order1.id), {
                userId: projectEditorAccount.id,
                roleId: projectEditorRoleId,
            })

            expect(result.permissions.canEdit).toBe(true)
            expect(result.permissions.canAllowCustomerEdit).toBe(false)
            expect(result.permissions.canCancel).toBe(false)
        })

        it('should allow admin to see canAllowCustomerEdit on confirmed order when flag is inactive', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    status: ORDER.STATUS.ORDER_CONFIRMED,
                    isCustomerEditAllowed: false,
                    customerEditAllowedByAccountId: null,
                },
                { where: { id: order1.id } }
            )

            const result = await getAsAdmin(String(order1.id))

            expect(result.permissions.canEdit).toBe(true)
            expect(result.permissions.canAllowCustomerEdit).toBe(true)
            expect(result.permissions.canCancel).toBe(true)
            expect(result.isCustomerEditAllowed).toBe(false)
        })

        it('blocks confirmed customer edit with a saved allowance', async () => {
            await DB_PRIMARY.OrderItem.update(
                { qtyProductionPlanned: 1 },
                { where: { OrderId: order1.id } }
            )
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    status: ORDER.STATUS.ORDER_CONFIRMED,
                    isCustomerEditAllowed: true,
                    customerEditAllowedByAccountId: adminAccount.id,
                },
                { where: { id: order1.id } }
            )

            const result = await getAsCustomer(String(order1.id))

            expect(result.permissions.canEdit).toBe(false)
            expect(result.permissions.canAllowCustomerEdit).toBe(false)
            expect(result.permissions.canCancel).toBe(false)
            expect(result.isCustomerEditAllowed).toBe(true)
            expect(result.Items).not.toHaveLength(0)
            for (const item of result.Items) {
                expect(item).not.toHaveProperty('qtyProductionPlanned')
                expect(item).not.toHaveProperty('qtyRemainingToPlan')
            }
        })

        it('should hide canAllowCustomerEdit when confirmed order is already unlocked', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    status: ORDER.STATUS.ORDER_CONFIRMED,
                    isCustomerEditAllowed: true,
                    customerEditAllowedByAccountId: adminAccount.id,
                },
                { where: { id: order1.id } }
            )

            const result = await getAsAdmin(String(order1.id))

            expect(result.permissions.canEdit).toBe(true)
            expect(result.permissions.canAllowCustomerEdit).toBe(false)
            expect(result.permissions.canCancel).toBe(true)
            expect(result.isCustomerEditAllowed).toBe(true)
        })

        it('should disable edit/review/allow actions and keep canCancel false after order is cancelled', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    status: ORDER.STATUS.ORDER_CANCELLED,
                    isCustomerEditAllowed: false,
                    customerEditAllowedByAccountId: null,
                },
                { where: { id: order1.id } }
            )

            const adminResult = await getAsAdmin(String(order1.id))
            const customerResult = await getAsCustomer(String(order1.id))

            expect(adminResult.permissions.canEdit).toBe(false)
            expect(adminResult.permissions.canAllowCustomerEdit).toBe(false)
            expect(adminResult.permissions.canReview).toBe(false)
            expect(adminResult.permissions.canCancel).toBe(false)

            expect(customerResult.permissions.canEdit).toBe(false)
            expect(customerResult.permissions.canAllowCustomerEdit).toBe(false)
            expect(customerResult.permissions.canReview).toBe(false)
            expect(customerResult.permissions.canCancel).toBe(false)
        })
    })

    describe('Access Control', () => {
        it('should allow customer to get order from their active project', async () => {
            const result = await getAsCustomer(String(order1.id), {
                activeProjectId: project1.id,
            })

            expect(result.id).toBe(order1.id)
        })

        it('should deny customer access to order from different project', async () => {
            await expect(
                getAsCustomer(String(order2.id), {
                    activeProjectId: project1.id,
                })
            ).rejects.toThrow()
        })

        it('should allow admin to get any order', async () => {
            const result1 = await getAsAdmin(String(order1.id))
            expect(result1.id).toBe(order1.id)

            const result2 = await getAsAdmin(String(order2.id))
            expect(result2.id).toBe(order2.id)
        })
    })

    describe('Error Handling', () => {
        it('should throw when order not found', async () => {
            await expect(getAsAdmin(99999)).rejects.toThrow()
        })

        it('should throw for invalid orderId format', async () => {
            await expect(getAsAdmin('invalid-id')).rejects.toThrow()
        })
    })
})
