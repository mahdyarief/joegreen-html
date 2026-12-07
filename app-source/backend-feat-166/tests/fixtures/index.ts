/**
 * Test Fixtures - Centralized helper functions for creating test data
 * Uses actual use cases for proper data generation (sequences, etc)
 */

import { createAccountUseCase } from '../../src/usecases/account'
import { createCustomerUseCase } from '../../src/usecases/customer'
import { createProductMasterUseCase } from '../../src/usecases/productMaster'
import { ROLE_ID, ORDER, PROJECT, SYSTEM_SETTING, USER_GUIDE, PROJECT_ALLOWED_PRODUCT, type PanelTypeType, type ProjectBsoStatusType } from '../../src/constants/AppConstants'
import { createOrderUseCase } from '../../src/usecases/order/CreateOrderUseCase'
import { createNotificationsUseCase } from '../../src/usecases/notification/CreateNotificationsUseCase'
import { createSystemSettingUseCase } from '../../src/usecases/systemSetting/CreateSystemSettingUseCase'
import { createDeliveryBlackoutUseCase } from '../../src/usecases/deliveryBlackout/CreateDeliveryBlackoutUseCase'
import { createItemUseCase } from '../../src/usecases/item'
import { createQrBatchUseCase } from '../../src/usecases/qrBatch'
import { randomUUID } from 'crypto'
import { mockStorageProvider } from '../mocks/MockStorageProvider'
import { todaySgDateOnly, parseDateOnlyInTz, toSgDateOnly } from '../../src/helpers/TimeHelper'



const uniqueId = () => randomUUID().slice(0, 8)

// ============================================
// CUSTOMER FIXTURES
// ============================================

interface CustomerOverrides {
    registrationNumber?: string
    company?: string
    name?: string
    email?: string
    status?: 'ACTIVE' | 'INACTIVE'
}

/**
 * Create a test customer using the actual CreateCustomerUseCase
 * Auto-generates registrationNumber if not provided
 */
export async function createTestCustomer(overrides: CustomerOverrides = {}) {
    const suffix = uniqueId()
    const result = await createCustomerUseCase.execute({
        registrationNumber: overrides.registrationNumber || `CUST-${suffix}`,
        company: overrides.company || `Test Company ${suffix}`,
        name: overrides.name || `Test Contact ${suffix}`,
        email: overrides.email || `contact-${suffix}@example.com`,
        status: overrides.status || 'ACTIVE',
    })
    return result
}

// ============================================
// ACCOUNT FIXTURES
// ============================================

interface BaseAccountOverrides {
    email?: string
    fullName?: string
    status?: 'ACTIVE' | 'INACTIVE'
}

interface CustomerAccountOverrides extends BaseAccountOverrides {
    RoleId?: string  // Defaults to CUSTOMER_CREATOR
    ProjectIds?: string[]
}

interface InternalAccountOverrides extends BaseAccountOverrides {
    RoleId?: string  // Defaults to ADMIN
}

/**
 * Create a CUSTOMER account (requires CustomerId)
 * Use for accounts that belong to a customer company
 * Default role: CUSTOMER_CREATOR
 */
export async function createTestCustomerAccount(
    customerId: string,
    overrides: CustomerAccountOverrides = {}
) {
    const suffix = uniqueId()
    const result = await createAccountUseCase.execute({
        email: overrides.email || `customer-user-${suffix}@example.com`,
        password: 'TestPassword123!',
        confirmPassword: 'TestPassword123!',
        fullName: overrides.fullName || `Customer User ${suffix}`,
        RoleId: overrides.RoleId || ROLE_ID.CUSTOMER_CREATOR,
        CustomerId: customerId,
        status: overrides.status || 'ACTIVE',
        ProjectIds: overrides.ProjectIds || [],
    })
    return result
}

/**
 * Create an INTERNAL account (no CustomerId)
 * Use for staff/admin accounts
 * Default role: ADMIN
 */
export async function createTestInternalAccount(
    overrides: InternalAccountOverrides = {}
) {
    const suffix = uniqueId()
    const result = await createAccountUseCase.execute({
        email: overrides.email || `internal-user-${suffix}@example.com`,
        password: 'TestPassword123!',
        confirmPassword: 'TestPassword123!',
        fullName: overrides.fullName || `Internal User ${suffix}`,
        RoleId: overrides.RoleId || ROLE_ID.ADMIN,
        // CustomerId is intentionally omitted for internal accounts
        status: overrides.status || 'ACTIVE',
    })
    return result
}

// ============================================
// PROJECT FIXTURES
// ============================================

interface ProjectOverrides {
    code?: string
    name?: string
    siteAddress?: string
    bcBlanketOrderNo?: string | null
    shipToContact?: string | null
    status?: 'ACTIVE' | 'INACTIVE'
    bsoStatus?: ProjectBsoStatusType
    externalKey?: string | null
    BcBlanketSalesOrderId?: string
}

/**
 * Create a test project directly.
 *
 * Runtime Project creation is disabled because Projects are imported from BC,
 * but tests still need compact fixtures for project-scoped behavior.
 */
export async function createTestProject(
    customerId: string,
    overrides: ProjectOverrides = {}
) {
    const { Project, BcBlanketSalesOrder, BcBlanketSalesOrderLine, ProductMaster, ProjectAllowedProduct, ProjectBsoLineProduct } =
        (global as any).DB_PRIMARY
    const suffix = uniqueId()
    const defaultBsoSetup = overrides.BcBlanketSalesOrderId
        ? null
        : await createTestProjectBsoSetup(customerId, { suffix })
    const BcBlanketSalesOrderId = overrides.BcBlanketSalesOrderId || defaultBsoSetup!.bso.id
    const bso = await BcBlanketSalesOrder.findByPk(BcBlanketSalesOrderId)
    const projectId = randomUUID()
    const code = overrides.code || bso?.projectCode || `PRJ-${suffix}`
    const bcBlanketOrderNo = overrides.bcBlanketOrderNo ?? bso?.no ?? null

    await Project.create({
        id: projectId,
        code,
        externalKey: overrides.externalKey ?? null,
        name: overrides.name || `Test Project ${suffix}`,
        CustomerId: customerId,
        BcBlanketSalesOrderId,
        bcBlanketOrderNo,
        siteAddress: overrides.siteAddress || `Test Address ${suffix}`,
        shipToContact: overrides.shipToContact ?? null,
        status: overrides.status || 'ACTIVE',
        bsoStatus: overrides.bsoStatus || PROJECT.BSO_STATUS.IN_PROGRESS,
    })

    const bsoLines = await BcBlanketSalesOrderLine.findAll({
        attributes: [
            'id',
            'documentNo',
            'lineNo',
            'itemNo',
            'ItemId',
            'ProductMasterId',
            'length',
            'isActiveFromBc',
            'lastSyncedAt',
        ],
        where: {
            documentNo: bso?.no,
        },
        raw: true,
    })

    const uniqueProductMasterIds = Array.from(new Set(
        bsoLines
            .map((line: any) => line.ProductMasterId)
            .filter(Boolean)
    ))

    if (uniqueProductMasterIds.length > 0) {
        await ProjectAllowedProduct.bulkCreate(
            uniqueProductMasterIds.map((ProductMasterId) => ({
                ProjectId: projectId,
                ProductMasterId,
            })),
            { ignoreDuplicates: true }
        )

        const allowedProducts = await ProjectAllowedProduct.findAll({
            attributes: ['id', 'ProductMasterId'],
            where: {
                ProjectId: projectId,
                ProductMasterId: uniqueProductMasterIds,
            },
            raw: true,
        })
        const allowedProductIdByProductMasterId = new Map<string, number>(
            allowedProducts.map((allowedProduct: any) => [
                allowedProduct.ProductMasterId,
                Number(allowedProduct.id),
            ])
        )
        const products = await ProductMaster.findAll({
            attributes: ['id', 'category'],
            where: {
                id: uniqueProductMasterIds,
            },
            raw: true,
        })
        const categoryByProductMasterId = new Map<string, string>(
            products.map((product: any) => [product.id, product.category])
        )

        await ProjectBsoLineProduct.bulkCreate(
            bsoLines
                .filter((line: any) => line.ProductMasterId && allowedProductIdByProductMasterId.has(line.ProductMasterId))
                .map((line: any) => ({
                    ProjectId: projectId,
                    ProjectAllowedProductId: allowedProductIdByProductMasterId.get(line.ProductMasterId)!,
                    BcBlanketSalesOrderId,
                    BcBlanketSalesOrderLineId: line.id,
                    ProductMasterId: line.ProductMasterId,
                    ItemId: line.ItemId,
                    bcBlanketOrderNo: line.documentNo,
                    bcBlanketOrderLineNo: line.lineNo,
                    bcBlanketOrderLineItemNo: line.itemNo,
                    lengthMm: categoryByProductMasterId.get(line.ProductMasterId) === 'PANEL'
                        ? line.length
                        : null,
                    isActiveFromBc: line.isActiveFromBc,
                    lastSyncedAt: line.lastSyncedAt,
                }))
        )
    }

    return {
        id: projectId,
        code,
    }
}

// ============================================
// BC BLANKET SALES ORDER FIXTURES
// ============================================

interface BcBlanketSalesOrderOverrides {
    no?: string
    projectCode?: string | null
    bcCustomerNo?: string
    status?: string | null
}

interface BcBlanketSalesOrderLineOverrides {
    documentNo?: string
    lineNo?: number
    itemNo?: string | null
    description?: string | null
    quantity?: number | null
    outstandingQuantity?: number | null
    length?: number | null
    ItemId?: string | null
    ProductMasterId?: string | null
    localMatchStatus?: 'MATCHED' | 'UNMATCHED' | null
    localMatchReason?: string | null
}

interface ProjectBsoSetupOptions {
    suffix?: string
    bcCustomerNo?: string
    bsoNo?: string
    itemNo?: string
    lineNo?: number
    lengthMm?: number
    productStatus?: 'DRAFT' | 'PUBLISHED'
}

export async function ensureTestCustomerBcExternalKey(
    customerId: string,
    bcCustomerNo?: string
) {
    const { Customer } = (global as any).DB_PRIMARY
    const customer = await Customer.findByPk(customerId)

    if (!customer) {
        throw new Error('Test customer not found')
    }

    if (!bcCustomerNo && customer.externalKey?.startsWith('BC:CUSTOMER:')) {
        return {
            bcCustomerNo: customer.externalKey.slice('BC:CUSTOMER:'.length),
            externalKey: customer.externalKey,
        }
    }

    const resolvedBcCustomerNo = bcCustomerNo || `C-${customerId.replace(/-/g, '').slice(-12)}`
    const externalKey = `BC:CUSTOMER:${resolvedBcCustomerNo}`

    await customer.update({ externalKey })
    return {
        bcCustomerNo: resolvedBcCustomerNo,
        externalKey,
    }
}

export async function createTestBcBlanketSalesOrder(
    customerId: string,
    overrides: BcBlanketSalesOrderOverrides = {}
) {
    const { BcBlanketSalesOrder } = (global as any).DB_PRIMARY
    const { v7: uuidv7 } = await import('uuid')
    const suffix = uniqueId()
    const { bcCustomerNo } = await ensureTestCustomerBcExternalKey(
        customerId,
        overrides.bcCustomerNo
    )
    const no = overrides.no || `BSO-${suffix}`
    const projectCode = overrides.projectCode ?? `PRJ-${suffix}`

    return BcBlanketSalesOrder.create({
        id: uuidv7(),
        bcId: uuidv7(),
        no,
        projectCode,
        sellToCustomerNo: bcCustomerNo,
        status: overrides.status ?? 'Released',
        rawPayload: {
            no,
            projectcode: projectCode,
            sellToCustomerNo: bcCustomerNo,
        },
        lastSyncedAt: new Date(),
    })
}

export async function createTestBcBlanketSalesOrderLine(
    documentNo: string,
    overrides: BcBlanketSalesOrderLineOverrides = {}
) {
    const { BcBlanketSalesOrderLine } = (global as any).DB_PRIMARY
    const { v7: uuidv7 } = await import('uuid')
    const lineNo = overrides.lineNo ?? 10000

    return BcBlanketSalesOrderLine.create({
        id: uuidv7(),
        bcId: uuidv7(),
        documentNo,
        lineNo,
        itemNo: overrides.itemNo ?? `ITEM-${uniqueId()}`,
        description: overrides.description ?? 'Test BSO Line',
        description2: null,
        quantity: overrides.quantity ?? 10,
        uom: 'PCS',
        thickness: null,
        hollow: null,
        diameter: null,
        width: null,
        length: overrides.length ?? null,
        wiredNonWired: null,
        panel: null,
        uom2nd: null,
        outstandingQuantity: overrides.outstandingQuantity ?? 10,
        ItemId: overrides.ItemId ?? null,
        ProductMasterId: overrides.ProductMasterId ?? null,
        localMatchStatus: overrides.localMatchStatus ?? null,
        localMatchReason: overrides.localMatchReason ?? null,
        rawPayload: {
            documentNo,
            lineNo,
            itemNo: overrides.itemNo,
        },
        lastSyncedAt: new Date(),
    })
}

export async function createTestProjectBsoSetup(
    customerId: string,
    options: ProjectBsoSetupOptions = {}
) {
    const { ProductMaster, Item } = (global as any).DB_PRIMARY
    const { v7: uuidv7 } = await import('uuid')
    const suffix = options.suffix || uniqueId()
    const itemNo = options.itemNo || `ITEM-${suffix}`
    const lengthMm = options.lengthMm ?? 3000

    const product = await ProductMaster.create({
        id: uuidv7(),
        category: 'PANEL',
        code: `BSO-PNL-${suffix}`,
        externalKey: null,
        name: `BSO Panel ${suffix}`,
        description: null,
        panelType: 'XS',
        thicknessMm: 100,
        diameterMm: 64,
        hollowCount: 7,
        widthMm: 600,
        wireType: 'NON_WIRE',
        wiredCode: '00',
        dryWeightPerM2: 44.2,
        lengthStepMm: 100,
        minLengthMm: 1000,
        maxLengthMm: 6000,
        displaySpecification: '100 x 64 x 7 x 600 mm (N)',
        unitOfMeasure: 'piece',
        unitWeightKg: null,
        status: options.productStatus || 'PUBLISHED',
        everPublished: options.productStatus !== 'DRAFT',
        isImported: false,
        notes: null,
        ImageUploadId: null,
    })
    const item = await Item.create({
        id: uuidv7(),
        ProductMasterId: product.id,
        itemCode: `BSO-ITEM-${suffix}`,
        externalKey: `BC:ITEM:${itemNo}`,
        lengthMm,
        stockPcs: 0,
    })

    const bso = await createTestBcBlanketSalesOrder(customerId, {
        no: options.bsoNo || `BSO-${suffix}`,
        bcCustomerNo: options.bcCustomerNo,
    })
    const bsoLine = await createTestBcBlanketSalesOrderLine(bso.no, {
        lineNo: options.lineNo ?? 10000,
        itemNo,
        length: lengthMm,
        ItemId: item.id,
        ProductMasterId: product.id,
        localMatchStatus: 'MATCHED',
        localMatchReason: null,
    })

    return {
        bcCustomerNo: bso.sellToCustomerNo,
        itemNo,
        product,
        item,
        bso,
        bsoLine,
        lengthMm,
    }
}

// ============================================
// PRODUCT MASTER FIXTURES
// ============================================

interface PanelProductOverrides {
    name?: string
    description?: string
    panelType?: PanelTypeType
    thicknessMm?: number
    diameterMm?: number
    hollowCount?: number
    widthMm?: number
    wireType?: 'WIRED' | 'NON_WIRE' | 'NON_WIRE_V' | 'V_SHAPE' | 'TWELVE' | 'REAR' | 'NON_WIRE_V_GROOVE'
    wiredCode?: '00' | '30' | '45' | '54' | '60'
    dryWeightPerM2?: number
    lengthStepMm?: number
    minLengthMm?: number
    maxLengthMm?: number
    status?: 'DRAFT' | 'PUBLISHED'
    ImageUploadId?: string
}

interface AccessoryProductOverrides {
    name?: string
    description?: string
    displaySpecification?: string
    unitOfMeasure?: string
    unitWeightKg?: number
    status?: 'DRAFT' | 'PUBLISHED' | 'INACTIVE'
    ImageUploadId?: string
}

/**
 * Create a test PANEL product master
 * Default: PUBLISHED status
 */
export async function createTestPanelProduct(overrides: PanelProductOverrides = {}) {
    const suffix = uniqueId()
    const uploadId = overrides.ImageUploadId
        ? overrides.ImageUploadId
        : (await createTestPendingUploadWithFile('system-test', {
            objectKey: `temp/products/image/${suffix}.jpg`,
            originalName: `product-${suffix}.jpg`,
            contentType: 'image/jpeg',
            isPublic: true,
        })).id

    const result = await createProductMasterUseCase.execute({
        category: 'PANEL',
        name: overrides.name ?? `Test Panel ${suffix}`,
        description: overrides.description,
        panelType: overrides.panelType ?? 'XS',
        thicknessMm: overrides.thicknessMm ?? 100,
        diameterMm: overrides.diameterMm ?? 64,
        hollowCount: overrides.hollowCount ?? 7,
        widthMm: overrides.widthMm ?? 600,
        wireType: overrides.wireType ?? 'NON_WIRE',
        wiredCode: overrides.wiredCode ?? '00',
        dryWeightPerM2: overrides.dryWeightPerM2 ?? 44.2,
        lengthStepMm: overrides.lengthStepMm ?? 100,
        minLengthMm: overrides.minLengthMm ?? 1000,
        maxLengthMm: overrides.maxLengthMm ?? 6000,
        unitOfMeasure: 'piece',
        ImageUploadId: uploadId,
        status: overrides.status ?? 'PUBLISHED',
    })
    return result
}

/**
 * Create a test ACCESSORY product master
 * Default: PUBLISHED status
 */
export async function createTestAccessoryProduct(overrides: AccessoryProductOverrides = {}) {
    const suffix = uniqueId()
    const uploadId = overrides.ImageUploadId
        ? overrides.ImageUploadId
        : (await createTestPendingUploadWithFile('system-test', {
            objectKey: `temp/products/image/${suffix}.jpg`,
            originalName: `product-${suffix}.jpg`,
            contentType: 'image/jpeg',
            isPublic: true,
        })).id

    const result = await createProductMasterUseCase.execute({
        category: 'ACCESSORY',
        name: overrides.name || `Test Accessory ${suffix}`,
        description: overrides.description,
        displaySpecification: overrides.displaySpecification || 'Standard mounting bracket',
        unitOfMeasure: overrides.unitOfMeasure || 'piece',
        unitWeightKg: overrides.unitWeightKg || 0.5,
        ImageUploadId: uploadId,
        status: overrides.status || 'PUBLISHED',
    })
    return result
}

// ============================================
// ITEM FIXTURES
// ============================================

interface ItemOverrides {
    ProductMasterId?: string
    lengthMm?: number | null
}

/**
 * Create a test item using CreateItemUseCase
 * - If ProductMasterId not provided, creates a default PANEL product master first
 * - lengthMm required for PANEL; null for ACCESSORY
 */
export async function createTestItem(overrides: ItemOverrides = {}) {
    let ProductMasterId = overrides.ProductMasterId

    if (!ProductMasterId) {
        const product = await createTestPanelProduct()
        ProductMasterId = product.id
    }

    const result = await createItemUseCase.execute({
        ProductMasterId,
        lengthMm: overrides.lengthMm ?? 3000,
    })

    return result
}

// ============================================
// QR BATCH FIXTURES
// ============================================

interface QrBatchOverrides {
    ProductMasterId?: string
    lengthMm?: number
    ProjectId?: string | null
    CreatedByAccountId?: string
    bundles?: Array<{ index: number; qty: number }>
}

/**
 * Create a test QR batch using CreateQrBatchUseCase
 * - If ProductMasterId not provided, creates a default PANEL product master first
 * - If ProjectId not provided, creates a customer + project first (optional)
 */
export async function createTestQrBatch(overrides: QrBatchOverrides = {}) {
    let ProductMasterId = overrides.ProductMasterId
    let ProjectId = overrides.ProjectId

    if (!ProductMasterId) {
        // Use an uncapped thickness so stock-flow fixtures can retain their own bundle quantities.
        const product = await createTestPanelProduct({ thicknessMm: 80 })
        ProductMasterId = product.id
    }

    if (ProjectId === undefined) {
        const customer = await createTestCustomer()
        const project = await createTestProject(customer.id)
        ProjectId = project.id
    }

    const result = await createQrBatchUseCase.execute(
        {
            ProductMasterId,
            lengthMm: overrides.lengthMm ?? 3000,
            ProjectId: ProjectId ?? undefined,
            bundles: overrides.bundles || [
                { index: 1, qty: 10 },
                { index: 2, qty: 10 },
            ],
        },
        overrides.CreatedByAccountId
    )

    return result
}

// ============================================
// SYSTEM SETTING FIXTURES
// ============================================

interface SystemSettingOverrides {
    key?: string
    value?: string
    valueType?: 'INT' | 'BOOL' | 'STRING'
    status?: 'ACTIVE' | 'INACTIVE'
    description?: string
}

/**
 * Create a test system setting
 */
export async function createTestSystemSetting(overrides: SystemSettingOverrides = {}) {
    const suffix = uniqueId()
    const result = await createSystemSettingUseCase.execute({
        key: overrides.key || `test.setting.${suffix}`,
        value: overrides.value || '1',
        valueType: overrides.valueType || 'INT',
        status: overrides.status || 'ACTIVE',
        description: overrides.description,
    })
    return result
}

// ============================================
// DELIVERY BLACKOUT FIXTURES
// ============================================

interface DeliveryBlackoutOverrides {
    type?: 'HOLIDAY' | 'OPERATIONAL'
    startDate?: string
    endDate?: string
    reason?: string
    status?: 'ACTIVE' | 'INACTIVE'
}

/**
 * Create a test delivery blackout
 */
export async function createTestDeliveryBlackout(overrides: DeliveryBlackoutOverrides = {}) {
    const result = await createDeliveryBlackoutUseCase.execute({
        type: overrides.type || 'HOLIDAY',
        startDate: overrides.startDate || '2026-01-01',
        endDate: overrides.endDate || '2026-01-02',
        reason: overrides.reason,
        status: overrides.status || 'ACTIVE',
    })
    return result
}

// ============================================
// TRUCK FIXTURES
// ============================================

interface TruckOverrides {
    size?: 'STANDARD' | 'MEDIUM' | 'LARGE'
    maxLoadTon?: number
    belowToleranceTon?: number
    aboveToleranceTon?: number
    status?: 'ACTIVE' | 'INACTIVE'
    ImageUploadId?: string
    accountId?: string
}

/**
 * Create a test truck directly in DB (avoids storage dependency)
 * Default: MEDIUM size, 10 ton capacity, ACTIVE
 */
export async function createTestTruck(overrides: TruckOverrides = {}) {
    const { Truck } = (global as any).DB_PRIMARY
    const { v7: uuidv7 } = await import('uuid')
    const suffix = uniqueId()

    const accountId = overrides.accountId || uuidv7()
    const uploadId = overrides.ImageUploadId
        ? overrides.ImageUploadId
        : (await createTestUpload(accountId, {
            objectKey: `permanent/trucks/image/${suffix}.jpg`,
            originalName: `truck-${suffix}.jpg`,
            contentType: 'image/jpeg',
            isPublic: true,
            status: 'CONFIRMED',
        })).id

    const id = uuidv7()
    await Truck.create({
        id,
        ImageUploadId: uploadId,
        size: overrides.size || 'MEDIUM',
        maxLoadTon: overrides.maxLoadTon || 10,
        belowToleranceTon: overrides.belowToleranceTon ?? 0,
        aboveToleranceTon: overrides.aboveToleranceTon ?? 0,
        status: overrides.status || 'ACTIVE',
    })

    return {
        id,
        ImageUploadId: uploadId,
        size: overrides.size || 'MEDIUM',
        maxLoadTon: overrides.maxLoadTon || 10,
        belowToleranceTon: overrides.belowToleranceTon ?? 0,
        aboveToleranceTon: overrides.aboveToleranceTon ?? 0,
        status: overrides.status || 'ACTIVE',
    }
}

// ============================================
// NOTIFICATION FIXTURES
// ============================================

interface NotificationOverrides {
    title?: string
    message?: string
    type?: string
    ref?: string
    refId?: string | number
    projectId?: string | null
}

/**
 * Create a test notification using the CreateNotificationsUseCase
 * Returns the number of notifications created
 */
export async function createTestNotification(
    userId: string,
    overrides: NotificationOverrides = {}
) {
    const result = await createNotificationsUseCase.execute({
        userIds: [userId],
        title: overrides.title || 'Test Notification',
        message: overrides.message || 'Test notification message',
        type: overrides.type || 'ORDER_CREATED',
        ref: overrides.ref || 'order',
        refId: overrides.refId || '1',
        projectId: overrides.projectId ?? null,
    })

    return result
}

// ============================================
// PROJECT ALLOWED PRODUCT HELPER
// ============================================

/**
 * Assign product(s) to a project (allow product for ordering)
 */
export async function assignProductsToProject(projectId: string, productMasterIds: string[]) {
    const { ProjectAllowedProduct } = (global as any).DB_PRIMARY
    const entries = productMasterIds.map(productMasterId => ({
        ProjectId: projectId,
        ProductMasterId: productMasterId,
    }))
    await ProjectAllowedProduct.bulkCreate(entries, { ignoreDuplicates: true })
}

/**
 * Enable self collection for already-allowed products in a project.
 */
export async function enableSelfCollectionForProjectProducts(
    projectId: string,
    productMasterIds: string[]
) {
    const { ProjectAllowedProduct } = (global as any).DB_PRIMARY
    await ProjectAllowedProduct.update(
        { selfCollectionEnabled: true },
        {
            where: {
                ProjectId: projectId,
                ProductMasterId: productMasterIds,
            },
        }
    )
}

// ============================================
// ORDER FIXTURES
// ============================================

interface OrderOverrides {
    fulfillmentMethod?: 'DELIVERY' | 'SELF_COLLECTION'
    TruckId?: string
    truckCount?: number
    lorryCrane?: boolean
    deliveryStartDate?: string
    deliveryEndDate?: string
    shippingName?: string
    shippingCompany?: string
    shippingPhone?: string
    shippingAddress?: string
    postalCode?: string
    customerPoNumber?: string
    customerPoBase?: string | null
    orderCreationMode?: 'COMBINE' | 'SPLIT'
    items?: Array<{ ProductMasterId: string; lengthMm?: number; quantity: number; displayOrder?: number }>
}

interface CreateOrderDeps {
    projectId: string
    accountId: string
    truckId: string
    panelProductId: string
}

/**
 * Ensures explicitly provided order fixture items can pass the Project-BSO SO
 * snapshot guard. Production creates these mappings from BC Project import/sync; this
 * helper only adapts legacy tests that pass custom order items directly.
 */
export async function ensureProjectBsoMappingsForOrderItems(
    projectId: string,
    items: NonNullable<OrderOverrides['items']>
) {
    const {
        Project,
        ProductMaster,
        ProjectAllowedProduct,
        ProjectBsoLineProduct,
        BcBlanketSalesOrderLine,
    } = (global as any).DB_PRIMARY
    const { v7: uuidv7 } = await import('uuid')

    const project = await Project.findByPk(projectId, {
        attributes: ['id', 'code', 'bcBlanketOrderNo', 'BcBlanketSalesOrderId'],
        raw: true,
    }) as {
        code: string
        bcBlanketOrderNo: string | null
        BcBlanketSalesOrderId: string | null
    } | null

    if (!project?.BcBlanketSalesOrderId || !project.bcBlanketOrderNo) {
        return
    }

    const productMasterIds = Array.from(new Set(items.map(item => item.ProductMasterId)))
    const products = await ProductMaster.findAll({
        attributes: ['id', 'category'],
        where: { id: productMasterIds },
        raw: true,
    }) as Array<{ id: string; category: string }>
    const categoryByProductMasterId = new Map(
        products.map(product => [product.id, product.category])
    )
    const mappingKey = (ProductMasterId: string, lengthMm: number | null) =>
        `${ProductMasterId}:${lengthMm ?? 'NULL'}`

    const uniqueCandidates = new Map<string, {
        ProductMasterId: string
        lengthMm: number | null
        sourceIndex: number
    }>()

    items.forEach((item, index) => {
        const lengthMm = categoryByProductMasterId.get(item.ProductMasterId) === 'PANEL'
            && item.lengthMm != null
            ? Number(item.lengthMm)
            : null
        const key = mappingKey(item.ProductMasterId, lengthMm)

        if (!uniqueCandidates.has(key)) {
            uniqueCandidates.set(key, {
                ProductMasterId: item.ProductMasterId,
                lengthMm,
                sourceIndex: index,
            })
        }
    })

    const existingMappings = await ProjectBsoLineProduct.findAll({
        where: {
            ProjectId: projectId,
            ProductMasterId: productMasterIds,
        },
        attributes: ['ProductMasterId', 'lengthMm'],
        raw: true,
    }) as Array<{ ProductMasterId: string; lengthMm: number | string | null }>
    const existingMappingKeys = new Set(
        existingMappings.map(mapping => mappingKey(
            mapping.ProductMasterId,
            mapping.lengthMm == null ? null : Number(mapping.lengthMm)
        ))
    )
    const missingCandidates = Array.from(uniqueCandidates.values())
        .filter(candidate => !existingMappingKeys.has(
            mappingKey(candidate.ProductMasterId, candidate.lengthMm)
        ))

    if (!missingCandidates.length) {
        return
    }

    const missingProductMasterIds = Array.from(new Set(
        missingCandidates.map(candidate => candidate.ProductMasterId)
    ))

    await ProjectAllowedProduct.bulkCreate(
        missingProductMasterIds.map(ProductMasterId => ({
            ProjectId: projectId,
            ProductMasterId,
        })),
        { ignoreDuplicates: true }
    )

    const allowedProducts = await ProjectAllowedProduct.findAll({
        attributes: ['id', 'ProductMasterId'],
        where: {
            ProjectId: projectId,
            ProductMasterId: missingProductMasterIds,
        },
        raw: true,
    }) as Array<{ id: number; ProductMasterId: string }>
    const allowedProductIdByProductMasterId = new Map(
        allowedProducts.map(allowedProduct => [
            allowedProduct.ProductMasterId,
            Number(allowedProduct.id),
        ])
    )
    const existingMaxLineNo = await BcBlanketSalesOrderLine.max('lineNo', {
        where: { documentNo: project.bcBlanketOrderNo },
    })
    const baseLineNo = Math.max(900000, Number(existingMaxLineNo || 0) + 1)
    const now = new Date()
    const bsoLineRows = missingCandidates.map((candidate, index) => {
        const lineNo = baseLineNo + index

        return {
            id: uuidv7(),
            bcId: uuidv7(),
            documentNo: project.bcBlanketOrderNo,
            lineNo,
            itemNo: `TEST-${lineNo}`,
            description: 'Test fixture BSO line',
            description2: null,
            quantity: 10,
            uom: 'PCS',
            thickness: null,
            hollow: null,
            diameter: null,
            width: null,
            length: candidate.lengthMm,
            wiredNonWired: null,
            panel: null,
            uom2nd: null,
            outstandingQuantity: 10,
            ItemId: null,
            ProductMasterId: candidate.ProductMasterId,
            localMatchStatus: 'MATCHED',
            localMatchReason: null,
            rawPayload: {
                documentNo: project.bcBlanketOrderNo,
                lineNo,
                itemNo: `TEST-${lineNo}`,
            },
            lastSyncedAt: now,
        }
    })

    const mappingRows = missingCandidates.flatMap((candidate, index) => {
        const lineNo = baseLineNo + index
        const allowedProductId = allowedProductIdByProductMasterId.get(candidate.ProductMasterId)

        if (!allowedProductId) {
            return []
        }

        return [{
            ProjectId: projectId,
            ProjectAllowedProductId: allowedProductId,
            BcBlanketSalesOrderId: project.BcBlanketSalesOrderId,
            BcBlanketSalesOrderLineId: bsoLineRows[index].id,
            ProductMasterId: candidate.ProductMasterId,
            ItemId: null,
            bcBlanketOrderNo: project.bcBlanketOrderNo,
            bcBlanketOrderLineNo: lineNo,
            bcBlanketOrderLineItemNo: `TEST-${lineNo}`,
            lengthMm: candidate.lengthMm,
        }]
    })

    if (!mappingRows.length) {
        return
    }

    await BcBlanketSalesOrderLine.bulkCreate(bsoLineRows)
    await ProjectBsoLineProduct.bulkCreate(mappingRows)
}

/** Clear suite-owned mutable order data without deleting shared masters or reseeding RBAC. */
export async function clearOrderTestState(projectIds: string[]) {
    const { sequelize, Order, OrderReplacementClaim, Notification, BcIntegrationOutbox } = (global as any).DB_PRIMARY
    const ids = [...new Set(projectIds)]
    if (ids.length === 0) return

    await sequelize.transaction(async (transaction: any) => {
        const orders = await Order.findAll({ where: { ProjectId: ids }, attributes: ['id'], raw: true, transaction })
        const orderIds = orders.map((order: { id: number }) => order.id)
        if (orderIds.length > 0) {
            // Claim items restrict OrderItem deletion; deleting claims first cascades their children.
            await OrderReplacementClaim.destroy({ where: { OrderId: orderIds }, transaction })
            await BcIntegrationOutbox.destroy({
                where: { sourceType: 'ORDER', sourceId: orderIds.map(String) }, transaction,
            })
            // DB cascades remove items/status logs/change logs without per-row cleanup queries.
            await Order.destroy({ where: { id: orderIds }, transaction })
        }
        await Notification.destroy({ where: { ProjectId: ids }, transaction })
    })
}

/**
 * Create a test order using the actual CreateOrderUseCase
 * Requires: project, account, truck, and panel product already created
 */
export async function createTestOrder(
    deps: CreateOrderDeps,
    overrides: OrderOverrides = {}
) {
    const fulfillmentMethod =
        overrides.fulfillmentMethod || ORDER.FULFILLMENT_METHOD.DELIVERY

    // Use dynamic dates relative to "now" (test time-controlled via fake timers)
    // Default window: start = today + lead time (system setting), end = start + 4 days
    const { SystemSetting } = (global as any).DB_PRIMARY
    const leadTimeKey =
        fulfillmentMethod === ORDER.FULFILLMENT_METHOD.SELF_COLLECTION
            ? SYSTEM_SETTING.KEY.COLLECTION_LEAD_TIME_DAYS
            : SYSTEM_SETTING.KEY.DELIVERY_LEAD_TIME_DAYS
    const leadSetting = await SystemSetting.findOne({
        where: { key: leadTimeKey, status: 'ACTIVE' },
    })
    const leadTimeDays = leadSetting?.value ? Number(leadSetting.value) : 0

    const baseDate = parseDateOnlyInTz(todaySgDateOnly())
    baseDate.setDate(baseDate.getDate() + leadTimeDays)
    const startDate = baseDate
    const endDate = new Date(startDate.getTime())
    endDate.setDate(endDate.getDate() + 4)
    const orderItems = (overrides.items || [
        { ProductMasterId: deps.panelProductId, lengthMm: 3000, quantity: 5, displayOrder: 1 },
    ]).map((item, index) => ({
        ...item,
        displayOrder: item.displayOrder ?? (index + 1),
    }))

    await ensureProjectBsoMappingsForOrderItems(deps.projectId, orderItems)

    const result = await createOrderUseCase.execute({
        projectId: deps.projectId,
        CreatedByAccountId: deps.accountId,
        actorRole: 'Customer Creator',
        data: {
            fulfillmentMethod,
            TruckId:
                fulfillmentMethod === ORDER.FULFILLMENT_METHOD.DELIVERY
                    ? (overrides.TruckId || deps.truckId)
                    : overrides.TruckId,
            truckCount:
                fulfillmentMethod === ORDER.FULFILLMENT_METHOD.DELIVERY
                    ? (overrides.truckCount ?? 1)
                    : overrides.truckCount,
            lorryCrane:
                fulfillmentMethod === ORDER.FULFILLMENT_METHOD.DELIVERY
                    ? (overrides.lorryCrane ?? false)
                    : overrides.lorryCrane,
            deliveryStartDate: overrides.deliveryStartDate || toSgDateOnly(startDate),
            deliveryEndDate: overrides.deliveryEndDate || toSgDateOnly(endDate),
            shippingName: overrides.shippingName || 'Test Recipient',
            shippingCompany: overrides.shippingCompany || 'Test Company',
            shippingPhone: overrides.shippingPhone || '08123456789',
            shippingAddress: overrides.shippingAddress || 'Jl. Test No. 123',
            postalCode: overrides.postalCode || '12345',
            // Legacy fixture callers may still name the base customerPoNumber.
            customerPoBase: overrides.customerPoBase !== undefined ? overrides.customerPoBase : overrides.customerPoNumber,
            orderCreationMode: overrides.orderCreationMode,
            items: orderItems,
        },
    })
    return result.orders
}

// ============================================
// UPLOAD FIXTURES
// ============================================

interface UploadOverrides {
    objectKey?: string
    originalName?: string
    bucket?: string
    contentType?: string
    isPublic?: boolean
    status?: 'PENDING' | 'CONFIRMED' | 'DELETED'
    /** Optional upload context for context-specific confirmation tests. */
    context?: string
}

/**
 * Create a test upload record directly in DB
 * Does NOT interact with actual storage - use for testing DB operations
 * @param accountId - Account ID who "uploaded" the file
 * @param overrides - Field overrides
 */
export async function createTestUpload(
    accountId: string,
    overrides: UploadOverrides = {}
) {
    const { Upload } = (global as any).DB_PRIMARY
    const { v7: uuidv7 } = await import('uuid')
    const suffix = uniqueId()

    const upload = await Upload.create({
        id: uuidv7(), // UUID primary key required
        objectKey: overrides.objectKey || `permanent/test/${suffix}/test-file.pdf`,
        originalName: overrides.originalName || `test-file-${suffix}.pdf`,
        bucket: overrides.bucket || 'test-bucket',
        contentType: overrides.contentType || 'application/pdf',
        isPublic: overrides.isPublic ?? false,
        status: overrides.status || 'CONFIRMED',
        context: overrides.context,
        AccountId: accountId,
    })

    return upload
}

interface UserGuideOverrides {
    title?: string
    description?: string
    PdfUploadId?: string | null
    VideoUploadId?: string | null
}

type UserGuideUploadFormat = 'pdf' | 'video'

interface UserGuideUploadOverrides extends UploadOverrides {
    addToStorage?: boolean
}

/** Create a domain-valid PDF or video upload for User Guide tests. */
export async function createTestUserGuideUpload(
    accountId: string,
    format: UserGuideUploadFormat,
    overrides: UserGuideUploadOverrides = {}
) {
    const suffix = uniqueId()
    const isPdf = format === 'pdf'
    const extension = isPdf ? 'pdf' : 'mp4'
    const { addToStorage = true, ...uploadOverrides } = overrides
    const status = uploadOverrides.status ?? 'PENDING'
    const lifecycleDirectory = status === 'PENDING' ? 'temp' : 'permanent'
    const upload = await createTestUpload(accountId, {
        objectKey: `${lifecycleDirectory}/user-guides/${format}/${suffix}.${extension}`,
        originalName: `user-guide-${suffix}.${extension}`,
        contentType: isPdf ? 'application/pdf' : 'video/mp4',
        context: isPdf
            ? USER_GUIDE.UPLOAD_CONTEXT.PDF
            : USER_GUIDE.UPLOAD_CONTEXT.VIDEO,
        isPublic: true,
        status,
        ...uploadOverrides,
    })

    if (addToStorage) mockStorageProvider.addFile(upload.objectKey)
    return upload
}

/** Create a User Guide record directly for read/update/delete integration tests. */
export async function createTestUserGuide(overrides: UserGuideOverrides = {}) {
    const { UserGuide } = (global as any).DB_PRIMARY
    const { v7: uuidv7 } = await import('uuid')
    const suffix = uniqueId()

    return UserGuide.create({
        id: uuidv7(),
        title: overrides.title || `User Guide ${suffix}`,
        description: overrides.description || `User Guide description ${suffix}`,
        PdfUploadId: overrides.PdfUploadId ?? null,
        VideoUploadId: overrides.VideoUploadId ?? null,
    })
}

/** Attach a guide to visible roles with one pivot insert. */
export async function assignUserGuideVisibleRoles(
    UserGuideId: string,
    roleIds: string[]
) {
    if (roleIds.length === 0) return
    const { UserGuideRole } = (global as any).DB_PRIMARY
    await UserGuideRole.bulkCreate(roleIds.map((RoleId) => ({ UserGuideId, RoleId })))
}

/**
 * Create a PENDING upload (simulates file just uploaded, not yet confirmed)
 */
export async function createTestPendingUpload(
    accountId: string,
    overrides: UploadOverrides = {}
) {
    const suffix = uniqueId()
    return createTestUpload(accountId, {
        objectKey: `temp/test/${suffix}/pending-file.pdf`,
        status: 'PENDING',
        ...overrides,
    })
}

/**
 * Create a PENDING upload and ensure the file exists in mock storage
 * Use this when the upload will be confirmed (confirmUploadUseCase)
 */
export async function createTestPendingUploadWithFile(
    accountId: string,
    overrides: UploadOverrides = {}
) {
    const upload = await createTestPendingUpload(accountId, overrides)
    mockStorageProvider.addFile(upload.objectKey)
    return upload
}

// Re-export ROLE_ID for convenience
export { ROLE_ID }
export * from './rbac'
