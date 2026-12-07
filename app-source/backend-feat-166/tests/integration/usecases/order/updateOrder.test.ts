/**
 * UpdateOrder Integration Tests
 * Tests for updating orders with permission, validation, and revision flow
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, it, expect, vi } from 'vitest'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'
import { updateOrderUseCase } from '../../../../src/usecases/order/UpdateOrderUseCase'
import { langHelper } from '../../../../src/helpers/LangHelper'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    createTestPanelProduct,
    createTestAccessoryProduct,
    createTestTruck,
    createTestOrder,
    clearOrderTestState,
    createTestItem,
    createTestSystemSetting,
    createTestDeliveryBlackout,
    assignProductsToProject,
    ensureProjectBsoMappingsForOrderItems,
    enableSelfCollectionForProjectProducts,
    ROLE_ID,
} from '../../../fixtures'
import { ORDER, ORDER_REPLACEMENT_CLAIM } from '../../../../src/constants/AppConstants'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { createOrderReplacementClaimUseCase } from '../../../../src/usecases/orderReplacementClaim/CreateOrderReplacementClaimUseCase'
import { assignPermissionToRole, createTestRole } from '../../../fixtures/rbac'
import {
    getOrderActionNote,
    getOrderTransitionNote,
    ORDER_ACTION_LOG,
    ORDER_TRANSITION_NOTE,
} from '../../../../src/usecases/orderStatusLog/helpers/OrderStatusLogHelper'
import { ORDER_CHANGE_LOG_CHANGE_TYPE } from '../../../../src/types/OrderChangeLog'
import { mockEmailService } from '../../../mocks/MockEmailService'

describe('UpdateOrder', () => {
    let customer: { id: string }
    let project: { id: string }
    let customerAccount: { id: string }
    let adminAccount: { id: string }
    let otherAccount: { id: string }
    let approverAccount: { id: string }
    let projectEditorAccount: { id: string }
    let projectEditorRoleId: string
    let creatorEmail: string
    let approverEmail: string
    let truck: { id: string; size: string }
    let truck2: { id: string; size: string }
    let panelProduct: { id: string }
    let accessoryProduct: { id: string }
    let createdOrder: { id: number; orderCode: string }
    let effects: ReturnType<typeof trackBackgroundEffects>
    const truckTolerances = { belowToleranceTon: 1, aboveToleranceTon: 2 }

    type OrderItemInput = {
        ProductMasterId: string
        lengthMm?: number | null
        quantity: number
        displayOrder: number
    }

    type UpdateOrderInput = {
        fulfillmentMethod: 'DELIVERY' | 'SELF_COLLECTION'
        TruckId: string | null
        truckCount: number | null
        lorryCrane: boolean | null
        deliveryStartDate: string
        deliveryEndDate: string
        shippingName: string | null
        shippingCompany: string | null
        shippingPhone: string | null
        shippingAddress: string | null
        postalCode: string | null
        shippingOtherDetails?: string | null
        customerPoBase?: string | null
        items: OrderItemInput[]
        isRevisionSubmit: boolean
    }

    const createOrder = async (customerPoBase?: string) => {
        const orders = await createTestOrder(
            {
                projectId: project.id,
                accountId: customerAccount.id,
                truckId: truck.id,
                panelProductId: panelProduct.id,
            },
            { customerPoBase }
        )
        return orders[0]
    }

    const executeAsCustomer = async (params: {
        orderId?: number
        userId?: string
        roleId?: string
        customerId?: string
        activeProjectId?: string
        actorRole?: string
        data?: UpdateOrderInput
    }) => {
        const data = params.data ?? validUpdateData()
        await ensureProjectBsoMappingsForOrderItems(project.id, data.items)

        return updateOrderUseCase.execute({
            orderId: params.orderId ?? createdOrder.id,
            roleId: params.roleId ?? ROLE_ID.CUSTOMER_CREATOR,
            userId: params.userId ?? customerAccount.id,
            actorRole: params.actorRole ?? 'Customer Creator',
            customerId: params.customerId ?? customer.id,
            activeProjectId: params.activeProjectId ?? project.id,
            data,
        })
    }

    const executeAsAdmin = async (params: {
        orderId?: number
        roleId?: string
        userId?: string
        actorRole?: string
        data?: UpdateOrderInput
    }) => {
        const data = params.data ?? validUpdateData()
        await ensureProjectBsoMappingsForOrderItems(project.id, data.items)

        return updateOrderUseCase.execute({
            orderId: params.orderId ?? createdOrder.id,
            roleId: params.roleId ?? ROLE_ID.ADMIN,
            userId: params.userId ?? adminAccount.id,
            actorRole: params.actorRole ?? 'Admin',
            data,
        })
    }

    const validUpdateData = (): UpdateOrderInput => ({
        fulfillmentMethod: ORDER.FULFILLMENT_METHOD.DELIVERY,
        TruckId: truck.id,
        truckCount: 1,
        lorryCrane: true,
        deliveryStartDate: '2026-01-27',
        deliveryEndDate: '2026-01-31',
        shippingName: 'Updated Name',
        shippingCompany: 'Updated Company',
        shippingPhone: '08222222222',
        shippingAddress: 'Updated Address',
        postalCode: '22222',
        customerPoBase: 'PO-UPDATED',
        items: [{ ProductMasterId: panelProduct.id, lengthMm: 4000, quantity: 3, displayOrder: 1 }],
        isRevisionSubmit: false,
    })

    const waitForEmailCalls = async (count: number) => {
        await vi.waitFor(() => {
            expect(mockEmailService.sendTemplate).toHaveBeenCalledTimes(count)
        })
    }

    const waitForEmailTemplate = async (templateKey: string) => {
        await vi.waitFor(() => {
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                templateKey,
                expect.any(Object)
            )
        })
    }

    const updateDataWithExistingSchedule = async (): Promise<UpdateOrderInput> => {
        const { Order } = (global as any).DB_PRIMARY
        const order = await Order.findByPk(createdOrder.id)

        return {
            ...validUpdateData(),
            deliveryStartDate: order.deliveryStartDate,
            deliveryEndDate: order.deliveryEndDate,
        }
    }

    const getOrderItems = async () => {
        const { OrderItem } = (global as any).DB_PRIMARY
        return OrderItem.findAll({
            where: { OrderId: createdOrder.id },
            order: [['displayOrder', 'ASC']],
        })
    }

    const getLatestOrderChangeLog = async () => {
        const { OrderChangeLog } = (global as any).DB_PRIMARY
        return OrderChangeLog.findOne({
            where: { OrderId: createdOrder.id },
            order: [['id', 'DESC']],
        })
    }

    const createSubmittedClaimForItem = async (orderItemId: string) =>
        createOrderReplacementClaimUseCase.execute({
            data: {
                OrderId: createdOrder.id,
                type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                items: [
                    {
                        OrderItemId: orderItemId,
                        claimQty: 1,
                        displayOrder: 1,
                        reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CRACK_BROKEN_PANEL,
                    },
                ],
            },
            CreatedByAccountId: customerAccount.id,
            customerId: customer.id,
            activeProjectId: project.id,
        })

    const toSelfCollectionUpdate = (
        data: UpdateOrderInput,
        items: OrderItemInput[]
    ): UpdateOrderInput => ({
        ...data,
        fulfillmentMethod: ORDER.FULFILLMENT_METHOD.SELF_COLLECTION,
        TruckId: null,
        truckCount: null,
        lorryCrane: null,
        shippingName: null,
        shippingCompany: null,
        shippingPhone: null,
        shippingAddress: null,
        postalCode: null,
        shippingOtherDetails: null,
        items,
    })

    beforeAll(async () => {
        effects = trackBackgroundEffects()
        await cleanTablesAndReseed(
            'tb_order_change_log',
            'tb_bc_so_staging_entry_logs',
            'tb_bc_integration_outbox',
            'tb_notification',
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_item',
            'tb_delivery_blackout',
            'tb_system_setting',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_truck',
            'tb_product_master',
            'tb_sequence'
        )

        await createTestSystemSetting({
            key: 'delivery.leadTimeDays',
            value: '7',
            valueType: 'INT',
            status: 'ACTIVE',
        })
        await createTestSystemSetting({
            key: 'delivery.blackoutValidationEnabled',
            value: 'true',
            valueType: 'BOOL',
            status: 'ACTIVE',
        })

        customer = await createTestCustomer()
        project = await createTestProject(customer.id)
        creatorEmail = `creator-${Date.now()}@example.com`
        customerAccount = await createTestCustomerAccount(customer.id, {
            email: creatorEmail,
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id],
        })
        adminAccount = await createTestInternalAccount({
            RoleId: ROLE_ID.ADMIN,
            fullName: 'Test Admin',
        })
        otherAccount = await createTestCustomerAccount(customer.id, {
            email: `other-${Date.now()}@example.com`,
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id],
        })
        approverEmail = `approver-${Math.random().toString(36).slice(2, 10)}@example.com`
        approverAccount = await createTestCustomerAccount(customer.id, {
            email: approverEmail,
            RoleId: ROLE_ID.CUSTOMER_APPROVER,
            ProjectIds: [project.id],
        })
        const projectEditorSuffix = Math.random().toString(36).slice(2, 10)
        const projectEditorRole = await createTestRole({
            name: `Order Project Editor ${projectEditorSuffix}`,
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
            email: `project-editor-${projectEditorSuffix}@example.com`,
            RoleId: projectEditorRoleId,
            ProjectIds: [project.id],
        })

        truck = await createTestTruck({
            maxLoadTon: 10,
            ...truckTolerances,
        })
        truck2 = await createTestTruck({
            maxLoadTon: 15,
            belowToleranceTon: 2,
            aboveToleranceTon: 3,
        })
        panelProduct = await createTestPanelProduct({ dryWeightPerM2: 44.2, widthMm: 600 })
        accessoryProduct = await createTestAccessoryProduct({ unitWeightKg: 0.5 })

        await assignProductsToProject(project.id, [panelProduct.id, accessoryProduct.id])
        await enableSelfCollectionForProjectProducts(project.id, [accessoryProduct.id])
    })

    beforeEach(async () => {
        await clearOrderTestState([project.id])
        createdOrder = await createOrder('PO-ORIGINAL')
        await waitForEmailCalls(1)
        mockEmailService.sendTemplate.mockClear()
    })

    afterEach(async () => {
        await effects?.drain()
        if (truck) await (global as any).DB_PRIMARY.Truck.update(truckTolerances, { where: { id: truck.id } })
    })
    afterAll(() => effects?.restore())

    describe('Delivery metadata reconciliation', () => {
        it.each(['COMBINE', 'REPEAT', 'SPLIT'])('preserves %s metadata without replaying quantities or creating siblings', async (orderCreationMode) => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update({ orderCreationMode, deliveryPeriod: 'WEEK' }, { where: { id: createdOrder.id } })
            const count = await Order.count()
            await executeAsCustomer({ data: {
                ...validUpdateData(), truckCount: 3, deliveryEndDate: '2026-02-02',
            } })
            const saved = await Order.findByPk(createdOrder.id)
            expect(saved.orderCreationMode).toBe(orderCreationMode)
            expect(saved.deliveryPeriod).toBe('WEEK')
            expect(saved.truckCount).toBe(3)
            expect(await Order.count()).toBe(count)
            const items = await getOrderItems()
            expect(items).toHaveLength(1)
            expect(Number(items[0].quantity)).toBe(3)
        })

        it('clears a mismatching period while preserving Repeat as descriptive metadata', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update({ orderCreationMode: 'REPEAT', deliveryPeriod: 'WEEK' }, { where: { id: createdOrder.id } })
            await executeAsCustomer({ data: validUpdateData() })
            const saved = await Order.findByPk(createdOrder.id)
            expect(saved.orderCreationMode).toBe('REPEAT')
            expect(saved.deliveryPeriod).toBeNull()
        })

        it('does not infer period or mode for legacy null metadata', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update({ orderCreationMode: null, deliveryPeriod: null }, { where: { id: createdOrder.id } })
            const data = validUpdateData()
            data.deliveryEndDate = data.deliveryStartDate
            await executeAsCustomer({ data })
            const saved = await Order.findByPk(createdOrder.id)
            expect(saved.orderCreationMode).toBeNull()
            expect(saved.deliveryPeriod).toBeNull()
        })

        it('rolls back metadata reconciliation when item persistence fails', async () => {
            const { Order, OrderItem } = (global as any).DB_PRIMARY
            await Order.update({ orderCreationMode: 'REPEAT', deliveryPeriod: 'WEEK' }, { where: { id: createdOrder.id } })
            const spy = vi.spyOn(OrderItem, 'bulkCreate').mockRejectedValueOnce(new Error('Injected item failure'))
            try {
                await expect(executeAsCustomer({ data: validUpdateData() })).rejects.toThrow('Injected item failure')
            } finally {
                spy.mockRestore()
            }
            const saved = await Order.findByPk(createdOrder.id)
            expect(saved.orderCreationMode).toBe('REPEAT')
            expect(saved.deliveryPeriod).toBe('WEEK')
            const items = await getOrderItems()
            expect(items).toHaveLength(1)
            expect(Number(items[0].lengthMm)).toBe(3000)
            expect(Number(items[0].quantity)).toBe(5)
        })

        it('clears incompatible period without revalidating an unchanged historical schedule', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update({
                orderCreationMode: 'REPEAT', deliveryPeriod: 'WEEK',
                deliveryStartDate: '2025-01-01', deliveryEndDate: '2025-01-02',
            }, { where: { id: createdOrder.id } })
            await executeAsCustomer({ data: await updateDataWithExistingSchedule() })
            const saved = await Order.findByPk(createdOrder.id)
            expect(saved.deliveryPeriod).toBeNull()
            expect(saved.orderCreationMode).toBe('REPEAT')
        })

        it('clears metadata on Self Collection and does not restore it on return to Delivery', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update({ orderCreationMode: 'REPEAT', deliveryPeriod: 'MONTH' }, { where: { id: createdOrder.id } })
            await executeAsCustomer({ data: toSelfCollectionUpdate(validUpdateData(), [
                { ProductMasterId: accessoryProduct.id, quantity: 8, displayOrder: 1 },
            ]) })
            const collected = await Order.findByPk(createdOrder.id)
            expect(collected.orderCreationMode).toBeNull()
            expect(collected.deliveryPeriod).toBeNull()
            expect(collected.truckCount).toBeNull()
            await executeAsCustomer({ data: validUpdateData() })
            const saved = await Order.findByPk(createdOrder.id)
            expect(saved.orderCreationMode).toBeNull()
            expect(saved.deliveryPeriod).toBeNull()
            expect(saved.truckCount).toBe(1)
        })

        it.each([
            { orderCreationMode: 'REPEAT' },
            { deliveryPeriod: 'DAY' },
            { deliveryPeriod: null },
        ])('rejects client metadata on edit: %j', async (metadata) => {
            await expect(executeAsCustomer({ data: { ...validUpdateData(), ...metadata } }))
                .rejects.toMatchObject({ num: 422 })
        })

        it('does not mutate metadata when ownership validation rejects the edit', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update({ orderCreationMode: 'REPEAT', deliveryPeriod: 'MONTH' }, { where: { id: createdOrder.id } })
            await expect(executeAsCustomer({ userId: otherAccount.id })).rejects.toThrow()
            const saved = await Order.findByPk(createdOrder.id)
            expect(saved.orderCreationMode).toBe('REPEAT')
            expect(saved.deliveryPeriod).toBe('MONTH')
        })

        it('does not clear metadata when historical BC staging blocks a fulfillment switch', async () => {
            const { Order, BcIntegrationOutbox } = (global as any).DB_PRIMARY
            await Order.update({ orderCreationMode: 'REPEAT', deliveryPeriod: 'MONTH' }, { where: { id: createdOrder.id } })
            const outbox = await BcIntegrationOutbox.create({
                flowType: 'SO_STAGING', sourceType: 'ORDER', sourceId: String(createdOrder.id),
                idempotencyKey: `SO_STAGING:ORDER:${createdOrder.id}`, requestPayload: {}, status: 'FAILED',
            })
            try {
                await expect(executeAsAdmin({ data: toSelfCollectionUpdate(validUpdateData(), [
                    { ProductMasterId: accessoryProduct.id, quantity: 8, displayOrder: 1 },
                ]) })).rejects.toMatchObject({ num: 400 })
                const saved = await Order.findByPk(createdOrder.id)
                expect(saved.fulfillmentMethod).toBe('DELIVERY')
                expect(saved.orderCreationMode).toBe('REPEAT')
                expect(saved.deliveryPeriod).toBe('MONTH')
            } finally {
                await BcIntegrationOutbox.destroy({ where: { id: outbox.id } })
            }
        })
    })

    describe('Flexible panel lengths', () => {
        /**
         * Use the real update flow without the older fixture wrapper that pre-seeds
         * every submitted mapping; otherwise an unmapped-save regression would be hidden.
         */
        const saveWithoutMappingSync = (data: UpdateOrderInput) => updateOrderUseCase.execute({
            orderId: createdOrder.id, roleId: ROLE_ID.ADMIN,
            userId: adminAccount.id, actorRole: 'Admin', data,
        })

        it('changes to a valid unmapped length without a mapping query or stale line references', async () => {
            const { OrderItem, ProjectBsoLineProduct, sequelize } = (global as any).DB_PRIMARY
            const [before] = await getOrderItems()
            const mapping = await ProjectBsoLineProduct.findOne({ where: {
                ProjectId: project.id, ProductMasterId: panelProduct.id, lengthMm: 3000,
            } })
            await before.update({
                BcBlanketSalesOrderLineId: mapping.BcBlanketSalesOrderLineId,
                bcBlanketOrderNo: mapping.bcBlanketOrderNo,
                bcBlanketOrderLineNo: mapping.bcBlanketOrderLineNo,
                bcBlanketOrderLineItemNo: mapping.bcBlanketOrderLineItemNo,
            })
            expect(await ProjectBsoLineProduct.count({ where: {
                ProjectId: project.id, ProductMasterId: panelProduct.id, lengthMm: 4100, isActiveFromBc: true,
            } })).toBe(0)
            const data = validUpdateData()
            data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 4100, quantity: 3, displayOrder: 1 }]
            const querySpy = vi.spyOn(sequelize, 'query')
            try {
                await saveWithoutMappingSync(data)
                const [saved] = await getOrderItems()
                expect(saved.id).not.toBe(before.id)
                expect(saved.lengthMm).toBe(4100)
                expect(saved.BcBlanketSalesOrderLineId).toBeNull()
                expect(saved.bcBlanketOrderNo).toBeNull()
                expect(saved.bcBlanketOrderLineNo).toBeNull()
                expect(saved.bcBlanketOrderLineItemNo).toBeNull()
                expect(await OrderItem.findByPk(before.id)).toBeNull()
                expect(querySpy.mock.calls.some(([sql]: any[]) => typeof sql === 'string' && sql.includes('tb_project_bso_line_product'))).toBe(false)
            } finally {
                querySpy.mockRestore()
            }
        })

        it.each([null, 'FAILED', 'SUCCESS', 'CANCELLED'])('preserves legacy length and references for a header edit with history=%s', async (status) => {
            // Product rules change after the order exists; no client bypass flag is supplied.
            const { ProductMaster, BcIntegrationOutbox, ProjectBsoLineProduct } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(panelProduct.id)
            const originalMin = product.minLengthMm
            const [before] = await getOrderItems()
            const mapping = await ProjectBsoLineProduct.findOne({ where: {
                ProjectId: project.id, ProductMasterId: panelProduct.id, lengthMm: 3000,
            } })
            await before.update({ BcBlanketSalesOrderLineId: mapping.BcBlanketSalesOrderLineId, bcBlanketOrderLineNo: mapping.bcBlanketOrderLineNo })
            const outbox = status ? await BcIntegrationOutbox.create({
                flowType: 'SO_STAGING', sourceType: 'ORDER', sourceId: String(createdOrder.id),
                idempotencyKey: `SO_STAGING:ORDER:${createdOrder.id}`, requestPayload: {}, status,
            }) : null
            try {
                await product.update({ minLengthMm: 3500 })
                const data = await updateDataWithExistingSchedule()
                delete data.customerPoBase
                data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 5, displayOrder: 1 }]
                await saveWithoutMappingSync(data)
                const [saved] = await getOrderItems()
                expect(saved.id).toBe(before.id)
                expect(saved.lengthMm).toBe(3000)
                expect(saved.BcBlanketSalesOrderLineId).toBe(mapping.BcBlanketSalesOrderLineId)
                expect(saved.bcBlanketOrderLineNo).toBe(mapping.bcBlanketOrderLineNo)
                if (status) {
                    data.items[0].lengthMm = 4000
                    await expect(saveWithoutMappingSync(data)).rejects.toMatchObject({ num: 400 })
                }
            } finally {
                await product.update({ minLengthMm: originalMin })
                if (outbox) await outbox.destroy()
            }
        })

        it.each([null, 300])('validates changed length but preserves legacy identity with current step=%s', async (step) => {
            // Both missing configuration and a newer off-step rule must exempt retained identity only.
            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(panelProduct.id)
            const originalStep = product.lengthStepMm
            try {
                await product.update({ lengthStepMm: step })
                const data = await updateDataWithExistingSchedule()
                data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 4100, quantity: 5, displayOrder: 1 }]
                await expect(saveWithoutMappingSync(data)).rejects.toMatchObject({
                    num: 400, message: step == null
                        ? 'Panel length configuration is unavailable or invalid. Please contact an administrator.'
                        : 'Panel length must follow the allowed step increment',
                })
                expect((await getOrderItems())[0].lengthMm).toBe(3000)
                data.items[0].lengthMm = 3000
                await saveWithoutMappingSync(data)
                expect((await getOrderItems())[0].lengthMm).toBe(3000)
            } finally {
                await product.update({ lengthStepMm: originalStep })
            }
        })

        it('rejects a newly changed off-step length without changing persisted items', async () => {
            const [before] = await getOrderItems()
            const data = validUpdateData()
            data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 4050, quantity: 3, displayOrder: 1 }]
            await expect(saveWithoutMappingSync(data)).rejects.toMatchObject({ num: 400, message: 'Panel length must follow the allowed step increment' })
            expect((await getOrderItems())[0].id).toBe(before.id)
            expect((await getOrderItems())[0].lengthMm).toBe(3000)
        })
    })

    describe('Happy Path', () => {
        it('ignores supplied final PO/suffix and stores only server-resolved PO values', async () => {
            const { Order } = (global as any).DB_PRIMARY
            const before = await Order.findByPk(createdOrder.id)
            const data = { ...validUpdateData(), customerPoNumber: 'FORGED', customerPoSuffix: 'PSGZZZZZZ' }
            await executeAsAdmin({ data })
            const saved = await Order.findByPk(createdOrder.id)
            expect(saved.customerPoSuffix).toBe(before.customerPoSuffix)
            expect(saved.customerPoBase).toBe('PO-UPDATED')
            expect(saved.customerPoNumber).toBe(`PO-UPDATED-${before.customerPoSuffix}`)
            await waitForEmailCalls(1)
        })

        it('preserves zero truck tolerances as non-null values when editing', async () => {
            const zeroTruck = await createTestTruck({
                size: 'LARGE', maxLoadTon: 40, belowToleranceTon: 0, aboveToleranceTon: 0,
            })
            await executeAsAdmin({ data: { ...validUpdateData(), TruckId: zeroTruck.id } })
            const saved = await (global as any).DB_PRIMARY.Order.findByPk(createdOrder.id)
            expect(saved.truckBelowToleranceTon).not.toBeNull()
            expect(saved.truckAboveToleranceTon).not.toBeNull()
            expect(Number(saved.truckBelowToleranceTon)).toBe(0)
            expect(Number(saved.truckAboveToleranceTon)).toBe(0)
            await waitForEmailCalls(1)
        })

        it('preserves the stored suffix across base changes, clearing, and re-entry', async () => {
            const { Order } = (global as any).DB_PRIMARY
            const before = await Order.findByPk(createdOrder.id)
            const suffix = before.customerPoSuffix
            for (const [index, base] of ['REVISED', null, 'REENTERED'].entries()) {
                await executeAsAdmin({ data: { ...validUpdateData(), customerPoBase: base } })
                const saved = await Order.findByPk(createdOrder.id)
                expect(saved.customerPoSuffix).toBe(suffix)
                expect(saved.customerPoBase).toBe(base)
                expect(saved.customerPoNumber).toBe(base ? `${base}-${suffix}` : null)
                await waitForEmailCalls(index + 1)
            }
        })

        it('preserves PO when the base is omitted and editing truck count creates no siblings', async () => {
            const { Order } = (global as any).DB_PRIMARY
            const before = await Order.findByPk(createdOrder.id)
            const count = await Order.count()
            const data = validUpdateData()
            delete data.customerPoBase
            data.truckCount = 5
            await executeAsAdmin({ data })
            const saved = await Order.findByPk(createdOrder.id)
            expect(saved.customerPoSuffix).toBe(before.customerPoSuffix)
            expect(saved.customerPoNumber).toBe(before.customerPoNumber)
            expect(saved.truckCount).toBe(5)
            expect(await Order.count()).toBe(count)
            await waitForEmailCalls(1)
        })

        it.each(['FAILED', 'SUCCESS', 'CANCELLED'])('blocks PO changes after %s staging history but permits unrelated headers', async (status) => {
            const { Order, BcIntegrationOutbox } = (global as any).DB_PRIMARY
            const before = await Order.findByPk(createdOrder.id)
            const outbox = await BcIntegrationOutbox.create({
                flowType: 'SO_STAGING', sourceType: 'ORDER', sourceId: String(createdOrder.id),
                idempotencyKey: `SO_STAGING:ORDER:${createdOrder.id}`, requestPayload: {}, status,
            })
            try {
                await expect(executeAsAdmin({ data: validUpdateData() })).rejects.toMatchObject({ num: 400 })
                const data = validUpdateData()
                delete data.customerPoBase
                data.items = [{ ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 5, displayOrder: 1 }]
                await executeAsAdmin({ data })
                const saved = await Order.findByPk(createdOrder.id)
                expect(saved.customerPoNumber).toBe(before.customerPoNumber)
                expect(saved.shippingName).toBe('Updated Name')
                await waitForEmailCalls(1)
            } finally {
                await BcIntegrationOutbox.destroy({ where: { id: outbox.id } })
            }
        })

        it('should update order header fields successfully', async () => {
            const updateData = validUpdateData()
            updateData.TruckId = truck2.id
            updateData.truckCount = 2

            const result = await executeAsCustomer({ data: updateData })

            expect(result.id).toBe(createdOrder.id)
            expect(result.orderCode).toBe(createdOrder.orderCode)

            const { Order } = (global as any).DB_PRIMARY
            const order = await Order.findByPk(createdOrder.id)
            expect(order.TruckId).toBe(truck2.id)
            expect(order.truckCount).toBe(2)
            expect(order.lorryCrane).toBe(true)
            expect(order.shippingName).toBe('Updated Name')
            expect(order.customerPoBase).toBe('PO-UPDATED')
            expect(order.truckSize).toBe(truck2.size)
            expect(Number(order.truckMaxLoadTon)).toBe(15)
            expect(Number(order.truckBelowToleranceTon)).toBe(2)
            expect(Number(order.truckAboveToleranceTon)).toBe(3)

            const changeLog = await getLatestOrderChangeLog()
            expect(changeLog.changeType).toBe(ORDER_CHANGE_LOG_CHANGE_TYPE.CUSTOMER_UPDATED)
            expect(changeLog.ActionByAccountId).toBe(customerAccount.id)
            expect(changeLog.summaryJson.orderInformationChanges).toContainEqual(
                expect.objectContaining({
                    field: 'customerPoNumber',
                    before: expect.stringMatching(/^PO-ORIGINAL-/),
                    after: expect.stringMatching(/^PO-UPDATED-/),
                })
            )
            expect(changeLog.summaryJson.orderInformationChanges).toContainEqual(
                expect.objectContaining({
                    field: 'truckCapacity',
                    before: expect.stringContaining('10 ton'),
                    after: expect.stringContaining('15 ton'),
                })
            )
            expect(changeLog.summaryJson.panelItemsChanged).toBe(true)
            expect(changeLog.summaryJson.accessoryItemsChanged).toBe(false)
        })

        it('should update DELIVERY order when shippingPhone is null', async () => {
            const updateData = validUpdateData()
            updateData.shippingPhone = null

            await executeAsCustomer({ data: updateData })

            const { Order } = (global as any).DB_PRIMARY
            const order = await Order.findByPk(createdOrder.id)
            expect(order.fulfillmentMethod).toBe(ORDER.FULFILLMENT_METHOD.DELIVERY)
            expect(order.shippingPhone).toBeNull()
        })

        it('should insert new and remove missing order items during reconcile', async () => {
            const updateData = validUpdateData()
            updateData.items = [
                { ProductMasterId: panelProduct.id, lengthMm: 2000, quantity: 2, displayOrder: 1 },
                { ProductMasterId: accessoryProduct.id, quantity: 10, displayOrder: 2 },
            ]

            await executeAsCustomer({ data: updateData })

            const { OrderItem } = (global as any).DB_PRIMARY
            const items = await OrderItem.findAll({ where: { OrderId: createdOrder.id } })
            expect(items.length).toBe(2)
        })

        it('should keep OrderItemId when itemHash is unchanged', async () => {
            const [originalItem] = await getOrderItems()

            await executeAsCustomer({
                data: {
                    ...validUpdateData(),
                    items: [
                        {
                            ProductMasterId: panelProduct.id,
                            lengthMm: 3000,
                            quantity: 6,
                            displayOrder: 1,
                        },
                    ],
                },
            })

            const [updatedItem] = await getOrderItems()
            expect(updatedItem.id).toBe(originalItem.id)
            expect(Number(updatedItem.quantity)).toBe(6)
            expect(Number(updatedItem.qtyOut)).toBe(6)
            expect(updatedItem.fulfillmentStatus).toBe(ORDER.ORDER_ITEM_STATUS.FULFILLED)
        })

        it('should set fulfillment compatibility fields after update', async () => {
            await executeAsCustomer({ data: validUpdateData() })

            const { Order } = (global as any).DB_PRIMARY
            const order = await Order.findByPk(createdOrder.id)
            const items = await getOrderItems()

            expect(order.isFulfilled).toBe(true)
            expect(items.length).toBe(1)
            expect(Number(items[0].qtyOut)).toBe(Number(items[0].quantity))
            expect(items[0].fulfillmentStatus).toBe(ORDER.ORDER_ITEM_STATUS.FULFILLED)
        })

        it('should allow update from ACCESSORY-only to PANEL-only items', async () => {
            await executeAsCustomer({
                data: {
                    ...validUpdateData(),
                    items: [{ ProductMasterId: accessoryProduct.id, quantity: 10, displayOrder: 1 }],
                },
            })

            await executeAsCustomer({
                data: {
                    ...validUpdateData(),
                    items: [{ ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 2, displayOrder: 1 }],
                },
            })

            const { OrderItem } = (global as any).DB_PRIMARY
            const items = await OrderItem.findAll({ where: { OrderId: createdOrder.id } })
            expect(items.length).toBe(1)
            expect(items[0].category).toBe('PANEL')
        })

        it('should allow update from PANEL-only to ACCESSORY-only items', async () => {
            await executeAsCustomer({
                data: {
                    ...validUpdateData(),
                    items: [{ ProductMasterId: accessoryProduct.id, quantity: 8, displayOrder: 1 }],
                },
            })

            const { OrderItem } = (global as any).DB_PRIMARY
            const items = await OrderItem.findAll({ where: { OrderId: createdOrder.id } })
            expect(items.length).toBe(1)
            expect(items[0].category).toBe('ACCESSORY')
        })

        it('should recalculate total weight after update', async () => {
            const updateData = validUpdateData()
            updateData.items = [{ ProductMasterId: panelProduct.id, lengthMm: 4000, quantity: 3, displayOrder: 1 }]

            await executeAsCustomer({ data: updateData })

            const { Order } = (global as any).DB_PRIMARY
            const order = await Order.findByPk(createdOrder.id)
            expect(Number(order.totalWeightKg)).toBe(318.24)
        })

        it('should use latest truck tolerance and overwrite snapshot on update', async () => {
            const { Truck, Order } = (global as any).DB_PRIMARY

            await Truck.update(
                {
                    belowToleranceTon: 4,
                    aboveToleranceTon: 5,
                },
                { where: { id: truck.id } }
            )

            await executeAsCustomer({ data: validUpdateData() })

            const order = await Order.findByPk(createdOrder.id)
            expect(Number(order.truckMaxLoadTon)).toBe(10)
            expect(Number(order.truckBelowToleranceTon)).toBe(4)
            expect(Number(order.truckAboveToleranceTon)).toBe(5)
        })

        it('should allow update when total weight is within truck upper tolerance bound', async () => {
            const updateData = validUpdateData()
            updateData.TruckId = truck.id
            updateData.items = [{ ProductMasterId: panelProduct.id, lengthMm: 6000, quantity: 60, displayOrder: 1 }]

            await expect(executeAsCustomer({ data: updateData })).resolves.toBeDefined()
        })

        it('should allow update when weight fits the aggregate capacity of multiple trucks', async () => {
            const updateData = validUpdateData()
            updateData.TruckId = truck2.id
            updateData.truckCount = 2
            // 44.2 * 0.6 * 6 * 120 = 19,094.4 kg; above one truck but within 36,000 kg for two trucks.
            updateData.items = [{ ProductMasterId: panelProduct.id, lengthMm: 6000, quantity: 120, displayOrder: 1 }]

            await expect(executeAsCustomer({ data: updateData })).resolves.toBeDefined()
        })

        it('should persist updated item display order', async () => {
            const updateData = validUpdateData()
            updateData.items = [
                { ProductMasterId: accessoryProduct.id, quantity: 2, displayOrder: 1 },
                { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 2 },
            ]

            await executeAsCustomer({ data: updateData })

            const { OrderItem } = (global as any).DB_PRIMARY
            const items = await OrderItem.findAll({
                where: { OrderId: createdOrder.id },
                order: [['displayOrder', 'ASC']],
            })

            expect(items.map((item: any) => item.displayOrder)).toEqual([1, 2])
            expect(items[0].category).toBe('ACCESSORY')
            expect(items[1].category).toBe('PANEL')
        })
    })

    describe('SELF_COLLECTION Rules', () => {
        it('should switch fulfillment to SELF_COLLECTION and clear truck + shipping fields', async () => {
            const updateData = toSelfCollectionUpdate(validUpdateData(), [
                { ProductMasterId: accessoryProduct.id, quantity: 8, displayOrder: 1 },
            ])

            await executeAsCustomer({ data: updateData })

            const { Order } = (global as any).DB_PRIMARY
            const order = await Order.findByPk(createdOrder.id)
            expect(order.fulfillmentMethod).toBe(ORDER.FULFILLMENT_METHOD.SELF_COLLECTION)
            expect(order.TruckId).toBeNull()
            expect(order.truckCount).toBeNull()
            expect(order.truckSize).toBeNull()
            expect(order.truckMaxLoadTon).toBeNull()
            expect(order.truckBelowToleranceTon).toBeNull()
            expect(order.truckAboveToleranceTon).toBeNull()
            expect(order.lorryCrane).toBeNull()
            expect(order.shippingName).toBeNull()
            expect(order.shippingCompany).toBeNull()
            expect(order.shippingPhone).toBeNull()
            expect(order.shippingAddress).toBeNull()
            expect(order.postalCode).toBeNull()
            expect(order.shippingOtherDetails).toBeNull()
        })

        it('should allow switching to SELF_COLLECTION with eligible PANEL item', async () => {
            await enableSelfCollectionForProjectProducts(project.id, [panelProduct.id])

            const updateData = toSelfCollectionUpdate(validUpdateData(), [
                { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 2, displayOrder: 1 },
            ])

            await executeAsCustomer({ data: updateData })

            const { Order } = (global as any).DB_PRIMARY
            const order = await Order.findByPk(createdOrder.id)
            expect(order.fulfillmentMethod).toBe(ORDER.FULFILLMENT_METHOD.SELF_COLLECTION)
        })

        it.each([
            {
                name: 'product is not allowed for project',
                createProduct: () => createTestAccessoryProduct({ unitWeightKg: 0.7 }),
                beforeUse: async (_productId: string) => { },
            },
            {
                name: 'product is allowed but self collection is disabled',
                createProduct: () => createTestAccessoryProduct({ unitWeightKg: 0.8 }),
                beforeUse: async (productId: string) => {
                    await assignProductsToProject(project.id, [productId])
                },
            },
        ])('should throw when switching to SELF_COLLECTION with accessory and $name', async ({ createProduct, beforeUse }) => {
            const product = await createProduct()
            await beforeUse(product.id)

            const updateData = toSelfCollectionUpdate(validUpdateData(), [
                { ProductMasterId: product.id, quantity: 2, displayOrder: 1 },
            ])

            await expect(executeAsCustomer({ data: updateData })).rejects.toThrow()
        })
    })

    describe('Permission & Status Validation', () => {
        it('should throw when order not found', async () => {
            await expect(executeAsCustomer({ orderId: 99999, data: validUpdateData() })).rejects.toThrow()
        })

        it('should throw when user is not the creator', async () => {
            await expect(executeAsCustomer({ userId: otherAccount.id, data: validUpdateData() })).rejects.toThrow()
        })

        it('should allow project-scoped external user to edit another creator order in the same active project', async () => {
            await executeAsCustomer({
                userId: projectEditorAccount.id,
                roleId: projectEditorRoleId,
                actorRole: 'Order Project Editor',
                data: {
                    ...validUpdateData(),
                    customerPoBase: 'PO-PROJECT-EDITOR',
                },
            })

            const { Order } = (global as any).DB_PRIMARY
            const order = await Order.findByPk(createdOrder.id)
            expect(order.customerPoBase).toBe('PO-PROJECT-EDITOR')
            expect(order.status).toBe(ORDER.STATUS.ORDER_CREATED)

            const changeLog = await getLatestOrderChangeLog()
            expect(changeLog.changeType).toBe(
                ORDER_CHANGE_LOG_CHANGE_TYPE.EXTERNAL_PROJECT_UPDATED
            )
            expect(changeLog.ActionByAccountId).toBe(projectEditorAccount.id)
            expect(changeLog.summaryJson.orderInformationChanges).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        field: 'customerPoNumber',
                        before: expect.stringMatching(/^PO-ORIGINAL-/),
                        after: expect.stringMatching(/^PO-PROJECT-EDITOR-/),
                    }),
                ])
            )

            await waitForEmailCalls(1)
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                'orderUpdatedByProjectEditor',
                expect.objectContaining({
                    to: [creatorEmail],
                    data: expect.objectContaining({
                        heading: 'Order Updated by Customer Approver',
                        whatChanged: expect.objectContaining({
                            orderInformationChanges: expect.arrayContaining([
                                expect.objectContaining({
                                    label: 'Customer PO',
                                    before: expect.stringMatching(/^PO-ORIGINAL-/),
                                    after: expect.stringMatching(/^PO-PROJECT-EDITOR-/),
                                }),
                            ]),
                        }),
                    }),
                })
            )
        })

        it('should reject project-scoped external edit when active project is different', async () => {
            await expect(
                executeAsCustomer({
                    userId: projectEditorAccount.id,
                    roleId: projectEditorRoleId,
                    actorRole: 'Order Project Editor',
                    activeProjectId: '00000000-0000-0000-0000-000000000000',
                    data: validUpdateData(),
                })
            ).rejects.toThrow()
        })

        it('should throw when customer tries to edit a non-editable status without allow flag', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update({ status: ORDER.STATUS.ORDER_SENT }, { where: { id: createdOrder.id } })

            await expect(executeAsCustomer({ data: validUpdateData() })).rejects.toThrow()
        })

        it('should allow admin to edit order in any status without changing the status', async () => {
            const { Order, OrderStatusLog } = (global as any).DB_PRIMARY
            await Order.update({ status: ORDER.STATUS.ORDER_SENT }, { where: { id: createdOrder.id } })

            await executeAsAdmin({ data: validUpdateData() })

            const order = await Order.findByPk(createdOrder.id)
            expect(order.status).toBe(ORDER.STATUS.ORDER_SENT)
            expect(order.customerPoBase).toBe('PO-UPDATED')

            const latestLog = await OrderStatusLog.findOne({
                where: { OrderId: createdOrder.id },
                order: [['id', 'DESC']],
            })
            expect(latestLog.fromStatus).toBe(ORDER.STATUS.ORDER_SENT)
            expect(latestLog.toStatus).toBe(ORDER.STATUS.ORDER_SENT)
            expect(latestLog.note).toBe(getOrderActionNote(ORDER_ACTION_LOG.ADMIN_EDITED))

            const changeLog = await getLatestOrderChangeLog()
            expect(changeLog.changeType).toBe(ORDER_CHANGE_LOG_CHANGE_TYPE.ADMIN_UPDATED)
            expect(changeLog.ActionByAccountId).toBe(adminAccount.id)

            await waitForEmailCalls(1)
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                'orderUpdatedByAdmin',
                expect.objectContaining({
                    to: expect.arrayContaining([creatorEmail, approverEmail]),
                    data: expect.objectContaining({
                        heading: 'Order Updated by Admin',
                        whatChanged: expect.objectContaining({
                            orderInformationChanges: expect.arrayContaining([
                                expect.objectContaining({
                                    label: 'Customer PO',
                                    before: expect.stringMatching(/^PO-ORIGINAL-/),
                                    after: expect.stringMatching(/^PO-UPDATED-/),
                                }),
                            ]),
                            panelItemsMessage: 'Items have been updated (quantity and/or specifications).',
                        }),
                    }),
                })
            )
        })

        it('should keep rejected status when admin edits with revision submit flag', async () => {
            const { Order, OrderStatusLog } = (global as any).DB_PRIMARY
            await Order.update(
                { status: ORDER.STATUS.ORDER_REJECTED_BY_ADMIN, rejectNote: 'Needs revision' },
                { where: { id: createdOrder.id } }
            )

            const updateData = validUpdateData()
            updateData.isRevisionSubmit = true

            await executeAsAdmin({ data: updateData })

            const order = await Order.findByPk(createdOrder.id)
            expect(order.status).toBe(ORDER.STATUS.ORDER_REJECTED_BY_ADMIN)
            expect(order.rejectNote).toBe('Needs revision')

            const latestLog = await OrderStatusLog.findOne({
                where: { OrderId: createdOrder.id },
                order: [['id', 'DESC']],
            })
            expect(latestLog.fromStatus).toBe(ORDER.STATUS.ORDER_REJECTED_BY_ADMIN)
            expect(latestLog.toStatus).toBe(ORDER.STATUS.ORDER_REJECTED_BY_ADMIN)
            expect(latestLog.note).toBe(getOrderActionNote(ORDER_ACTION_LOG.ADMIN_EDITED))

            await waitForEmailCalls(1)
        })

        it('should throw when truck not found', async () => {
            const updateData = validUpdateData()
            updateData.TruckId = '00000000-0000-0000-0000-000000000000'

            await expect(executeAsCustomer({ data: updateData })).rejects.toThrow()
        })

        it('should throw when delivery date is too early', async () => {
            const updateData = validUpdateData()
            updateData.deliveryStartDate = '2026-01-20'

            await expect(executeAsCustomer({ data: updateData })).rejects.toThrow()
        })

        it('should allow customer edit when existing schedule is too early but unchanged', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    deliveryStartDate: '2026-01-20',
                    deliveryEndDate: '2026-01-24',
                },
                { where: { id: createdOrder.id } }
            )

            const updateData = await updateDataWithExistingSchedule()
            updateData.customerPoBase = 'PO-CUST-SCHEDULE'

            await executeAsCustomer({ data: updateData })

            const order = await Order.findByPk(createdOrder.id)
            expect(order.customerPoBase).toBe('PO-CUST-SCHEDULE')
            expect(order.deliveryStartDate).toBe('2026-01-20')
            expect(order.deliveryEndDate).toBe('2026-01-24')
        })

        it('should allow admin edit when existing schedule is too early but unchanged', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    deliveryStartDate: '2026-01-20',
                    deliveryEndDate: '2026-01-24',
                },
                { where: { id: createdOrder.id } }
            )

            const updateData = await updateDataWithExistingSchedule()
            updateData.customerPoBase = 'PO-ADMIN-SCHEDULE'

            await executeAsAdmin({ data: updateData })

            const order = await Order.findByPk(createdOrder.id)
            expect(order.customerPoBase).toBe('PO-ADMIN-SCHEDULE')
            expect(order.deliveryStartDate).toBe('2026-01-20')
            expect(order.deliveryEndDate).toBe('2026-01-24')

            await waitForEmailCalls(1)
        })

        it('should throw when admin changes schedule to a date that violates lead time', async () => {
            const updateData = await updateDataWithExistingSchedule()
            updateData.deliveryStartDate = '2026-01-20'
            updateData.deliveryEndDate = '2026-01-24'

            await expect(executeAsAdmin({ data: updateData })).rejects.toThrow()
        })

        it('should allow customer edit when existing schedule overlaps blackout but is unchanged', async () => {
            const { Order, DeliveryBlackout } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    deliveryStartDate: '2026-02-10',
                    deliveryEndDate: '2026-02-12',
                },
                { where: { id: createdOrder.id } }
            )

            await createTestDeliveryBlackout({
                startDate: '2026-02-10',
                endDate: '2026-02-12',
            })

            try {
                const updateData = await updateDataWithExistingSchedule()
                updateData.customerPoBase = 'PO-CUST-BLACKOUT'

                await executeAsCustomer({ data: updateData })

                const order = await Order.findByPk(createdOrder.id)
                expect(order.customerPoBase).toBe('PO-CUST-BLACKOUT')
            } finally {
                await DeliveryBlackout.destroy({ where: {} })
            }
        })

        it('should allow admin edit when existing schedule overlaps blackout but is unchanged', async () => {
            const { Order, DeliveryBlackout } = (global as any).DB_PRIMARY
            await Order.update(
                {
                    deliveryStartDate: '2026-02-10',
                    deliveryEndDate: '2026-02-12',
                },
                { where: { id: createdOrder.id } }
            )

            await createTestDeliveryBlackout({
                startDate: '2026-02-10',
                endDate: '2026-02-12',
            })

            try {
                const updateData = await updateDataWithExistingSchedule()
                updateData.customerPoBase = 'PO-ADMIN-BLACKOUT'

                await executeAsAdmin({ data: updateData })

                const order = await Order.findByPk(createdOrder.id)
                expect(order.customerPoBase).toBe('PO-ADMIN-BLACKOUT')
                await waitForEmailCalls(1)
            } finally {
                await DeliveryBlackout.destroy({ where: {} })
            }
        })

        it('should throw when customer changes schedule to overlap blackout', async () => {
            const { DeliveryBlackout } = (global as any).DB_PRIMARY
            await createTestDeliveryBlackout({
                startDate: '2026-02-10',
                endDate: '2026-02-12',
            })

            try {
                const updateData = await updateDataWithExistingSchedule()
                updateData.deliveryStartDate = '2026-02-10'
                updateData.deliveryEndDate = '2026-02-12'

                await expect(executeAsCustomer({ data: updateData })).rejects.toThrow()
            } finally {
                await DeliveryBlackout.destroy({ where: {} })
            }
        })

        it('should throw when admin changes schedule to overlap blackout', async () => {
            const { DeliveryBlackout } = (global as any).DB_PRIMARY
            await createTestDeliveryBlackout({
                startDate: '2026-02-10',
                endDate: '2026-02-12',
            })

            try {
                const updateData = await updateDataWithExistingSchedule()
                updateData.deliveryStartDate = '2026-02-10'
                updateData.deliveryEndDate = '2026-02-12'

                await expect(executeAsAdmin({ data: updateData })).rejects.toThrow()
            } finally {
                await DeliveryBlackout.destroy({ where: {} })
            }
        })

        it('should throw when total weight exceeds truck upper tolerance bound', async () => {
            const updateData = validUpdateData()
            updateData.items = [{ ProductMasterId: panelProduct.id, lengthMm: 6000, quantity: 100, displayOrder: 1 }]

            await expect(executeAsCustomer({ data: updateData })).rejects.toThrow()
        })

        it('should throw when total weight exceeds aggregate capacity of multiple trucks', async () => {
            const updateData = validUpdateData()
            updateData.TruckId = truck2.id
            updateData.truckCount = 2
            // 44.2 * 0.6 * 6 * 227 = 36,120.24 kg > 36,000 kg for two trucks.
            updateData.items = [{ ProductMasterId: panelProduct.id, lengthMm: 6000, quantity: 227, displayOrder: 1 }]

            await expect(executeAsCustomer({ data: updateData })).rejects.toThrow()
        })

        it('should throw when DELIVERY uses null truckCount', async () => {
            const updateData = validUpdateData()
            updateData.truckCount = null

            await expect(executeAsCustomer({ data: updateData })).rejects.toThrow()
        })

        it('should throw when DELIVERY uses null truck and shipping fields', async () => {
            const updateData = validUpdateData()
            updateData.fulfillmentMethod = ORDER.FULFILLMENT_METHOD.DELIVERY
            updateData.TruckId = null
            updateData.truckCount = null
            updateData.lorryCrane = null
            updateData.shippingName = null
            updateData.shippingCompany = null
            updateData.shippingPhone = null
            updateData.shippingAddress = null
            updateData.postalCode = null

            await expect(executeAsCustomer({ data: updateData })).rejects.toThrow()
        })

        it('should throw when displayOrder has duplicate values', async () => {
            const updateData = validUpdateData()
            updateData.items = [
                { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
                { ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 1 },
            ]

            await expect(executeAsCustomer({ data: updateData })).rejects.toThrow()
        })

        it('should throw when displayOrder sequence has gaps', async () => {
            const updateData = validUpdateData()
            updateData.items = [
                { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
                { ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 3 },
            ]

            await expect(executeAsCustomer({ data: updateData })).rejects.toThrow()
        })

        it('should throw when payload has duplicate itemHash', async () => {
            const updateData = validUpdateData()
            updateData.items = [
                { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 1, displayOrder: 1 },
                { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 2, displayOrder: 2 },
            ]

            await expect(executeAsCustomer({ data: updateData })).rejects.toMatchObject({
                message: 'Order items must be unique by product and length',
            })
        })
    })

    describe('Reconcile Claim Guards', () => {
        it('should block deleting an order item that has replacement claim', async () => {
            const [claimedItem] = await getOrderItems()
            const { Order } = (global as any).DB_PRIMARY
            await Order.update({ status: ORDER.STATUS.ORDER_CONFIRMED }, { where: { id: createdOrder.id } })
            await createSubmittedClaimForItem(claimedItem.id)
            await Order.update({ status: ORDER.STATUS.ORDER_SENT }, { where: { id: createdOrder.id } })

            await expect(
                executeAsAdmin({
                    data: {
                        ...validUpdateData(),
                        items: [{ ProductMasterId: accessoryProduct.id, quantity: 2, displayOrder: 1 }],
                    },
                })
            ).rejects.toMatchObject({
                message: 'This order item already has a replacement claim and cannot be changed',
            })
        })

        it('should block quantity change on an order item that has replacement claim', async () => {
            const [claimedItem] = await getOrderItems()
            const { Order } = (global as any).DB_PRIMARY
            await Order.update({ status: ORDER.STATUS.ORDER_CONFIRMED }, { where: { id: createdOrder.id } })
            await createSubmittedClaimForItem(claimedItem.id)
            await Order.update({ status: ORDER.STATUS.ORDER_SENT }, { where: { id: createdOrder.id } })

            await expect(
                executeAsAdmin({
                    data: {
                        ...validUpdateData(),
                        items: [
                            {
                                ProductMasterId: panelProduct.id,
                                lengthMm: 3000,
                                quantity: 6,
                                displayOrder: 1,
                            },
                        ],
                    },
                })
            ).rejects.toMatchObject({
                message: 'This order item already has a replacement claim and cannot be changed',
            })
        })

        it('should allow display order change on an order item that has replacement claim', async () => {
            await executeAsCustomer({
                data: {
                    ...validUpdateData(),
                    items: [
                        { ProductMasterId: accessoryProduct.id, quantity: 2, displayOrder: 1 },
                        { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 5, displayOrder: 2 },
                    ],
                },
            })

            const itemsBeforeClaim = await getOrderItems()
            const claimedItem = itemsBeforeClaim.find((item: any) => item.category === 'PANEL')
            const { Order } = (global as any).DB_PRIMARY
            await Order.update({ status: ORDER.STATUS.ORDER_CONFIRMED }, { where: { id: createdOrder.id } })
            await createSubmittedClaimForItem(claimedItem.id)
            await Order.update({ status: ORDER.STATUS.ORDER_SENT }, { where: { id: createdOrder.id } })

            await executeAsAdmin({
                data: {
                    ...validUpdateData(),
                    items: [
                        { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 5, displayOrder: 1 },
                        { ProductMasterId: accessoryProduct.id, quantity: 2, displayOrder: 2 },
                    ],
                },
            })

            const itemsAfterUpdate = await getOrderItems()
            expect(itemsAfterUpdate[0].id).toBe(claimedItem.id)
            expect(itemsAfterUpdate[0].displayOrder).toBe(1)
            expect(mockEmailService.sendTemplate).not.toHaveBeenCalled()
        })

    })

    describe('Confirmed and allocated order guards', () => {
        /** Rebuild locked request fields from persisted snapshots so master changes cannot alter the test payload. */
        const savedPayload = async (): Promise<UpdateOrderInput> => {
            const order = (await DB_PRIMARY.Order.findByPk(createdOrder.id))!
            const items = await getOrderItems()
            return {
                ...validUpdateData(),
                deliveryStartDate: order.deliveryStartDate,
                deliveryEndDate: order.deliveryEndDate,
                TruckId: order.TruckId,
                truckCount: order.truckCount,
                customerPoBase: order.customerPoBase,
                items: items.map((item: OrderItemInput) => ({
                    ProductMasterId: item.ProductMasterId,
                    lengthMm: item.lengthMm ?? undefined,
                    quantity: item.quantity,
                    displayOrder: item.displayOrder,
                })),
            }
        }

        it('saves confirmed header edits using stored item and truck snapshots', async () => {
            const { Order, ProductMaster, Truck } = DB_PRIMARY
            const [row] = await getOrderItems()
            const boundItem = await createTestItem({ ProductMasterId: panelProduct.id, lengthMm: 3000 })
            await row.update({ ItemId: boundItem.id, itemCode: boundItem.itemCode, qtyProductionPlanned: 3 })
            await Order.update({ status: ORDER.STATUS.ORDER_CONFIRMED }, { where: { id: createdOrder.id } })
            const before = (await Order.findByPk(createdOrder.id))!.toJSON()
            const savedItem = (await getOrderItems())[0].toJSON()
            const data = await savedPayload()
            const product = (await ProductMaster.findByPk(panelProduct.id))!
            const savedTruck = (await Truck.findByPk(truck.id))!
            try {
                await ProductMaster.update({ name: 'Changed panel master', dryWeightPerM2: 200 }, { where: { id: product.id } })
                await Truck.update({ status: 'INACTIVE' }, { where: { id: savedTruck.id } })
                await updateOrderUseCase.execute({
                    orderId: createdOrder.id, roleId: ROLE_ID.ADMIN, userId: adminAccount.id,
                    actorRole: 'Admin', data,
                })
                const after = (await Order.findByPk(createdOrder.id))!.toJSON()
                expect(after).toMatchObject({
                    status: ORDER.STATUS.ORDER_CONFIRMED, shippingAddress: data.shippingAddress,
                    TruckId: before.TruckId, truckCount: before.truckCount,
                    truckSize: before.truckSize, truckMaxLoadTon: before.truckMaxLoadTon,
                    truckBelowToleranceTon: before.truckBelowToleranceTon,
                    truckAboveToleranceTon: before.truckAboveToleranceTon, totalWeightKg: before.totalWeightKg,
                })
                expect((await getOrderItems()).map((item: { toJSON: () => unknown }) => item.toJSON())).toEqual([savedItem])
                expect((await getLatestOrderChangeLog()).changeType).toBe(ORDER_CHANGE_LOG_CHANGE_TYPE.ADMIN_UPDATED)
                await waitForEmailTemplate('orderUpdatedByAdmin')
            } finally {
                // Restore through model-level writes; the original instances did not observe the direct master updates.
                await ProductMaster.update(
                    { name: product.name, dryWeightPerM2: product.dryWeightPerM2 },
                    { where: { id: product.id } }
                )
                await Truck.update({ status: savedTruck.status }, { where: { id: savedTruck.id } })
            }
        })

        it.each(['quantity', 'length', 'product', 'displayOrder', 'addition', 'removal', 'truck', 'truckCount', 'PO', 'fulfillment'])(
            'rejects a confirmed %s change before writing or emailing', async (field) => {
                const { Order, OrderStatusLog } = DB_PRIMARY
                const where = { id: createdOrder.id }
                const data = await savedPayload()
                if (field === 'displayOrder' || field === 'removal') {
                    data.items.push({ ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 2 })
                    await executeAsCustomer({ data })
                    await effects.drain()
                    mockEmailService.sendTemplate.mockClear()
                }
                await Order.update({ status: ORDER.STATUS.ORDER_CONFIRMED }, { where })
                const before = (await Order.findByPk(createdOrder.id))!.toJSON()
                const itemsBefore = (await getOrderItems()).map((item: { toJSON: () => unknown }) => item.toJSON())
                const logCount = await OrderStatusLog.count({ where: { OrderId: createdOrder.id } })
                const changeLogId = (await getLatestOrderChangeLog())?.id
                switch (field) {
                    case 'quantity': data.items[0].quantity += 1; break
                    case 'length': data.items[0].lengthMm = 4000; break
                    case 'product': data.items = [{ ProductMasterId: accessoryProduct.id, quantity: 5, displayOrder: 1 }]; break
                    case 'displayOrder':
                        data.items[0].displayOrder = 2
                        data.items[1].displayOrder = 1
                        break
                    case 'addition': data.items.push({ ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 2 }); break
                    case 'removal': data.items.pop(); break
                    case 'truck': data.TruckId = truck2.id; break
                    case 'truckCount': data.truckCount = 2; break
                    case 'PO': data.customerPoBase = 'LOCKED-PO'; break
                    case 'fulfillment': Object.assign(data, toSelfCollectionUpdate(data, data.items)); break
                }

                await expect(updateOrderUseCase.execute({
                    orderId: createdOrder.id, roleId: ROLE_ID.ADMIN, userId: adminAccount.id,
                    actorRole: 'Admin', data,
                })).rejects.toMatchObject({ num: 400, message: langHelper.t('OrderConfirmedFieldsLocked') })
                expect((await Order.findByPk(createdOrder.id))!.toJSON()).toEqual(before)
                expect((await getOrderItems()).map((item: { toJSON: () => unknown }) => item.toJSON())).toEqual(itemsBefore)
                expect(await OrderStatusLog.count({ where: { OrderId: createdOrder.id } })).toBe(logCount)
                expect((await getLatestOrderChangeLog())?.id).toBe(changeLogId)
                await effects.drain()
                expect(mockEmailService.sendTemplate).not.toHaveBeenCalled()
            }
        )

        it('preserves a retained commitment and rejects replacement or quantity below it', async () => {
            const [item] = await getOrderItems()
            await item.update({ qtyProductionPlanned: 4 })
            const data = await savedPayload()
            data.items[0].quantity = 6
            await executeAsAdmin({ data })
            expect((await getOrderItems())[0]).toMatchObject({
                id: item.id, quantity: 6, qtyProductionPlanned: 4,
            })
            const blocked = { num: 400, message: langHelper.t('OrderProductionAllocationUpdateBlocked') }
            await expect(executeAsAdmin({ data: {
                ...data, items: [{ ...data.items[0], quantity: 3 }],
            } })).rejects.toMatchObject(blocked)
            await expect(executeAsAdmin({ data: {
                ...data, items: [{ ...data.items[0], lengthMm: 4000 }],
            } })).rejects.toMatchObject(blocked)
            await expect(executeAsAdmin({ data: {
                ...data, items: [{ ProductMasterId: accessoryProduct.id, quantity: 1, displayOrder: 1 }],
            } })).rejects.toMatchObject(blocked)
            expect((await getOrderItems())[0]).toMatchObject({
                id: item.id, lengthMm: 3000, quantity: 6, qtyProductionPlanned: 4,
            })
        })

        it('still validates the delivery window when the dates of a confirmed SO change', async () => {
            const data = await savedPayload()
            const where = { id: createdOrder.id }
            await DB_PRIMARY.Order.update({ status: ORDER.STATUS.ORDER_CONFIRMED }, { where })
            const before = (await DB_PRIMARY.Order.findByPk(createdOrder.id))!.toJSON()
            await expect(executeAsAdmin({ data: {
                ...data, deliveryStartDate: '2000-01-01', deliveryEndDate: '2000-01-02',
            } })).rejects.toMatchObject({ num: 400, message: langHelper.t('DeliveryStartDateTooEarly') })
            expect((await DB_PRIMARY.Order.findByPk(createdOrder.id))!.toJSON()).toEqual(before)
        })
    })

    describe('Revision Submit Flow', () => {
        it('should change rejected status back to order_created on revision submit', async () => {
            const { Order, OrderStatusLog, Notification } = (global as any).DB_PRIMARY
            await Order.update(
                { status: ORDER.STATUS.ORDER_REJECTED_BY_ADMIN, rejectNote: 'Needs revision' },
                { where: { id: createdOrder.id } }
            )

            const updateData = validUpdateData()
            updateData.isRevisionSubmit = true

            await executeAsCustomer({ data: updateData })

            const order = await Order.findByPk(createdOrder.id)
            expect(order.status).toBe(ORDER.STATUS.ORDER_CREATED)
            expect(order.rejectNote).toBeNull()

            const logs = await OrderStatusLog.findAll({
                where: { OrderId: createdOrder.id },
                order: [['id', 'DESC']],
            })
            expect(logs.length).toBeGreaterThanOrEqual(2)

            const revisionLog = logs.find(
                (log: any) => log.fromStatus === ORDER.STATUS.ORDER_REJECTED_BY_ADMIN
            )
            expect(revisionLog).toBeDefined()
            expect(revisionLog.toStatus).toBe(ORDER.STATUS.ORDER_CREATED)
            expect(revisionLog.note).toBe(
                getOrderTransitionNote(ORDER_TRANSITION_NOTE.REVISION_SUBMITTED)
            )

            const notifications = await Notification.findAll({
                where: { RefId: String(createdOrder.id), type: 'ORDER_REVISION_SUBMITTED' },
            })
            expect(notifications.length).toBe(1)
            expect(notifications[0].UserId).toBe(approverAccount.id)

            await waitForEmailTemplate('orderUpdated')
            expect(mockEmailService.sendTemplate).toHaveBeenCalledWith(
                'orderUpdated',
                expect.objectContaining({
                    to: [approverEmail],
                })
            )

            const changeLog = await getLatestOrderChangeLog()
            expect(changeLog.changeType).toBe(ORDER_CHANGE_LOG_CHANGE_TYPE.REVISION_SUBMITTED)
            expect(changeLog.ActionByAccountId).toBe(customerAccount.id)
        })

        it('should not change status when isRevisionSubmit is false', async () => {
            const { Order } = (global as any).DB_PRIMARY
            await Order.update(
                { status: ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER },
                { where: { id: createdOrder.id } }
            )

            const updateData = validUpdateData()
            updateData.isRevisionSubmit = false

            await executeAsCustomer({ data: updateData })

            const order = await Order.findByPk(createdOrder.id)
            expect(order.status).toBe(ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER)
            expect(mockEmailService.sendTemplate).not.toHaveBeenCalled()
        })

        it('rejects confirmed customer edit with an existing allowance and no dependencies', async () => {
            const { Order, OrderStatusLog } = DB_PRIMARY
            const where = { id: createdOrder.id }
            await Order.update({ status: ORDER.STATUS.ORDER_CONFIRMED, isCustomerEditAllowed: true,
                customerEditAllowedByAccountId: adminAccount.id }, { where })
            const before = (await Order.findByPk(createdOrder.id))!.toJSON()
            const logCount = await OrderStatusLog.count({ where: { OrderId: createdOrder.id } })

            await expect(executeAsCustomer({})).rejects.toMatchObject({
                num: 400, message: langHelper.t('OrderNotEditable'),
            })

            expect((await Order.findByPk(createdOrder.id))!.toJSON()).toEqual(before)
            expect(await OrderStatusLog.count({ where: { OrderId: createdOrder.id } })).toBe(logCount)
            expect(await getLatestOrderChangeLog()).toBeNull()
            await effects.drain()
            expect(mockEmailService.sendTemplate).not.toHaveBeenCalled()
        })

        it('should not send order-updated email for normal edit while status remains order_created', async () => {
            await executeAsCustomer({ data: validUpdateData() })

            expect(mockEmailService.sendTemplate).not.toHaveBeenCalled()
        })
    })
})
