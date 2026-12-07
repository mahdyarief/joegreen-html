/**
 * OrderValidationHelper - DRY validation functions for Create & Update Order
 */
import { Op, Transaction } from 'sequelize'
import { badRequest, badRequestWithDetails, entityNotFound } from '../../../helpers/ErrorHelper'
import {
    STATUS,
    PRODUCT_MASTER,
    ORDER,
    OrderFulfillmentMethodType,
    PROJECT,
} from '../../../constants/AppConstants'
import { ProductMasterModel } from '../../../models/ProductMasterModel'
import { OrderModel } from '../../../models/OrderModel'
import { todaySgDateOnly, parseDateOnlyInTz } from '../../../helpers/TimeHelper'
import { getDeliverySettings } from '../../../helpers/DeliverySettingsHelper'
import { normalizeProjectBsoStatus } from '../../../helpers/ProjectBsoStatusHelper'

const PROJECT_BSO_COMPLETED = 'PROJECT_BSO_COMPLETED'
const PROJECT_BSO_NOT_ORDERABLE = 'PROJECT_BSO_NOT_ORDERABLE'

/**
 * Blocks new Project transactions unless the local BSO status is orderable.
 */
export function assertProjectBsoOrderable(bsoStatus: unknown): void {
    const normalized = normalizeProjectBsoStatus(bsoStatus)

    if (!normalized.ok) {
        throw badRequestWithDetails(
            'ProjectBsoNotOrderable',
            PROJECT_BSO_NOT_ORDERABLE,
            { bsoStatus: normalized.value }
        )
    }

    if (normalized.value === PROJECT.BSO_STATUS.COMPLETED) {
        throw badRequestWithDetails(
            'ProjectBsoCompleted',
            PROJECT_BSO_COMPLETED,
            { bsoStatus: normalized.value }
        )
    }
}

/**
 * Loads the Project BSO status and applies the local transaction guard.
 */
export async function assertProjectBsoOrderableByProjectId(
    projectId: string,
    transaction?: Transaction
): Promise<void> {
    const { Project } = DB_PRIMARY

    const project = await Project.findByPk(projectId, {
        attributes: ['id', 'bsoStatus'],
        transaction,
    })

    if (!project) {
        throw entityNotFound('Project')
    }

    assertProjectBsoOrderable(project.bsoStatus)
}

/**
 * Validate an active project and optionally require an orderable BSO status.
 * Include BSO header references so create/update can reuse this trusted read
 * without a second Project query or any item-level BSO mapping lookup.
 */
export async function validateProject(
    projectId: string,
    options: { requireBsoOrderable?: boolean; transaction?: Transaction } = {}
) {
    const { Project } = DB_PRIMARY

    const project = await Project.findByPk(projectId, {
        attributes: ['id', 'code', 'status', 'siteAddress', 'CustomerId', 'bsoStatus', 'BcBlanketSalesOrderId', 'bcBlanketOrderNo'],
        transaction: options.transaction,
    })

    if (!project) {
        throw entityNotFound('Project')
    }

    if (project.status !== STATUS.ACTIVE) {
        throw badRequest('ProjectNotActive')
    }

    if (options.requireBsoOrderable) {
        assertProjectBsoOrderable(project.bsoStatus)
    }

    return project
}

/**
 * Validate truck exists and is ACTIVE, return snapshot data
 */
export async function validateTruck(truckId: string) {
    const { Truck } = DB_PRIMARY

    const truck = await Truck.findByPk(truckId, {
        attributes: ['id', 'size', 'maxLoadTon', 'belowToleranceTon', 'aboveToleranceTon', 'status'],
    })

    if (!truck) {
        throw entityNotFound('Truck')
    }

    if (truck.status !== STATUS.ACTIVE) {
        throw badRequest('TruckNotActive')
    }

    return {
        truckSize: truck.size,
        truckMaxLoadTon: Number(truck.maxLoadTon),
        truckBelowToleranceTon: Number(truck.belowToleranceTon),
        truckAboveToleranceTon: Number(truck.aboveToleranceTon),
    }
}

/**
 * Validate delivery dates
 * - startDate >= today + ORDER_LEAD_TIME_DAYS
 * - endDate >= startDate
 */
export async function validateDeliveryDates(
    startDate: string,
    endDate: string,
    fulfillmentMethod: OrderFulfillmentMethodType
) {
    const settings = await getDeliverySettings()
    const leadTimeDays =
        fulfillmentMethod === ORDER.FULFILLMENT_METHOD.SELF_COLLECTION
            ? settings.collectionLeadTimeDays
            : settings.deliveryLeadTimeDays
    const { blackoutValidationEnabled } = settings

    const todaySg = todaySgDateOnly()
    const minStartDate = parseDateOnlyInTz(todaySg)
    minStartDate.setDate(minStartDate.getDate() + leadTimeDays)

    const start = parseDateOnlyInTz(startDate)
    const end = parseDateOnlyInTz(endDate)

    if (start.getTime() < minStartDate.getTime()) {
        throw badRequest('DeliveryStartDateTooEarly')
    }

    if (end.getTime() < start.getTime()) {
        throw badRequest('DeliveryEndDateBeforeStart')
    }

    if (blackoutValidationEnabled) {
        const { DeliveryBlackout } = DB_PRIMARY
        const overlap = await DeliveryBlackout.findOne({
            where: {
                status: STATUS.ACTIVE,
                startDate: { [Op.lte]: endDate },
                endDate: { [Op.gte]: startDate },
            },
        })

        if (overlap) {
            throw badRequest('DeliveryBlackoutOverlap')
        }
    }
}

/**
 * Validate products:
 * 1. Exist
 * 2. PUBLISHED status
 * 3. Allowed for the project (via INNER JOIN)
 * 4. If SELF_COLLECTION, require selfCollectionEnabled=true on allowed project products
 * Returns Map of ProductMasterId -> ProductMaster
 */
export async function validateProductsWithAllowed(
    projectId: string,
    productMasterIds: string[],
    fulfillmentMethod: OrderFulfillmentMethodType
): Promise<Map<string, ProductMasterModel>> {
    const { ProductMaster, ProjectAllowedProduct } = DB_PRIMARY

    const isSelfCollection = fulfillmentMethod === ORDER.FULFILLMENT_METHOD.SELF_COLLECTION

    // Single query with JOIN: enforce product eligibility directly in SQL.
    const products = await ProductMaster.findAll({
        where: {
            id: { [Op.in]: productMasterIds },
            status: PRODUCT_MASTER.STATUS.PUBLISHED,
        },
        include: [
            {
                model: ProjectAllowedProduct,
                as: 'AllowedProductEntries',
                required: true, // INNER JOIN 
                where: {
                    ProjectId: projectId,
                    ...(isSelfCollection
                        ? { selfCollectionEnabled: true }
                        : {}),
                },
                attributes: [],
            },
        ],
    })

    const productMap = new Map<string, ProductMasterModel>(
        products.map((p: ProductMasterModel) => [p.id, p])
    )

    // Check completeness
    for (const id of productMasterIds) {
        if (!productMap.has(id)) {
            // Keep one public error surface for not found / not allowed / not self-collection-eligible.
            throw badRequest('ProductItemInvalid')
        }
    }

    return productMap
}

/**
 * Validate configured panel length bounds and step origin without inventing defaults.
 * Invalid Product Master configuration is reported separately from invalid user input.
 * The minimum is the step origin; valid lengths need not be absolute multiples of the step.
 *
 * @param lengthMm Length already checked by the order schema for integer/technical limits.
 * @throws HTTP 400 for invalid product configuration, an out-of-range length, or an invalid step.
 */
export function validatePanelLength(
    lengthMm: number,
    minLengthMm: number | null,
    maxLengthMm: number | null,
    lengthStepMm: number | null
) {
    if (
        minLengthMm == null || maxLengthMm == null || lengthStepMm == null
        || !Number.isInteger(minLengthMm) || !Number.isInteger(maxLengthMm) || !Number.isInteger(lengthStepMm)
        || minLengthMm <= 0 || maxLengthMm < minLengthMm || lengthStepMm <= 0
    ) {
        throw badRequest('PanelLengthConfigurationInvalid')
    }

    if (lengthMm < minLengthMm || lengthMm > maxLengthMm) {
        throw badRequest('PanelLengthOutOfRange')
    }

    // A nonzero minimum offset is intentional: e.g. min 525, step 50 accepts 575.
    const offset = lengthMm - minLengthMm
    if (offset % lengthStepMm !== 0) {
        throw badRequest('PanelLengthInvalidStep')
    }
}

/**
 * Validate new panel identities using the already-loaded eligible products.
 * Update passes only reconcile inserts, preserving unchanged legacy lengths.
 * Schema validation remains responsible for integer input and the technical ceiling.
 *
 * @param products Complete eligible-product index from validateProductsWithAllowed.
 * @param items All create items, or only new/changed update identities. No DB reads occur here.
 */
export function validateOrderPanelLengths(
    products: Map<string, ProductMasterModel>,
    items: Array<{ ProductMasterId: string; lengthMm?: number | null }>
): void {
    for (const item of items) {
        const product = products.get(item.ProductMasterId)!
        if (product.category !== PRODUCT_MASTER.CATEGORY.PANEL) {
            continue
        }
        if (item.lengthMm == null) {
            throw badRequest('PanelLengthRequired')
        }
        validatePanelLength(item.lengthMm, product.minLengthMm, product.maxLengthMm, product.lengthStepMm)
    }
}

// ============================================
// UPDATE ORDER VALIDATIONS
// ============================================\
/**
 * Validate order exists and return it
 */
export async function validateOrderExists(orderId: number): Promise<OrderModel> {
    const { Order } = DB_PRIMARY

    const order = await Order.findByPk(orderId)

    if (!order) {
        throw entityNotFound('Order')
    }

    return order
}

