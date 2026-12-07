/**
 * Truck Integration Tests
 * Tests CRUD, soft-delete, restore, and truck-specific business rules
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ORDER, ROLE_ID } from '../../../../src/constants/AppConstants'
import {
    bulkRestoreTruckUseCase,
    bulkSoftDeleteTruckUseCase,
    createTruckUseCase,
    getTruckUseCase,
    listTrucksUseCase,
    restoreTruckUseCase,
    softDeleteTruckUseCase,
    updateTruckUseCase,
} from '../../../../src/usecases/truck'
import {
    assignProductsToProject,
    createTestCustomer,
    createTestCustomerAccount,
    createTestOrder,
    createTestPanelProduct,
    createTestPendingUploadWithFile,
    createTestProject,
    createTestSystemSetting,
    createTestTruck,
} from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'

const getDb = () => (global as any).DB_PRIMARY

const createTruckImageUpload = async (objectKey: string) => {
    return createTestPendingUploadWithFile('test-account-id', {
        objectKey,
        contentType: 'image/jpeg',
        originalName: 'truck.jpg',
        isPublic: true,
    })
}

describe('Truck', () => {
    describe('CreateTruckUseCase', () => {
        beforeEach(async () => {
            await cleanTablesAndReseed('tb_truck', 'tb_upload')
        })

        it('should create a new truck with all required fields', async () => {
            const upload = await createTruckImageUpload('temp/trucks/image/truck-001.jpg')
            const result = await createTruckUseCase.execute({
                ImageUploadId: upload.id,
                size: 'MEDIUM',
                maxLoadTon: 12.5,
                belowToleranceTon: 1.5,
                aboveToleranceTon: 2.5,
            })

            expect(result.id).toBeDefined()
            expect(result.id.length).toBe(36)
            expect(result.belowToleranceTon).toBe(1.5)
            expect(result.aboveToleranceTon).toBe(2.5)
        })

        it('should create truck with default status ACTIVE', async () => {
            const upload = await createTruckImageUpload('temp/trucks/image/truck-default.jpg')
            const result = await createTruckUseCase.execute({
                ImageUploadId: upload.id,
                size: 'STANDARD',
                maxLoadTon: 5.0,
                belowToleranceTon: 0,
                aboveToleranceTon: 0,
            })

            const { Truck } = getDb()
            const truck = await Truck.findByPk(result.id)
            expect(truck.status).toBe('ACTIVE')
        })

        it('should reject duplicate size + maxLoadTon when an active truck already exists', async () => {
            const upload1 = await createTruckImageUpload('temp/trucks/image/dup-1.jpg')
            await createTruckUseCase.execute({
                ImageUploadId: upload1.id,
                size: 'STANDARD',
                maxLoadTon: 5.0,
                belowToleranceTon: 0,
                aboveToleranceTon: 0,
            })

            const upload2 = await createTruckImageUpload('temp/trucks/image/dup-2.jpg')
            await expect(
                createTruckUseCase.execute({
                    ImageUploadId: upload2.id,
                    size: 'STANDARD',
                    maxLoadTon: 5.0,
                    belowToleranceTon: 1,
                    aboveToleranceTon: 1,
                })
            ).rejects.toThrow()
        })

        it('should suggest restore when the same config exists in deleted data', async () => {
            const existingTruck = await createTestTruck({
                size: 'MEDIUM',
                maxLoadTon: 10,
            })

            await softDeleteTruckUseCase.execute(existingTruck.id)

            const upload = await createTruckImageUpload('temp/trucks/image/dup-deleted.jpg')
            await expect(
                createTruckUseCase.execute({
                    ImageUploadId: upload.id,
                    size: 'MEDIUM',
                    maxLoadTon: 10,
                    belowToleranceTon: 0,
                    aboveToleranceTon: 0,
                })
            ).rejects.toThrow(/restore/i)
        })
    })

    describe('GetTruckUseCase', () => {
        beforeEach(async () => {
            await cleanTablesAndReseed('tb_truck', 'tb_upload')
        })

        it('should get truck by id', async () => {
            const upload = await createTruckImageUpload('temp/trucks/image/get-1.jpg')
            const created = await createTruckUseCase.execute({
                ImageUploadId: upload.id,
                size: 'MEDIUM',
                maxLoadTon: 15.0,
                belowToleranceTon: 2,
                aboveToleranceTon: 3,
            })

            const result = await getTruckUseCase.execute({ id: created.id })

            expect(result.id).toBe(created.id)
            expect(result.size).toBe('MEDIUM')
            expect(result.maxLoadTon).toBe(15.0)
            expect(result.belowToleranceTon).toBe(2)
            expect(result.aboveToleranceTon).toBe(3)
            expect(result.ImageUpload).not.toBeNull()
            expect(result.ImageUpload.id).toBe(upload.id)
            expect(result.ImageUpload.url).toBeDefined()
        })

        it('should throw error for non-existent truck', async () => {
            await expect(
                getTruckUseCase.execute({ id: '00000000-0000-0000-0000-000000000000' })
            ).rejects.toThrow('Truck')
        })
    })

    describe('ListTrucksUseCase', () => {
        beforeEach(async () => {
            await cleanTablesAndReseed('tb_truck', 'tb_upload')
        })

        it('should list all trucks with pagination', async () => {
            const uploadA = await createTruckImageUpload('temp/trucks/image/list-a.jpg')
            const uploadB = await createTruckImageUpload('temp/trucks/image/list-b.jpg')
            const uploadC = await createTruckImageUpload('temp/trucks/image/list-c.jpg')

            await createTruckUseCase.execute({ ImageUploadId: uploadA.id, size: 'STANDARD', maxLoadTon: 5.0, belowToleranceTon: 0.5, aboveToleranceTon: 1.5 })
            await createTruckUseCase.execute({ ImageUploadId: uploadB.id, size: 'MEDIUM', maxLoadTon: 10.0, belowToleranceTon: 1, aboveToleranceTon: 2 })
            await createTruckUseCase.execute({ ImageUploadId: uploadC.id, size: 'LARGE', maxLoadTon: 25.0, belowToleranceTon: 2.5, aboveToleranceTon: 3.5 })

            const result = await listTrucksUseCase.execute({})

            expect(result.count).toBe(3)
            expect(result.records.length).toBe(3)
            expect(result.page).toBe(1)
            expect(result.pageSize).toBe(10)
            expect(result.records[0].belowToleranceTon).toBeDefined()
            expect(result.records[0].aboveToleranceTon).toBeDefined()
            expect(result.records[0].ImageUpload).not.toBeNull()
            expect(result.records[0].ImageUpload.url).toBeDefined()
        })

        it('should filter by size', async () => {
            const uploadA = await createTruckImageUpload('temp/trucks/image/filter-a.jpg')
            const uploadB = await createTruckImageUpload('temp/trucks/image/filter-b.jpg')

            await createTruckUseCase.execute({ ImageUploadId: uploadA.id, size: 'STANDARD', maxLoadTon: 5.0, belowToleranceTon: 0, aboveToleranceTon: 0 })
            await createTruckUseCase.execute({ ImageUploadId: uploadB.id, size: 'LARGE', maxLoadTon: 25.0, belowToleranceTon: 0, aboveToleranceTon: 0 })

            const result = await listTrucksUseCase.execute({ size: 'STANDARD' })

            expect(result.count).toBe(1)
            expect(result.records[0].size).toBe('STANDARD')
        })

        it('should filter by status', async () => {
            const uploadA = await createTruckImageUpload('temp/trucks/image/status-a.jpg')
            const uploadB = await createTruckImageUpload('temp/trucks/image/status-b.jpg')

            await createTruckUseCase.execute({ ImageUploadId: uploadA.id, size: 'STANDARD', maxLoadTon: 5.0, belowToleranceTon: 0, aboveToleranceTon: 0, status: 'ACTIVE' })
            await createTruckUseCase.execute({ ImageUploadId: uploadB.id, size: 'MEDIUM', maxLoadTon: 10.0, belowToleranceTon: 0, aboveToleranceTon: 0, status: 'INACTIVE' })

            const result = await listTrucksUseCase.execute({ status: 'INACTIVE' })

            expect(result.count).toBe(1)
            expect(result.records[0].status).toBe('INACTIVE')
        })

        it('should order by maxLoadTon ASC', async () => {
            const uploadA = await createTruckImageUpload('temp/trucks/image/order-a.jpg')
            const uploadB = await createTruckImageUpload('temp/trucks/image/order-b.jpg')
            const uploadC = await createTruckImageUpload('temp/trucks/image/order-c.jpg')

            await createTruckUseCase.execute({ ImageUploadId: uploadA.id, size: 'LARGE', maxLoadTon: 30.0, belowToleranceTon: 0, aboveToleranceTon: 0 })
            await createTruckUseCase.execute({ ImageUploadId: uploadB.id, size: 'STANDARD', maxLoadTon: 5.0, belowToleranceTon: 0, aboveToleranceTon: 0 })
            await createTruckUseCase.execute({ ImageUploadId: uploadC.id, size: 'MEDIUM', maxLoadTon: 15.0, belowToleranceTon: 0, aboveToleranceTon: 0 })

            const result = await listTrucksUseCase.execute({})

            expect(result.records[0].maxLoadTon).toBe(5.0)
            expect(result.records[1].maxLoadTon).toBe(15.0)
            expect(result.records[2].maxLoadTon).toBe(30.0)
        })
    })

    describe('UpdateTruckUseCase', () => {
        beforeEach(async () => {
            await cleanTablesAndReseed('tb_truck', 'tb_upload')
        })

        it('should update truck fields', async () => {
            const upload1 = await createTruckImageUpload('temp/trucks/image/update-1.jpg')
            const created = await createTruckUseCase.execute({
                ImageUploadId: upload1.id,
                size: 'STANDARD',
                maxLoadTon: 5.0,
                belowToleranceTon: 0.5,
                aboveToleranceTon: 1,
                status: 'ACTIVE',
            })

            const upload2 = await createTruckImageUpload('temp/trucks/image/update-2.jpg')
            await updateTruckUseCase.execute(
                { id: created.id },
                {
                    ImageUploadId: upload2.id,
                    size: 'LARGE',
                    maxLoadTon: 30.0,
                    belowToleranceTon: 2,
                    aboveToleranceTon: 3,
                    status: 'INACTIVE',
                }
            )

            const { Truck, Upload } = getDb()
            const updated = await Truck.findByPk(created.id)
            expect(updated.size).toBe('LARGE')
            expect(Number(updated.maxLoadTon)).toBe(30.0)
            expect(Number(updated.belowToleranceTon)).toBe(2)
            expect(Number(updated.aboveToleranceTon)).toBe(3)
            expect(updated.status).toBe('INACTIVE')
            expect(updated.ImageUploadId).toBe(upload2.id)

            const oldUpload = await Upload.findByPk(upload1.id)
            expect(oldUpload.status).toBe('DELETED')
        })

        it('should reject update when another active truck already uses the same config', async () => {
            const truckA = await createTestTruck({ size: 'STANDARD', maxLoadTon: 5 })
            const truckB = await createTestTruck({ size: 'LARGE', maxLoadTon: 20 })

            await expect(
                updateTruckUseCase.execute(
                    { id: truckB.id },
                    {
                        ImageUploadId: truckB.ImageUploadId,
                        size: 'STANDARD',
                        maxLoadTon: 5,
                        belowToleranceTon: 1,
                        aboveToleranceTon: 1,
                        status: 'ACTIVE',
                    }
                )
            ).rejects.toThrow()

            expect(truckA.id).toBeDefined()
        })

        it('should suggest restore when updating to a config owned by a deleted truck', async () => {
            const deletedTruck = await createTestTruck({ size: 'MEDIUM', maxLoadTon: 10 })
            const activeTruck = await createTestTruck({ size: 'LARGE', maxLoadTon: 20 })

            await softDeleteTruckUseCase.execute(deletedTruck.id)

            await expect(
                updateTruckUseCase.execute(
                    { id: activeTruck.id },
                    {
                        ImageUploadId: activeTruck.ImageUploadId,
                        size: 'MEDIUM',
                        maxLoadTon: 10,
                        belowToleranceTon: 0,
                        aboveToleranceTon: 0,
                        status: 'ACTIVE',
                    }
                )
            ).rejects.toThrow(/restore/i)
        })

        it('should throw error for non-existent truck', async () => {
            await expect(
                updateTruckUseCase.execute(
                    { id: '00000000-0000-0000-0000-000000000000' },
                    {
                        size: 'STANDARD',
                        maxLoadTon: 5.0,
                        belowToleranceTon: 0,
                        aboveToleranceTon: 0,
                        status: 'ACTIVE',
                    }
                )
            ).rejects.toThrow('Truck')
        })
    })

    describe('SoftDelete and Restore Truck', () => {
        let customer: { id: string }
        let project: { id: string }
        let customerAccount: { id: string }
        let panelProduct: { id: string }

        const createDeliveryOrderForTruck = async (truckId: string, status?: string) => {
            const orders = await createTestOrder(
                {
                    projectId: project.id,
                    accountId: customerAccount.id,
                    truckId,
                    panelProductId: panelProduct.id,
                },
                {
                    fulfillmentMethod: ORDER.FULFILLMENT_METHOD.DELIVERY,
                    TruckId: truckId,
                }
            )

            if (status) {
                const { Order } = getDb()
                await Order.update({ status }, { where: { id: orders[0].id } })
            }

            return orders[0]
        }

        beforeAll(async () => {
            await cleanTablesAndReseed(
                'tb_notification',
                'tb_order_status_log',
                'tb_order_item',
                'tb_order',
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

            customer = await createTestCustomer()
            project = await createTestProject(customer.id)
            customerAccount = await createTestCustomerAccount(customer.id, {
                RoleId: ROLE_ID.CUSTOMER_CREATOR,
                ProjectIds: [project.id],
            })
            panelProduct = await createTestPanelProduct()

            await assignProductsToProject(project.id, [panelProduct.id])
        })

        beforeEach(async () => {
            await cleanTablesAndReseed(
                'tb_notification',
                'tb_order_status_log',
                'tb_order_item',
                'tb_order',
                'tb_truck'
            )
        })

        it('should soft-delete truck, hide it from default reads, and expose it via deleted scope', async () => {
            const truck = await createTestTruck({ size: 'MEDIUM', maxLoadTon: 10 })

            await softDeleteTruckUseCase.execute(truck.id)

            const { Truck } = getDb()
            const deleted = await Truck.findByPk(truck.id, { paranoid: false })

            expect(deleted).toBeDefined()
            expect(deleted.deletedAt).toBeTruthy()

            await expect(getTruckUseCase.execute({ id: truck.id })).rejects.toThrow()

            const deletedResult = await getTruckUseCase.execute({ id: truck.id }, 'deleted')
            expect(deletedResult.id).toBe(truck.id)
            expect(deletedResult.deletedAt).toBeTruthy()

            const defaultList = await listTrucksUseCase.execute({})
            expect(defaultList.records.find((record: any) => record.id === truck.id)).toBeUndefined()

            const deletedList = await listTrucksUseCase.execute({ deletedScope: 'deleted' })
            expect(deletedList.records.find((record: any) => record.id === truck.id)).toBeDefined()
        })

        it('should reject soft-delete when truck is assigned to delivery order not delivered', async () => {
            const truck = await createTestTruck({ size: 'MEDIUM', maxLoadTon: 10 })
            await createDeliveryOrderForTruck(truck.id, ORDER.STATUS.ORDER_CREATED)

            await expect(
                softDeleteTruckUseCase.execute(truck.id)
            ).rejects.toThrow(/active delivery order/i)
        })

        it('should allow soft-delete when truck is only assigned to delivered order', async () => {
            const truck = await createTestTruck({ size: 'MEDIUM', maxLoadTon: 10 })
            await createDeliveryOrderForTruck(truck.id, ORDER.STATUS.DELIVERED)

            await softDeleteTruckUseCase.execute(truck.id)

            const { Truck } = getDb()
            const deleted = await Truck.findByPk(truck.id, { paranoid: false })
            expect(deleted.deletedAt).toBeTruthy()
        })

        it('should restore a soft-deleted truck', async () => {
            const truck = await createTestTruck({ size: 'MEDIUM', maxLoadTon: 10 })

            await softDeleteTruckUseCase.execute(truck.id)
            await restoreTruckUseCase.execute(truck.id)

            const result = await getTruckUseCase.execute({ id: truck.id })
            expect(result.id).toBe(truck.id)
            expect(result.deletedAt).toBeNull()
        })

        it('should bulk soft-delete multiple trucks', async () => {
            const truckA = await createTestTruck({ size: 'STANDARD', maxLoadTon: 5 })
            const truckB = await createTestTruck({ size: 'LARGE', maxLoadTon: 25 })

            const result = await bulkSoftDeleteTruckUseCase.execute({
                ids: [truckA.id, truckB.id],
            })

            expect(result.count).toBe(2)

            const { Truck } = getDb()
            const rows = await Truck.findAll({
                where: { id: [truckA.id, truckB.id] },
                paranoid: false,
            })

            expect(rows).toHaveLength(2)
            rows.forEach((row: any) => {
                expect(row.deletedAt).toBeTruthy()
            })
        })

        it('should reject bulk soft-delete when one truck is assigned to delivery order not delivered', async () => {
            const blockedTruck = await createTestTruck({ size: 'MEDIUM', maxLoadTon: 10 })
            const safeTruck = await createTestTruck({ size: 'LARGE', maxLoadTon: 20 })

            await createDeliveryOrderForTruck(blockedTruck.id, ORDER.STATUS.ORDER_SENT)

            await expect(
                bulkSoftDeleteTruckUseCase.execute({
                    ids: [blockedTruck.id, safeTruck.id],
                })
            ).rejects.toThrow(/active delivery order/i)
        })

        it('should bulk restore multiple soft-deleted trucks', async () => {
            const truckA = await createTestTruck({ size: 'STANDARD', maxLoadTon: 5 })
            const truckB = await createTestTruck({ size: 'LARGE', maxLoadTon: 25 })

            await bulkSoftDeleteTruckUseCase.execute({
                ids: [truckA.id, truckB.id],
            })

            const result = await bulkRestoreTruckUseCase.execute({
                ids: [truckA.id, truckB.id],
            })

            expect(result.count).toBe(2)

            const activeList = await listTrucksUseCase.execute({})
            expect(activeList.records.find((record: any) => record.id === truckA.id)).toBeDefined()
            expect(activeList.records.find((record: any) => record.id === truckB.id)).toBeDefined()
        })
    })
})
