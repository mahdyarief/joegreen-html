/**
 * Dropdown Integration Tests
 * Tests for dropdown endpoints: roles, customers, projects, trucks, orders, product masters
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach, vi } from 'vitest'
import {
    listRolesDropdownUseCase,
    listCustomersDropdownUseCase,
    listProjectsDropdownUseCase,
    listTrucksDropdownUseCase,
    listOrdersDropdownUseCase,
    listOrderItemsDropdownUseCase,
    listProductMastersDropdownUseCase,
} from '../../../../src/usecases/dropdown'
import {
    createTestCustomer,
    createTestInternalAccount,
    createTestProject,
    createTestCustomerAccount,
    createTestTruck,
    createTestPanelProduct,
    createTestAccessoryProduct,
    createTestOrder,
    clearOrderTestState,
    assignProductsToProject,
    ROLE_ID,
    assignPermissionToRole,
    createTestRole,
} from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'
import config from '../../../../src/config/AllConfig'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { DROPDOWN_CONTEXT, ORDER, OrderStatusType } from '../../../../src/constants/AppConstants'
import { langHelper } from '../../../../src/helpers/LangHelper'
import { trackBackgroundEffects } from '../../../mocks/TrackBackgroundEffects'
import { listPlanningSalesOrderCandidatesUseCase } from '../../../../src/usecases/productionPlanning/ListPlanningSalesOrderCandidatesUseCase'
import { v7 as uuidv7 } from 'uuid'

// Shared cleanup list; the planning suite truncates once so its read-only masters can be reused.
const DROPDOWN_TEST_TABLES = [
    'tb_order_item',
    'tb_order',
    'tb_project_bso_line_product',
    'tb_project_allowed_product',
    'tb_project_account',
    'tb_account',
    'tb_project',
    'tb_bc_blanket_sales_order_lines',
    'tb_bc_blanket_sales_orders',
    'tb_item',
    'tb_customer',
    'tb_truck',
    'tb_upload',
    'tb_product_master',
    'tb_sequence',
]

async function setupOrderDropdownBase(overrides: { projectIds?: string[] } = {}) {
    const customer = await createTestCustomer()
    const project = await createTestProject(customer.id)
    const account = await createTestCustomerAccount(customer.id, {
        RoleId: ROLE_ID.CUSTOMER_CREATOR,
        ProjectIds: overrides.projectIds || [project.id],
    })
    const truck = await createTestTruck()
    const panel = await createTestPanelProduct()

    await assignProductsToProject(project.id, [panel.id])

    return { customer, project, account, truck, panel }
}

async function createOrderForDropdown(params: {
    projectId: string
    accountId: string
    truckId: string
    panelProductId: string
    customerPoNumber?: string
}) {
    const orders = await createTestOrder({
        projectId: params.projectId,
        accountId: params.accountId,
        truckId: params.truckId,
        panelProductId: params.panelProductId,
    })

    if (params.customerPoNumber) {
        const { Order } = (global as any).DB_PRIMARY
        await Order.update(
            { customerPoNumber: params.customerPoNumber },
            { where: { id: orders[0].id } }
        )
        orders[0].customerPoNumber = params.customerPoNumber
    }

    return orders
}

async function createProjectsForCustomer(
    customerId: string,
    projects: Array<{ name: string, status?: 'ACTIVE' | 'INACTIVE', siteAddress?: string }>
) {
    return Promise.all(projects.map((item) => createTestProject(customerId, {
        name: item.name,
        status: item.status || 'ACTIVE',
        siteAddress: item.siteAddress || 'Address',
    })))
}

async function createActiveAndInactiveTruck() {
    const active = await createTestTruck({
        size: 'STANDARD',
        maxLoadTon: 5,
        status: 'ACTIVE',
    })
    const inactive = await createTestTruck({
        size: 'MEDIUM',
        maxLoadTon: 10,
        status: 'INACTIVE',
    })
    return { active, inactive }
}

describe('Dropdown', () => {
    let eligibleGuideRoleId: string
    let ineligibleGuideRoleId: string
    let guideRoleSearch: string
    let eligibleGuideRoleName: string

    beforeAll(async () => {
        const permission = await DB_PRIMARY.Permission.findOne({
            where: { code: PERMISSION_CODE.SETTINGS.USER_GUIDE.READ },
            attributes: ['id'],
        })
        if (!permission) throw new Error('User Guide READ permission baseline missing')

        guideRoleSearch = `Guide ${uuidv7().slice(-8)}`
        eligibleGuideRoleName = `${guideRoleSearch} Eligible`
        const eligible = await createTestRole({ name: eligibleGuideRoleName, roleType: 'EXTERNAL' })
        const ineligible = await createTestRole({ name: `${guideRoleSearch} Ineligible`, roleType: 'EXTERNAL' })
        const deleted = await createTestRole({ name: `${guideRoleSearch} Deleted`, roleType: 'EXTERNAL' })
        await assignPermissionToRole(eligible.id, permission.id)
        await assignPermissionToRole(deleted.id, permission.id)
        await deleted.destroy()
        eligibleGuideRoleId = eligible.id
        ineligibleGuideRoleId = ineligible.id
    })

    beforeEach(async () => {
        await cleanTablesAndReseed(...DROPDOWN_TEST_TABLES)
    })

    // ============================================
    // ROLES DROPDOWN
    // ============================================
    describe('ListRolesDropdown', () => {
        it('preserves role-only results when permissionCode is omitted', async () => {
            const result = await listRolesDropdownUseCase.execute({ search: guideRoleSearch, pageSize: 20 })
            expect(result.map((role) => role.id)).toEqual(expect.arrayContaining([
                eligibleGuideRoleId, ineligibleGuideRoleId,
            ]))
            expect(result.every((role) => Object.keys(role).sort().join(',') === 'id,name,roleType')).toBe(true)
            expect(result.map((role) => role.name)).not.toContain(`${guideRoleSearch} Deleted`)
        })

        it('filters active roles by effective READ permission and projects roleType', async () => {
            const result = await listRolesDropdownUseCase.execute({
                permissionCode: `  ${PERMISSION_CODE.SETTINGS.USER_GUIDE.READ}  `,
                search: guideRoleSearch,
                roleType: 'EXTERNAL',
                pageSize: 20,
            })
            expect(result).toEqual([{
                id: eligibleGuideRoleId,
                name: eligibleGuideRoleName,
                roleType: 'EXTERNAL',
            }])
        })

        it('rejects an overlong permission code before querying roles', async () => {
            await expect(listRolesDropdownUseCase.execute({ permissionCode: 'x'.repeat(121) }))
                .rejects.toMatchObject({ num: 422 })
        })

        it('should return all roles', async () => {
            const result = await listRolesDropdownUseCase.execute({})

            expect(Array.isArray(result)).toBe(true)
            expect(result.length).toBeGreaterThan(0)

            // Verify each role has id and name
            result.forEach((role: any) => {
                expect(role.id).toBeDefined()
                expect(role.name).toBeDefined()
            })
        })

        it('should filter roles by search', async () => {
            const result = await listRolesDropdownUseCase.execute({ search: 'Admin' })

            expect(Array.isArray(result)).toBe(true)
            result.forEach((role: any) => {
                expect(role.name.toLowerCase()).toContain('admin')
            })
        })

        it('should limit results when pageSize provided', async () => {
            const result = await listRolesDropdownUseCase.execute({ pageSize: 2 })

            expect(result.length).toBeLessThanOrEqual(2)
        })

        it('should reject pageSize above configured dropdown max', async () => {
            await expect(
                listRolesDropdownUseCase.execute({
                    pageSize: config.env.DROPDOWN_MAX_PAGE_SIZE + 1,
                })
            ).rejects.toThrow()
        })

        it('should filter roles by roleType INTERNAL', async () => {
            const result = await listRolesDropdownUseCase.execute({ roleType: 'INTERNAL' })

            const ids = result.map((r: any) => r.id)
            expect(ids).toContain(ROLE_ID.ADMIN)
            expect(ids).not.toContain(ROLE_ID.CUSTOMER_CREATOR)
            expect(ids).not.toContain(ROLE_ID.CUSTOMER_APPROVER)
        })

        it('should filter roles by roleType EXTERNAL', async () => {
            const result = await listRolesDropdownUseCase.execute({ roleType: 'EXTERNAL' })

            const ids = result.map((r: any) => r.id)
            expect(ids).toContain(ROLE_ID.CUSTOMER_CREATOR)
            expect(ids).toContain(ROLE_ID.CUSTOMER_APPROVER)
            expect(ids).not.toContain(ROLE_ID.ADMIN)
        })
    })

    // ============================================
    // CUSTOMERS DROPDOWN
    // ============================================
    describe('ListCustomersDropdown', () => {
        it('should return only active customers', async () => {
            await createTestCustomer({
                company: 'Active Customer',
                name: 'Active Contact',
                email: 'active@test.com',
                status: 'ACTIVE',
            })

            await createTestCustomer({
                company: 'Inactive Customer',
                name: 'Inactive Contact',
                email: 'inactive@test.com',
                status: 'INACTIVE',
            })

            const result = await listCustomersDropdownUseCase.execute({})
            // console.log('result', result)

            expect(result.length).toBe(1)
            expect(result[0].company).toBe('Active Customer')

            // Verify response fields
            expect(result[0].id).toBeDefined()
            expect(result[0].registrationNumber).toBeDefined()
            expect(result[0].company).toBeDefined()
            expect(result[0].name).toBeDefined()
        })

        it('should filter customers by search (company)', async () => {
            await createTestCustomer({ company: 'Alpha Corp' })
            await createTestCustomer({ company: 'Beta Industries' })

            const result = await listCustomersDropdownUseCase.execute({ search: 'Alpha' })

            expect(result.length).toBe(1)
            expect(result[0].company).toBe('Alpha Corp')
        })

        it('should filter customers by search (registrationNumber)', async () => {
            const customer = await createTestCustomer({ company: 'Test Corp' })

            const result = await listCustomersDropdownUseCase.execute({
                search: customer.registrationNumber
            })

            expect(result.length).toBe(1)
            expect(result[0].registrationNumber).toBe(customer.registrationNumber)
        })

        it('should limit results when pageSize provided', async () => {
            await createTestCustomer({ company: 'Customer 1' })
            await createTestCustomer({ company: 'Customer 2' })
            await createTestCustomer({ company: 'Customer 3' })

            const result = await listCustomersDropdownUseCase.execute({ pageSize: 2 })

            expect(result.length).toBe(2)
        })
    })

    // ============================================
    // PROJECTS DROPDOWN
    // ============================================
    describe('ListProjectsDropdown', () => {
        it('should return only active projects for given CustomerId', async () => {
            const customer = await createTestCustomer()

            await createProjectsForCustomer(customer.id, [
                { name: 'Active Project', status: 'ACTIVE' },
                { name: 'Inactive Project', status: 'INACTIVE' },
            ])

            const result = await listProjectsDropdownUseCase.execute({ CustomerId: customer.id })

            expect(result.length).toBe(1)
            expect(result[0].name).toBe('Active Project')

            // Verify response fields
            expect(result[0].id).toBeDefined()
            expect(result[0].code).toBeDefined()
            expect(result[0].name).toBeDefined()
            expect(result[0].CustomerId).toBe(customer.id)
        })

        it('should filter projects by search (name)', async () => {
            const customer = await createTestCustomer()

            await createProjectsForCustomer(customer.id, [
                { name: 'Project Alpha' },
                { name: 'Project Beta' },
            ])

            const result = await listProjectsDropdownUseCase.execute({
                CustomerId: customer.id,
                search: 'Alpha',
            })

            expect(result.length).toBe(1)
            expect(result[0].name).toBe('Project Alpha')
        })

        it('should filter projects by search (code)', async () => {
            const customer = await createTestCustomer()

            const project = await createTestProject(customer.id, {
                name: 'Test Project',
                siteAddress: 'Address',
                status: 'ACTIVE',
            })

            const result = await listProjectsDropdownUseCase.execute({
                CustomerId: customer.id,
                search: project.code,
            })

            expect(result.length).toBe(1)
            expect(result[0].code).toBe(project.code)
        })

        it('should only return projects for specified CustomerId', async () => {
            const customer1 = await createTestCustomer({ company: 'Company 1' })
            const customer2 = await createTestCustomer({ company: 'Company 2' })

            await createProjectsForCustomer(customer1.id, [{ name: 'Customer 1 Project' }])
            await createProjectsForCustomer(customer2.id, [{ name: 'Customer 2 Project' }])

            const result = await listProjectsDropdownUseCase.execute({ CustomerId: customer1.id })

            expect(result.length).toBe(1)
            expect(result[0].name).toBe('Customer 1 Project')
            expect(result[0].CustomerId).toBe(customer1.id)
        })

        it('should require CustomerId', async () => {
            await expect(
                listProjectsDropdownUseCase.execute({})
            ).rejects.toThrow()
        })
    })

    // ============================================
    // TRUCKS DROPDOWN
    // ============================================
    describe('ListTrucksDropdown', () => {
        it('should return only active trucks by default', async () => {
            const { active: activeTruck } = await createActiveAndInactiveTruck()

            const result = await listTrucksDropdownUseCase.execute({})

            expect(result.length).toBe(1)
            expect(result[0].id).toBe(activeTruck.id)
            expect(result[0].status).toBe('ACTIVE')
            expect(result[0].belowToleranceTon).toBeDefined()
            expect(result[0].aboveToleranceTon).toBeDefined()
            expect(result[0].ImageUpload).not.toBeNull()
            expect(result[0].ImageUpload!.url).toBeDefined()
        })

        it('should filter by size', async () => {
            await createTestTruck({
                size: 'STANDARD',
                maxLoadTon: 5,
            })
            await createTestTruck({
                size: 'LARGE',
                maxLoadTon: 20,
            })

            const result = await listTrucksDropdownUseCase.execute({ size: 'STANDARD' })

            expect(result.length).toBe(1)
            expect(result[0].size).toBe('STANDARD')
            expect(result[0].belowToleranceTon).toBeDefined()
            expect(result[0].aboveToleranceTon).toBeDefined()
            expect(result[0].ImageUpload).not.toBeNull()
            expect(result[0].ImageUpload!.url).toBeDefined()
        })

        it('should filter by maxLoadTon (<=)', async () => {
            await createTestTruck({
                size: 'STANDARD',
                maxLoadTon: 5,
            })
            await createTestTruck({
                size: 'LARGE',
                maxLoadTon: 20,
            })

            // Should find trucks <= 10 tons
            const result = await listTrucksDropdownUseCase.execute({ maxLoadTon: 10 })

            expect(result.length).toBe(1)
            expect(result[0].maxLoadTon).toBe(5)
            expect(result[0].belowToleranceTon).toBeDefined()
            expect(result[0].aboveToleranceTon).toBeDefined()
            expect(result[0].ImageUpload).not.toBeNull()
            expect(result[0].ImageUpload!.url).toBeDefined()
        })

        it('should filter by status explicitly', async () => {
            await createActiveAndInactiveTruck()

            const result = await listTrucksDropdownUseCase.execute({ status: 'INACTIVE' })

            expect(result.length).toBe(1)
            expect(result[0].status).toBe('INACTIVE')
            expect(result[0].belowToleranceTon).toBeDefined()
            expect(result[0].aboveToleranceTon).toBeDefined()
            expect(result[0].ImageUpload).not.toBeNull()
            expect(result[0].ImageUpload!.url).toBeDefined()
        })
    })

    // ============================================
    // ORDERS DROPDOWN
    // ============================================
    describe('ListOrdersDropdown', () => {
        it('should return orders with correct fields', async () => {
            const { project, account, truck, panel } = await setupOrderDropdownBase()

            await createOrderForDropdown({
                projectId: project.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panel.id,
                customerPoNumber: 'PO-DROPDOWN-001',
            })

            // Act
            const result = await listOrdersDropdownUseCase.execute({})

            // Assert
            expect(result.length).toBe(1)
            expect(result[0].id).toBeDefined()
            expect(result[0].orderCode).toMatch(new RegExp(`^${project.code}/2026/01/\\d{6}$`))
            expect(result[0].customerPoNumber).toBe('PO-DROPDOWN-001')
            expect(result[0].ProjectId).toBe(project.id)
            expect(result[0].status).toBe('order_created')
            expect(result[0].CreatedByAccountId).toBe(account.id)
            expect(result[0].createdAt).toBeDefined()
        })

        it('should search by orderCode', async () => {
            const { project, account, truck, panel } = await setupOrderDropdownBase()

            const orders = await createOrderForDropdown({
                projectId: project.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panel.id,
            })
            const orderCode = orders[0].orderCode

            // Act
            const result = await listOrdersDropdownUseCase.execute({ search: orderCode })

            // Assert
            expect(result.length).toBe(1)
            expect(result[0].orderCode).toBe(orderCode)
        })

        it('should search by customerPoNumber', async () => {
            const { project, account, truck, panel } = await setupOrderDropdownBase()

            await createOrderForDropdown({
                projectId: project.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panel.id,
                customerPoNumber: 'PO-DROPDOWN-SEARCH-001',
            })

            const result = await listOrdersDropdownUseCase.execute({
                search: 'DROPDOWN-SEARCH',
            })

            expect(result.length).toBe(1)
            expect(result[0].customerPoNumber).toBe('PO-DROPDOWN-SEARCH-001')
        })

        it('should filter by ProjectId', async () => {
            // Arrange - 2 projects with 1 order each
            const customer = await createTestCustomer()
            const project1 = await createTestProject(customer.id, { name: 'Project 1' })
            const project2 = await createTestProject(customer.id, { name: 'Project 2' })
            const account = await createTestCustomerAccount(customer.id, {
                ProjectIds: [project1.id, project2.id],
            })
            const truck = await createTestTruck()
            const panel = await createTestPanelProduct()
            await assignProductsToProject(project1.id, [panel.id])
            await assignProductsToProject(project2.id, [panel.id])

            await createOrderForDropdown({
                projectId: project1.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panel.id,
            })
            await createOrderForDropdown({
                projectId: project2.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panel.id,
            })

            // Act
            const result = await listOrdersDropdownUseCase.execute({ ProjectId: project1.id })

            // Assert
            expect(result.length).toBe(1)
            expect(result[0].ProjectId).toBe(project1.id)
        })

        it('should filter by status', async () => {
            const { project, account, truck, panel } = await setupOrderDropdownBase()

            await createOrderForDropdown({
                projectId: project.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panel.id,
            })

            // Act - filter by non-matching status
            const result = await listOrdersDropdownUseCase.execute({ status: 'delivered' })

            // Assert - should be empty since order is 'order_created'
            expect(result.length).toBe(0)
        })

        it('should return empty array when no orders exist', async () => {
            const result = await listOrdersDropdownUseCase.execute({})
            expect(result).toEqual([])
        })
    })

    // ============================================
    // ORDER ITEMS DROPDOWN
    // ============================================
    describe('ListOrderItemsDropdown', () => {
        it('should return order items with correct fields', async () => {
            const { project, account, truck, panel } = await setupOrderDropdownBase()
            const accessory = await createTestAccessoryProduct()
            await assignProductsToProject(project.id, [panel.id, accessory.id])

            const orders = await createTestOrder(
                {
                    projectId: project.id,
                    accountId: account.id,
                    truckId: truck.id,
                    panelProductId: panel.id,
                },
                {
                    items: [
                        { ProductMasterId: panel.id, lengthMm: 3000, quantity: 5 },
                        { ProductMasterId: accessory.id, quantity: 8 },
                    ],
                }
            )

            const result = await listOrderItemsDropdownUseCase.execute({
                params: { orderId: orders[0].id },
                query: {},
            })

            expect(result.length).toBe(2)
            result.forEach((item: any) => {
                expect(item.id).toBeDefined()
                expect(item.snapProductCode).toBeDefined()
                expect(item.snapProductName).toBeDefined()
                expect(['PANEL', 'ACCESSORY']).toContain(item.category)
                expect(typeof item.quantity).toBe('number')
                expect(Object.keys(item).sort()).toEqual([
                    'id', 'itemCode', 'ItemId', 'snapProductCode', 'snapProductName',
                    'snapDisplaySpecification', 'category', 'lengthMm', 'quantity',
                ].sort())
            })
        })

        it('should filter order items by search', async () => {
            const { project, account, truck, panel } = await setupOrderDropdownBase()

            const orders = await createTestOrder({
                projectId: project.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panel.id,
            })

            const allItems = await listOrderItemsDropdownUseCase.execute({
                params: { orderId: orders[0].id },
                query: {},
            })

            const keyword = allItems[0].snapProductCode.slice(0, 6)
            const filtered = await listOrderItemsDropdownUseCase.execute({
                params: { orderId: orders[0].id },
                query: { search: keyword },
            })

            expect(filtered.length).toBeGreaterThan(0)
            expect(
                filtered.every((item: any) =>
                    item.snapProductCode.includes(keyword)
                    || item.snapProductName.includes(keyword)
                    || (item.itemCode || '').includes(keyword)
                )
            ).toBe(true)
        })

        it('should limit order items when pageSize provided', async () => {
            const { project, account, truck, panel } = await setupOrderDropdownBase()
            const accessory = await createTestAccessoryProduct()
            await assignProductsToProject(project.id, [panel.id, accessory.id])

            const orders = await createTestOrder(
                {
                    projectId: project.id,
                    accountId: account.id,
                    truckId: truck.id,
                    panelProductId: panel.id,
                },
                {
                    items: [
                        { ProductMasterId: panel.id, lengthMm: 3000, quantity: 5 },
                        { ProductMasterId: accessory.id, quantity: 8 },
                    ],
                }
            )

            const result = await listOrderItemsDropdownUseCase.execute({
                params: { orderId: orders[0].id },
                query: { pageSize: 1 },
            })

            expect(result.length).toBe(1)
        })

        it('should return empty array when order has no items', async () => {
            const result = await listOrderItemsDropdownUseCase.execute({
                params: { orderId: 99999999 },
                query: {},
            })
            expect(result).toEqual([])
        })
    })

    // ============================================
    // PRODUCT MASTERS DROPDOWN
    // ============================================
    describe('ListProductMastersDropdown', () => {
        it('filters Lane Extra candidates before LIMIT without requiring maximum length to fill the lane', async () => {
            const tooLong = await createTestPanelProduct({
                name: 'Lane Extra Long', panelType: 'XS', diameterMm: 0, minLengthMm: 3000,
            })
            const fits = await createTestPanelProduct({
                name: 'Lane Extra Fits', panelType: 'X1', diameterMm: 0,
                minLengthMm: 1000, maxLengthMm: 2000,
            })
            await createTestPanelProduct({ name: 'Lane Extra Diameter', panelType: 'X2', diameterMm: 64 })
            await createTestPanelProduct({ name: 'Lane Extra Thickness', panelType: 'X3', diameterMm: 0, thicknessMm: 90 })
            await createTestPanelProduct({ name: 'Lane Extra Draft', panelType: 'UL', diameterMm: 0, status: 'DRAFT' })
            await createTestPanelProduct({ name: 'Different Search', panelType: 'XS', diameterMm: 0, widthMm: 500 })
            const filters = {
                context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING,
                category: 'PANEL', status: 'PUBLISHED', search: 'Lane Extra',
                thicknessMm: '100', diameterMm: '0', availableLengthMm: '2500', pageSize: 1,
            }
            const spy = vi.spyOn(DB_PRIMARY.sequelize, 'query')
            try {
                const result = await listProductMastersDropdownUseCase.execute(filters)
                expect(result).toHaveLength(1)
                expect(result[0]).toMatchObject({ id: fits.id, diameterMm: 0, maxLengthMm: 2000 })
                expect(spy).toHaveBeenCalledTimes(1)
                const sql = String(spy.mock.calls[0][0])
                expect(sql).toMatch(/^SELECT\b/i)
                expect(sql).toMatch(/minLengthMm[^;]*<=/i)
                expect(sql).not.toMatch(/maxLengthMm[^;]*>=/i)
                expect(sql).not.toMatch(/\bCOUNT\s*\(/i)
            } finally {
                spy.mockRestore()
            }

            const { context, ...withoutContext } = filters
            const [legacy] = await listProductMastersDropdownUseCase.execute(withoutContext)
            expect(legacy.id).toBe(fits.id)
            expect(legacy).not.toHaveProperty('diameterMm')
            expect(await listProductMastersDropdownUseCase.execute({ ...filters, availableLengthMm: 1000 }))
                .toHaveLength(1)
            expect(await listProductMastersDropdownUseCase.execute({ ...filters, availableLengthMm: 999 })).toEqual([])
            expect(await listProductMastersDropdownUseCase.execute({ ...filters, availableLengthMm: 0 })).toEqual([])
            expect(await listProductMastersDropdownUseCase.execute({ ...filters, diameterMm: 255 })).toEqual([])
            // Without the balance filter, the normal ordering still offers the XS product first.
            expect((await listProductMastersDropdownUseCase.execute({
                ...filters, availableLengthMm: undefined,
            }))[0].id).toBe(tooLong.id)
        })

        it('applies dimension filters independently and excludes null minimum only when balance is supplied', async () => {
            const product = await createTestPanelProduct({ diameterMm: 0 })
            await DB_PRIMARY.ProductMaster.update({ minLengthMm: null }, { where: { id: product.id } })

            for (const query of [{ thicknessMm: 100 }, { diameterMm: 0 }]) {
                const result = await listProductMastersDropdownUseCase.execute(query)
                expect(result).toHaveLength(1)
                expect(result[0].id).toBe(product.id)
            }
            expect(await listProductMastersDropdownUseCase.execute({ availableLengthMm: 100000 })).toEqual([])
        })

        it.each([{ diameterMm: '' }, { diameterMm: null }, { thicknessMm: 0 }, { availableLengthMm: -1 }])(
            'rejects invalid candidate filters before DB access %j', async (query) => {
                const spy = vi.spyOn(DB_PRIMARY.ProductMaster, 'findAll')
                try {
                    await expect(listProductMastersDropdownUseCase.execute(query)).rejects.toMatchObject({ num: 422 })
                    expect(spy).not.toHaveBeenCalled()
                } finally {
                    spy.mockRestore()
                }
            }
        )

        it('adds current master metadata only in planning context', async () => {
            const product = await createTestPanelProduct({ diameterMm: 0, dryWeightPerM2: 149.08 })
            const legacy = await listProductMastersDropdownUseCase.execute({})
            const planning = await listProductMastersDropdownUseCase.execute({
                context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING,
            })

            expect(legacy).toHaveLength(1)
            expect(Object.keys(legacy[0]).sort()).toEqual([
                'id', 'category', 'code', 'name', 'displaySpecification', 'minPcsPerBundle',
                'maxPcsPerBundle', 'lengthStepMm', 'minLengthMm', 'maxLengthMm', 'status',
            ].sort())
            expect(planning).toStrictEqual([{
                ...legacy[0],
                id: product.id,
                thicknessMm: 100,
                diameterMm: 0,
                panelType: 'XS',
                widthMm: 600,
                dryWeightPerM2: 149.08,
                concreteDensityKgPerM3: 2370,
            }])
        })

        it('keeps search, filters, order and limit in planning context with unavailable density', async () => {
            const published = await createTestPanelProduct({ name: 'Planning Match XS', panelType: 'XS_WATERPROOF' })
            await createTestPanelProduct({ name: 'Planning Match UL', panelType: 'UL' })
            await createTestPanelProduct({ name: 'Planning Match Draft', panelType: 'XS', thicknessMm: 90, status: 'DRAFT' })
            await createTestPanelProduct({ name: 'Different Panel', panelType: 'X3' })
            await createTestAccessoryProduct({ name: 'Planning Match Accessory', status: 'PUBLISHED' })
            const filters = { search: 'Planning Match', category: 'PANEL', status: 'PUBLISHED' }
            const context = DROPDOWN_CONTEXT.PRODUCTION_PLANNING

            const legacy = await listProductMastersDropdownUseCase.execute(filters)
            const planning = await listProductMastersDropdownUseCase.execute({ ...filters, context })
            const bounded = await listProductMastersDropdownUseCase.execute({ ...filters, context, pageSize: 1 })

            expect(planning).toHaveLength(2)
            expect(planning.map(({ id }) => id)).toEqual(legacy.map(({ id }) => id))
            expect(bounded).toStrictEqual(planning.slice(0, 1))
            expect(planning.find(({ id }) => id === published.id)).toMatchObject({
                panelType: 'XS_WATERPROOF', concreteDensityKgPerM3: null,
                minPcsPerBundle: 4, maxPcsPerBundle: 6,
            })
        })

        it('does not implicitly filter accessories in planning context', async () => {
            const accessory = await createTestAccessoryProduct()

            const options = await listProductMastersDropdownUseCase.execute({
                context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING,
            })

            expect(options).toHaveLength(1)
            expect(options[0]).toMatchObject({
                id: accessory.id, thicknessMm: null, diameterMm: null, panelType: null,
                widthMm: null, dryWeightPerM2: null, concreteDensityKgPerM3: null,
                minPcsPerBundle: null, maxPcsPerBundle: null,
            })
        })

        it('should return product masters with correct fields', async () => {
            // Arrange
            await createTestPanelProduct({ name: 'Panel Test' })

            // Act
            const result = await listProductMastersDropdownUseCase.execute({})

            // Assert
            expect(result.length).toBe(1)
            expect(result[0].id).toBeDefined()
            expect(result[0].category).toBe('PANEL')
            expect(result[0].code).toBeDefined()
            expect(result[0].name).toBe('Panel Test')
            expect(result[0].displaySpecification).toBeDefined()
            expect(result[0].minPcsPerBundle).toBe(4)
            expect(result[0].maxPcsPerBundle).toBe(6)
            expect(result[0].lengthStepMm).toBeDefined()
            expect(result[0].minLengthMm).toBeDefined()
            expect(result[0].maxLengthMm).toBeDefined()
            expect(result[0].status).toBe('PUBLISHED')
        })

        it('should search by code or name', async () => {
            // Arrange - use different panelType to avoid duplicate code
            await createTestPanelProduct({ name: 'Alpha Panel', panelType: 'XS' })
            await createTestPanelProduct({ name: 'Beta Panel', panelType: 'X1' })

            // Act
            const result = await listProductMastersDropdownUseCase.execute({ search: 'Alpha' })

            // Assert
            expect(result.length).toBe(1)
            expect(result[0].name).toBe('Alpha Panel')
        })

        it('should filter by status', async () => {
            // Arrange - use different panelType to avoid duplicate code
            await createTestPanelProduct({ name: 'Published Panel', status: 'PUBLISHED', panelType: 'X2' })
            await createTestPanelProduct({ name: 'Draft Panel', status: 'DRAFT', panelType: 'X3' })

            // Act
            const result = await listProductMastersDropdownUseCase.execute({ status: 'DRAFT' })

            // Assert
            expect(result.length).toBe(1)
            expect(result[0].name).toBe('Draft Panel')
            expect(result[0].status).toBe('DRAFT')
        })

        it('should filter by category', async () => {
            // Arrange
            await createTestPanelProduct({ name: 'Test Panel' })
            await createTestAccessoryProduct({ name: 'Test Accessory' })

            // Act
            const result = await listProductMastersDropdownUseCase.execute({ category: 'ACCESSORY' })

            // Assert
            expect(result.length).toBe(1)
            expect(result[0].name).toBe('Test Accessory')
            expect(result[0].category).toBe('ACCESSORY')
            expect(result[0].minPcsPerBundle).toBeNull()
            expect(result[0].maxPcsPerBundle).toBeNull()
        })

        it('should return null for an unlisted panel thickness', async () => {
            await createTestPanelProduct({ thicknessMm: 80 })

            const [option] = await listProductMastersDropdownUseCase.execute({})

            expect(option.minPcsPerBundle).toBeNull()
            expect(option.maxPcsPerBundle).toBeNull()
        })

        it('should return the configured limit for a 90 mm panel', async () => {
            await createTestPanelProduct({ thicknessMm: 90 })

            const [option] = await listProductMastersDropdownUseCase.execute({})

            expect(option.minPcsPerBundle).toBe(4)
            expect(option.maxPcsPerBundle).toBe(6)
        })

        it('should return empty array when no products exist', async () => {
            const result = await listProductMastersDropdownUseCase.execute({})
            expect(result).toEqual([])
        })
    })
})

describe('Production planning order items dropdown', () => {
    let candidateActor: Awaited<ReturnType<typeof createTestInternalAccount>>
    let candidateRole: Awaited<ReturnType<typeof createTestRole>>
    let base: Awaited<ReturnType<typeof setupOrderDropdownBase>>
    let accessory: Awaited<ReturnType<typeof createTestAccessoryProduct>>
    let effects: ReturnType<typeof trackBackgroundEffects>

    beforeAll(async () => {
        effects = trackBackgroundEffects()
        // Shared masters survive per-test order cleanup; RBAC is seeded by the global setup.
        await cleanTablesAndReseed(...DROPDOWN_TEST_TABLES)
        base = await setupOrderDropdownBase()
        // Supporting candidates require INTERNAL audience, not a module/Monitor permission.
        candidateRole = await createTestRole({ roleType: 'INTERNAL' })
        candidateActor = await createTestInternalAccount({ RoleId: candidateRole.id })
        accessory = await createTestAccessoryProduct()
        await assignProductsToProject(base.project.id, [base.panel.id, accessory.id])
    })

    beforeEach(async () => {
        await clearOrderTestState([base.project.id])
    })

    afterEach(async () => {
        await effects?.drain()
    })

    afterAll(async () => {
        try {
            await effects?.drain()
            if (base) await clearOrderTestState([base.project.id])
            if (candidateActor) await DB_PRIMARY.Account.destroy({ where: { id: candidateActor.id }, force: true })
            if (candidateRole) await DB_PRIMARY.Role.destroy({ where: { id: candidateRole.id }, force: true })
        } finally {
            effects?.restore()
        }
    })

    /** Create real SO snapshots, then set test status without triggering BC confirmation. */
    async function createPlanningOrder(
        overrides: Parameters<typeof createTestOrder>[1] = {},
        status: OrderStatusType = ORDER.STATUS.ORDER_CONFIRMED
    ) {
        const [order] = await createTestOrder({
            projectId: base.project.id,
            accountId: base.account.id,
            truckId: base.truck.id,
            panelProductId: base.panel.id,
        }, {
            items: [{ ProductMasterId: base.panel.id, lengthMm: 3000, quantity: 20 }],
            ...overrides,
        })
        // Settle fixture notifications/email reads before query-count assertions or the next cleanup.
        await effects.drain()
        await DB_PRIMARY.Order.update({ status }, { where: { id: order.id } })
        return order
    }

    function listPlanning(
        orderId: number,
        query: Record<string, unknown> = {},
        context: (typeof DROPDOWN_CONTEXT)[keyof typeof DROPDOWN_CONTEXT] = DROPDOWN_CONTEXT.PRODUCTION_PLANNING
    ) {
        return listOrderItemsDropdownUseCase.execute({
            params: { orderId },
            query: { ...query, context },
            actor: {},
        })
    }

    function candidates(query: Record<string, unknown> = {}) {
        return listPlanningSalesOrderCandidatesUseCase.execute({
            productionDueDate: '2026-11-24', selectionMode: 'NORMAL', ...query,
        }, { id: candidateActor.id, RoleId: candidateRole.id, CustomerId: null })
    }

    it('filters real candidates before pagination and retains the legacy exhausted dropdown behavior', async () => {
        const normal = await createPlanningOrder()
        const urgent = await createPlanningOrder()
        const full = await createPlanningOrder()
        await DB_PRIMARY.Order.update({ deliveryStartDate: '2026-11-24', deliveryEndDate: '2026-11-30' }, { where: { id: [normal.id, full.id] } })
        await DB_PRIMARY.Order.update({ deliveryStartDate: '2026-11-25', deliveryEndDate: '2026-11-30' }, { where: { id: urgent.id } })
        await createPlanningOrder({}, ORDER.STATUS.ORDER_CREATED)
        await DB_PRIMARY.OrderItem.update({ qtyProductionPlanned: 20 }, { where: { OrderId: full.id } })
        await DB_PRIMARY.OrderItem.update({ qtyProductionPlanned: 5 }, { where: { OrderId: normal.id } })
        const actor = { id: candidateActor.id, RoleId: candidateRole.id, CustomerId: null }
        const query = vi.spyOn(DB_PRIMARY.sequelize, 'query')
        try {
            const result = await listPlanningSalesOrderCandidatesUseCase.execute({ productionDueDate: '2026-11-24', selectionMode: 'NORMAL' }, actor)
            expect(query).toHaveBeenCalledTimes(3)
            expect(result).toMatchObject({ count: 1, records: [{ id: normal.id, deliveryStartDate: '2026-11-24',
                panelLineCount: 1, partialLineCount: 1, fullLineCount: 0, notPlannedLineCount: 0,
                Project: { Customer: { registrationNumber: base.customer.registrationNumber } } }] })
        } finally { query.mockRestore() }
        const result = await listPlanningSalesOrderCandidatesUseCase.execute({ productionDueDate: '2026-11-24', selectionMode: 'URGENT' }, actor)
        expect(result.records.map(row => row.id)).toEqual([urgent.id])
        const legacy = await listOrdersDropdownUseCase.execute({ context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING }, actor)
        expect(legacy.some(row => row.id === full.id)).toBe(true)
    })

    it('counts all PANEL lines on an outstanding SO without counting accessories', async () => {
        const order = await createPlanningOrder({ items: [
            { ProductMasterId: base.panel.id, lengthMm: 3000, quantity: 20 },
            { ProductMasterId: base.panel.id, lengthMm: 3100, quantity: 20 },
            { ProductMasterId: base.panel.id, lengthMm: 3200, quantity: 20 },
            { ProductMasterId: accessory.id, quantity: 5 },
        ] })
        await createPlanningOrder({ items: [{ ProductMasterId: accessory.id, quantity: 5 }] })
        await DB_PRIMARY.OrderItem.update({ qtyProductionPlanned: 20 }, { where: { OrderId: order.id, lengthMm: 3000 } })
        await DB_PRIMARY.OrderItem.update({ qtyProductionPlanned: 5 }, { where: { OrderId: order.id, lengthMm: 3100 } })
        const result = await candidates()
        expect(result.count).toBe(1)
        expect(result.records).toMatchObject([{ id: order.id, panelLineCount: 3,
            fullLineCount: 1, partialLineCount: 1, notPlannedLineCount: 1 }])
    })

    it('searches SO/Customer PO before paging with a stable ID tie-break and matching count', async () => {
        const first = await createPlanningOrder()
        const second = await createPlanningOrder()
        await DB_PRIMARY.Order.update({ createdAt: new Date('2026-01-20T00:00:00Z'), customerPoNumber: 'CANDIDATE-SEARCH' },
            { where: { id: [first.id, second.id] } })
        const page = await candidates({ search: '  CANDIDATE-SEARCH  ', page: 2, pageSize: 1 })
        expect(page).toMatchObject({ count: 2, page: 2, pageSize: 1, pageNum: 2 })
        expect(page.records.map(row => row.id)).toEqual([first.id])
        const byCode = await candidates({ search: first.orderCode })
        expect(byCode.records.map(row => row.id)).toEqual([first.id])
        expect((await candidates({ search: 'CANDIDATE-SEARCH', page: 3, pageSize: 1 })).records).toEqual([])
    })

    it('returns all planning fields with full PCS and normalized snapshot numbers', async () => {
        const order = await createPlanningOrder()

        const result = await listPlanning(order.id)

        expect(result).toEqual([{
            id: expect.any(String),
            itemCode: expect.any(String),
            ItemId: null,
            snapProductCode: base.panel.code,
            snapProductName: expect.any(String),
            snapDisplaySpecification: expect.any(String),
            category: 'PANEL',
            lengthMm: 3000,
            quantity: 20,
            qtyProductionPlanned: 0,
            qtyRemainingToPlan: 20,
            ProductMasterId: base.panel.id,
            displayOrder: 1,
            thicknessMm: 100,
            diameterMm: 64,
            panelType: 'XS',
            minPcsPerBundle: 4,
            maxPcsPerBundle: 6,
            snapWidthMm: 600,
            snapDryWeightPerM2: 44.2,
            concreteDensityKgPerM3: 2370,
        }])
    })

    it('excludes accessories and other orders, sorting by saved line order', async () => {
        const order = await createPlanningOrder({ items: [
            { ProductMasterId: base.panel.id, lengthMm: 3000, quantity: 10, displayOrder: 3 },
            { ProductMasterId: accessory.id, quantity: 8, displayOrder: 2 },
            { ProductMasterId: base.panel.id, lengthMm: 4000, quantity: 30, displayOrder: 1 },
        ] })
        await createPlanningOrder()

        const result = await listPlanning(order.id)

        expect(result.map((item) => item.lengthMm)).toEqual([4000, 3000])
        expect(result.map((item) => item.quantity)).toEqual([30, 10])
        expect(result.every((item) => item.category === 'PANEL')).toBe(true)
    })

    it('preserves separate source lines for the same product and length across SOs', async () => {
        const firstOrder = await createPlanningOrder({ items: [
            { ProductMasterId: base.panel.id, lengthMm: 3000, quantity: 10 },
        ] })
        const secondOrder = await createPlanningOrder({ items: [
            { ProductMasterId: base.panel.id, lengthMm: 3000, quantity: 8 },
        ] })

        const first = await listPlanning(firstOrder.id)
        const second = await listPlanning(secondOrder.id)

        expect(first).toHaveLength(1)
        expect(second).toHaveLength(1)
        expect(first[0]).toMatchObject({ ProductMasterId: base.panel.id, lengthMm: 3000, quantity: 10 })
        expect(second[0]).toMatchObject({ ProductMasterId: base.panel.id, lengthMm: 3000, quantity: 8 })
        expect(first[0].id).not.toBe(second[0].id)
    })

    it.each(['itemCode', 'snapProductCode', 'snapProductName'] as const)(
        'retains search by %s and the supplied pageSize',
        async (field) => {
            const order = await createPlanningOrder({ items: [
                { ProductMasterId: base.panel.id, lengthMm: 3000, quantity: 10 },
                { ProductMasterId: base.panel.id, lengthMm: 4000, quantity: 8 },
            ] })
            const all = await listPlanning(order.id)
            const search = all[0][field]!

            const result = await listPlanning(order.id, { search, pageSize: 1 })

            expect(result).toEqual([all[0]])
            expect(await listPlanning(order.id, { search: 'NO-MATCH-PLANNING' })).toEqual([])
        }
    )

    it('returns empty for a confirmed SO containing only accessories', async () => {
        const order = await createPlanningOrder({ items: [
            { ProductMasterId: accessory.id, quantity: 8 },
        ] })

        expect(await listPlanning(order.id)).toEqual([])
    })

    it.each([
        ORDER.STATUS.ORDER_CREATED,
        ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER,
        ORDER.STATUS.ORDER_SENT,
        ORDER.STATUS.ORDER_REJECTED_BY_ADMIN,
        ORDER.STATUS.ORDER_CONFIRMED,
        ORDER.STATUS.ORDER_CANCELLED,
        ORDER.STATUS.ON_DELIVERY,
        ORDER.STATUS.DELIVERED,
    ])('returns full PANEL lines from a %s SO for the prototype', async (status) => {
        const order = await createPlanningOrder({}, status)

        const context = DROPDOWN_CONTEXT.PRODUCTION_PLANNING_PROTOTYPE
        const result = await listPlanning(order.id, {}, context)

        expect(result).toHaveLength(1)
        expect(result[0]).toMatchObject({
            ProductMasterId: base.panel.id, category: 'PANEL', quantity: 20,
            lengthMm: 3000, thicknessMm: 100, minPcsPerBundle: 4, maxPcsPerBundle: 6,
        })
        const options = await listOrdersDropdownUseCase.execute({
            context, search: order.orderCode,
        }, {})
        expect(options.map((option) => option.id)).toEqual([order.id])
        expect((await DB_PRIMARY.Order.findByPk(order.id))?.status).toBe(status)
    })

    it('rejects a real planning line request for a non-confirmed SO', async () => {
        const order = await createPlanningOrder({}, ORDER.STATUS.ORDER_SENT)
        await expect(listPlanning(order.id)).rejects.toMatchObject({
            num: 400, message: langHelper.t('ProductionPlanningOrderNotConfirmed'),
        })
        expect(await listOrdersDropdownUseCase.execute({
            context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING, search: order.orderCode,
        }, {})).toEqual([])
    })

    it.each([DROPDOWN_CONTEXT.PRODUCTION_PLANNING, DROPDOWN_CONTEXT.PRODUCTION_PLANNING_PROTOTYPE])(
        'requires internal access for %s and returns authoritative quantities', async (context) => {
            const order = await createPlanningOrder()
            const actor = { CustomerId: base.customer.id }
            const query = { context, CustomerId: null }
            const params = { orderId: order.id }
            const denied = { num: 403, message: langHelper.t('AccessDenied') }
            await expect(listOrdersDropdownUseCase.execute(query, actor)).rejects.toMatchObject(denied)
            await expect(listOrderItemsDropdownUseCase.execute({ params, query, actor })).rejects.toMatchObject(denied)

            await DB_PRIMARY.OrderItem.update({ qtyProductionPlanned: 20 }, { where: { OrderId: order.id } })
            expect(await listPlanning(order.id, {}, context)).toMatchObject([
                { quantity: 20, qtyProductionPlanned: 20, qtyRemainingToPlan: 0 },
            ])
            const [generic] = await listOrderItemsDropdownUseCase.execute({ params, query: {}, actor })
            expect(generic).toHaveProperty('quantity', 20)
            expect(generic).not.toHaveProperty('qtyProductionPlanned')
            expect(generic).not.toHaveProperty('qtyRemainingToPlan')
        }
    )

    it('filters PANEL eligibility before limit without duplicating mixed SOs or changing default lookup', async () => {
        const mixed = await createPlanningOrder({ items: [
            { ProductMasterId: base.panel.id, lengthMm: 3000, quantity: 10 },
            { ProductMasterId: base.panel.id, lengthMm: 4000, quantity: 8 },
            { ProductMasterId: accessory.id, quantity: 2 },
        ] })
        const accessoryOnly = await createPlanningOrder({ items: [
            { ProductMasterId: accessory.id, quantity: 8 },
        ] })
        // Make the ineligible SO newest to detect filtering incorrectly applied after LIMIT.
        await DB_PRIMARY.Order.update({ createdAt: new Date('2026-01-20T00:00:00Z') }, {
            where: { id: accessoryOnly.id },
        })

        const options = await listOrdersDropdownUseCase.execute({
            context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING, pageSize: 1,
        })
        const defaults = await listOrdersDropdownUseCase.execute({ pageSize: 1 })

        expect(options.map((option) => option.id)).toEqual([mixed.id])
        expect(defaults.map((option) => option.id)).toEqual([accessoryOnly.id])
        expect(Object.keys(defaults[0]).sort()).toEqual([
            'id', 'orderCode', 'customerPoNumber', 'ProjectId', 'status', 'CreatedByAccountId', 'createdAt',
        ].sort())
        expect(Object.keys(options[0]).sort()).toEqual([...Object.keys(defaults[0]), 'Project'].sort())

        await DB_PRIMARY.OrderItem.destroy({ where: { OrderId: mixed.id } })
        expect(await listOrdersDropdownUseCase.execute({
            context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING,
        })).toEqual([])
    })

    it('combines planning eligibility with existing search, project and status filters in one SELECT', async () => {
        const order = await createPlanningOrder()
        await DB_PRIMARY.Order.update({ customerPoNumber: 'PLANNING-HEADER-SEARCH' }, {
            where: { id: order.id },
        })
        const filters = {
            context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING,
            ProjectId: base.project.id,
            status: ORDER.STATUS.ORDER_CONFIRMED,
            search: 'PLANNING-HEADER',
        }
        const querySpy = vi.spyOn(DB_PRIMARY.sequelize, 'query')
        try {
            const result = await listOrdersDropdownUseCase.execute(filters)
            expect(result.map((option) => option.id)).toEqual([order.id])
            expect(querySpy).toHaveBeenCalledTimes(1)
            const sql = String(querySpy.mock.calls[0][0])
            expect(sql).toMatch(/^SELECT\b/i)
            expect(sql).toContain('EXISTS')
            // Keep the predicate eligible for MySQL's semi-join optimization.
            expect(sql).not.toMatch(/EXISTS\s*\([^)]*\)\s*=/i)
            expect(sql.match(/LEFT OUTER JOIN/gi)).toHaveLength(2)
            expect(sql).not.toMatch(/\bCOUNT\s*\(/i)
        } finally {
            querySpy.mockRestore()
        }
        expect(await listOrdersDropdownUseCase.execute({ ...filters, ProjectId: uuidv7() })).toEqual([])
        await expect(listOrdersDropdownUseCase.execute({ ...filters, status: ORDER.STATUS.ORDER_CREATED }))
            .rejects.toMatchObject({ num: 422, message: langHelper.t('ProductionPlanningOrderNotConfirmed') })
        expect(await listOrdersDropdownUseCase.execute({ ...filters, search: 'NO-MATCH-HEADER' })).toEqual([])
    })

    it.each(['', 'UNKNOWN', null])('rejects invalid SO dropdown context %s', async (context) => {
        await expect(listOrdersDropdownUseCase.execute({ context })).rejects.toMatchObject({ num: 422 })
    })

    it('returns current Project and Customer labels for multiple SOs in one bounded SELECT', async () => {
        const first = await createPlanningOrder()
        const second = await createPlanningOrder()
        const project = await DB_PRIMARY.Project.findByPk(base.project.id)
        const customer = await DB_PRIMARY.Customer.findByPk(base.customer.id)
        const spy = vi.spyOn(DB_PRIMARY.sequelize, 'query')
        try {
            const result = await listOrdersDropdownUseCase.execute({
                context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING, pageSize: 2,
            })
            expect(result).toHaveLength(2)
            expect(new Set(result.map(({ id }) => id))).toEqual(new Set([first.id, second.id]))
            expect(spy).toHaveBeenCalledTimes(1)
            for (const row of result) {
                expect(row).toMatchObject({ Project: {
                    code: project!.code, name: project!.name,
                    Customer: { registrationNumber: customer!.registrationNumber, company: customer!.company },
                } })
            }
        } finally {
            spy.mockRestore()
        }
    })

    it.each(['project', 'customer'] as const)('retains SOs when the current %s is soft-deleted', async (relation) => {
        const order = await createPlanningOrder()
        const model = relation === 'project' ? DB_PRIMARY.Project : DB_PRIMARY.Customer
        const id = relation === 'project' ? base.project.id : base.customer.id
        await model.destroy({ where: { id } })
        try {
            const result = await listOrdersDropdownUseCase.execute({
                context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING, ProjectId: base.project.id,
            })
            expect(result).toHaveLength(1)
            expect(result[0].id).toBe(order.id)
            expect(result[0]).toMatchObject(relation === 'project'
                ? { Project: null }
                : { Project: { Customer: null } })
        } finally {
            // Shared read fixtures must be restored even if an assertion fails.
            await model.restore({ where: { id } })
        }
    })

    it('does not filter inactive Project or Customer relations from planning headers', async () => {
        const order = await createPlanningOrder()
        const project = await DB_PRIMARY.Project.findByPk(base.project.id)
        const customer = await DB_PRIMARY.Customer.findByPk(base.customer.id)
        await DB_PRIMARY.Project.update({ status: 'INACTIVE' }, { where: { id: base.project.id } })
        await DB_PRIMARY.Customer.update({ status: 'INACTIVE' }, { where: { id: base.customer.id } })
        try {
            const result = await listOrdersDropdownUseCase.execute({
                context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING, ProjectId: base.project.id,
            })
            expect(result).toHaveLength(1)
            expect(result[0]).toMatchObject({ id: order.id, Project: {
                code: project!.code, Customer: { company: customer!.company },
            } })
        } finally {
            await DB_PRIMARY.Project.update({ status: project!.status }, { where: { id: base.project.id } })
            await DB_PRIMARY.Customer.update({ status: customer!.status }, { where: { id: base.customer.id } })
        }
    })

    it('returns a localized 404 for a missing parent only in planning context', async () => {
        await expect(listPlanning(99999999)).rejects.toMatchObject({
            num: 404,
            message: langHelper.t('EntityNotFound', { entity: 'Order' }),
        })
        expect(await listOrderItemsDropdownUseCase.execute({
            params: { orderId: 99999999 }, query: {},
        })).toEqual([])
    })

    it.each([
        { context: '' },
        { context: 'UNKNOWN' },
        { context: null },
        { context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING, pageSize: 0 },
        { context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING, pageSize: 1.5 },
        { context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING, pageSize: config.env.DROPDOWN_MAX_PAGE_SIZE + 1 },
    ])('rejects invalid query %j before parent lookup', async (query) => {
        await expect(listOrderItemsDropdownUseCase.execute({
            params: { orderId: 99999999 }, query,
        })).rejects.toMatchObject({ num: 422 })
    })

    it.each([0, -1, 'invalid'])('rejects invalid orderId %s', async (orderId) => {
        await expect(listOrderItemsDropdownUseCase.execute({
            params: { orderId }, query: { context: DROPDOWN_CONTEXT.PRODUCTION_PLANNING },
        })).rejects.toMatchObject({ num: 422 })
    })

    it('retains SO snapshots when current master metadata and length bounds change', async () => {
        const product = await createTestPanelProduct({ thicknessMm: 125, panelType: 'X2' })
        const order = await createPlanningOrder({ items: [
            { ProductMasterId: product.id, lengthMm: 3000, quantity: 7 },
        ] })
        const [saved] = await listPlanning(order.id)
        await DB_PRIMARY.ProductMaster.update({
            name: 'Changed current master',
            code: 'CHANGED-PLANNING-MASTER',
            displaySpecification: 'Changed current dimension',
            widthMm: 900,
            dryWeightPerM2: 99,
            thicknessMm: 150,
            diameterMm: 0,
            panelType: 'X1',
            minLengthMm: 4000,
        }, { where: { id: product.id } })

        const result = await listPlanning(order.id)

        expect(result).toEqual([{
            ...saved,
            thicknessMm: 150,
            diameterMm: 0,
            panelType: 'X1',
            minPcsPerBundle: 2,
            maxPcsPerBundle: 4,
            concreteDensityKgPerM3: 900,
        }])
    })

    it.each(['DRAFT', 'INACTIVE'] as const)('retains a saved line with a %s current master', async (status) => {
        const product = await createTestPanelProduct({ thicknessMm: 90, panelType: status === 'DRAFT' ? 'X1' : 'X2' })
        const order = await createPlanningOrder({ items: [
            { ProductMasterId: product.id, lengthMm: 3000, quantity: 8 },
        ] })
        await DB_PRIMARY.ProductMaster.update({ status }, { where: { id: product.id } })

        const result = await listPlanning(order.id)

        expect(result).toHaveLength(1)
        expect(result[0]).toMatchObject({ ProductMasterId: product.id, thicknessMm: 90, minPcsPerBundle: 4, maxPcsPerBundle: 6 })
    })

    it('retains a line whose master is soft-deleted, with null master-derived metadata', async () => {
        const product = await createTestPanelProduct({ thicknessMm: 90, panelType: 'X3' })
        const order = await createPlanningOrder({ items: [
            { ProductMasterId: product.id, lengthMm: 3000, quantity: 8 },
        ] })
        const [saved] = await listPlanning(order.id)
        await DB_PRIMARY.ProductMaster.destroy({ where: { id: product.id } })

        expect(await listPlanning(order.id)).toEqual([{
            ...saved,
            thicknessMm: null,
            diameterMm: null,
            panelType: null,
            minPcsPerBundle: null,
            maxPcsPerBundle: null,
            concreteDensityKgPerM3: null,
        }])
    })

    it('preserves null width/weight/length snapshots without substituting master values', async () => {
        const order = await createPlanningOrder()
        await DB_PRIMARY.OrderItem.update({
            snapWidthMm: null, snapDryWeightPerM2: null, lengthMm: null, ItemId: null, itemCode: null,
        }, { where: { OrderId: order.id } })

        const result = await listPlanning(order.id)

        expect(result).toHaveLength(1)
        expect(result[0]).toMatchObject({
            itemCode: null, ItemId: null, lengthMm: null,
            snapWidthMm: null, snapDryWeightPerM2: null,
            thicknessMm: 100, concreteDensityKgPerM3: 2370,
        })
    })

    it.each([80, null])('returns null bundle range for current thickness %s', async (thicknessMm) => {
        const product = await createTestPanelProduct({ thicknessMm: thicknessMm ?? 75 })
        const order = await createPlanningOrder({ items: [
            { ProductMasterId: product.id, lengthMm: 3000, quantity: 7 },
        ] })
        if (thicknessMm === null) {
            await DB_PRIMARY.ProductMaster.update({ thicknessMm: null }, { where: { id: product.id } })
        }

        const result = await listPlanning(order.id)

        expect(result).toHaveLength(1)
        expect(result[0]).toMatchObject({ thicknessMm, minPcsPerBundle: null, maxPcsPerBundle: null, concreteDensityKgPerM3: 2370 })
    })

    it.each(['XS_WATERPROOF', 'UL'] as const)('keeps density null for the unconfirmed %s mapping', async (panelType) => {
        const product = await createTestPanelProduct({ panelType })
        const order = await createPlanningOrder({ items: [
            { ProductMasterId: product.id, lengthMm: 3000, quantity: 7 },
        ] })

        const result = await listPlanning(order.id)

        expect(result).toHaveLength(1)
        expect(result[0]).toMatchObject({ panelType, concreteDensityKgPerM3: null, minPcsPerBundle: 4, maxPcsPerBundle: 6 })
    })

    it('uses only two SELECT queries for multiple lines with one optional master join', async () => {
        const order = await createPlanningOrder({ items: [
            { ProductMasterId: base.panel.id, lengthMm: 3000, quantity: 10 },
            { ProductMasterId: base.panel.id, lengthMm: 4000, quantity: 8 },
        ] })
        const querySpy = vi.spyOn(DB_PRIMARY.sequelize, 'query')
        try {
            // Observe only the dropdown read, excluding fixture creation and its background effects.
            const result = await listPlanning(order.id)

            expect(result).toHaveLength(2)
            expect(querySpy).toHaveBeenCalledTimes(2)
            const sql = querySpy.mock.calls.map(([query]) => String(query))
            expect(sql.every((query) => /^SELECT\b/i.test(query))).toBe(true)
            expect(sql[1]).toContain('LEFT OUTER JOIN')
        } finally {
            querySpy.mockRestore()
        }
    })
})
