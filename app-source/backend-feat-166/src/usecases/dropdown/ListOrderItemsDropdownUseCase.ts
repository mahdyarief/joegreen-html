/**
 * ListOrderItemsDropdownUseCase - Read replacement-claim or production-planning SO lines.
 */
import { Op, WhereOptions } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import {
    DROPDOWN_CONTEXT,
    PRODUCT_MASTER,
    PanelTypeType,
    getProductionPlanningConcreteDensityKgPerM3,
    getQrBundleMaxPcsByThickness,
    getQrBundleMinPcsByThickness,
} from '../../constants/AppConstants'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { OrderItemModel } from '../../models/OrderItemModel'
import { OrderModel } from '../../models/OrderModel'
import {
    OrderItemsDropdownParamSchema,
    OrderItemsDropdownParamDto,
    OrderItemsDropdownQuerySchema,
    OrderItemsDropdownQueryDto,
} from '../../schemas/DropdownSchema'
import { resolveDropdownPageSize } from './helpers/DropdownPageSizeHelper'
import { toNumberOrNull } from './helpers/DropdownNumberHelper'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { accessDenied, badRequest } from '../../helpers/ErrorHelper'
import { ORDER } from '../../constants/AppConstants'

interface ListOrderItemsDropdownParams {
    params: unknown
    query: unknown
    /** Trusted account context supplied by the authenticated controller, never query input. */
    actor?: { CustomerId?: string | null }
}

/** Planning-only fields; snapshots and current master values have distinct provenance. */
export interface ProductionPlanningOrderItemMetadata {
    // Saved line identity remains available even when the current master is missing.
    ProductMasterId: string
    displayOrder: number
    // Current master metadata drives bundle configuration; no dimension-string parsing.
    thicknessMm: number | null
    /** Current master diameter for lane grouping; zero is valid, null is unavailable. */
    diameterMm: number | null
    panelType: PanelTypeType | null
    minPcsPerBundle: number | null
    maxPcsPerBundle: number | null
    // Volume inputs come from the SO snapshot, never substituted from the current master.
    snapWidthMm: number | null
    snapDryWeightPerM2: number | null
    /** Confirmed BE configuration in kg/m3; null is unavailable, not zero. */
    concreteDensityKgPerM3: number | null
}

export interface OrderItemDropdownItem {
    id: string
    itemCode: string | null
    ItemId: string | null
    snapProductCode: string
    snapProductName: string
    snapDisplaySpecification: string | null
    category: string
    lengthMm: number | null
    quantity: number
}

/** A successful planning-context record must contain every planning field, including nulls. */
export type ProductionPlanningOrderItemDropdownItem = OrderItemDropdownItem & ProductionPlanningOrderItemMetadata

/** Committed planning PCS and its derived remainder; neither field represents actual production. */
export interface ProductionPlanningOrderItemQuantities {
    qtyProductionPlanned: number
    qtyRemainingToPlan: number
}

export type ProductionPlanningOrderItemResult = ProductionPlanningOrderItemDropdownItem & ProductionPlanningOrderItemQuantities

export class ListOrderItemsDropdownUseCase {
    /**
     * Return a bounded SO line lookup with planning metadata only when explicitly requested.
     * The default path deliberately skips parent/status checks and master joins for compatibility.
     * Planning contexts use trusted internal audience, independently of module permissions.
     */
    async execute(input: ListOrderItemsDropdownParams): Promise<Array<OrderItemDropdownItem | ProductionPlanningOrderItemResult>> {
        const { params, query } = input
        const { orderId } = validate<OrderItemsDropdownParamDto>(OrderItemsDropdownParamSchema, params)
        const dto = validate<OrderItemsDropdownQueryDto>(OrderItemsDropdownQuerySchema, query)
        const pageSize = resolveDropdownPageSize(dto.pageSize)

        const { OrderItem } = DB_PRIMARY

        const where: WhereOptions<OrderItemModel> = {
            OrderId: orderId,
            ...(dto.search ? {
                [Op.or]: [
                    { itemCode: { [Op.like]: `%${dto.search}%` } },
                    { snapProductCode: { [Op.like]: `%${dto.search}%` } },
                    { snapProductName: { [Op.like]: `%${dto.search}%` } },
                ],
            } : {}),
        }

        if (dto.context === DROPDOWN_CONTEXT.PRODUCTION_PLANNING || dto.context === DROPDOWN_CONTEXT.PRODUCTION_PLANNING_PROTOTYPE) {
            if (isExternalAccount({ CustomerId: input.actor?.CustomerId })) throw accessDenied('AccessDenied')
            return this.listPlanningItems(orderId, where, pageSize, dto.context === DROPDOWN_CONTEXT.PRODUCTION_PLANNING)
        }

        const items = await OrderItem.findAll({
            where,
            attributes: [
                'id',
                'itemCode',
                'ItemId',
                'snapProductCode',
                'snapProductName',
                'snapDisplaySpecification',
                'category',
                'lengthMm',
                'quantity',
            ],
            order: [
                ['id', 'ASC'],
            ],
            limit: pageSize,
        })

        return items.map((item: any) => ({
            id: item.id,
            itemCode: item.itemCode,
            ItemId: item.ItemId,
            snapProductCode: item.snapProductCode,
            snapProductName: item.snapProductName,
            snapDisplaySpecification: item.snapDisplaySpecification,
            category: item.category,
            lengthMm: item.lengthMm ? Number(item.lengthMm) : null,
            quantity: Number(item.quantity),
        }))
    }

    /**
     * Read saved PANEL lines for real planning or the read-only prototype.
     * Real planning requires a confirmed parent; only the prototype permits every status.
     * One optional master join retains saved snapshots without changing real order eligibility.
     * Missing/deleted masters leave metadata null rather than removing historical SO lines.
     * @param where - Validated parent scope and optional saved-field search predicates.
     * @param pageSize - Resolved dropdown limit; no count query or per-line lookup is needed.
     * @param requireConfirmed - Enforce real planning eligibility for direct-ID requests as well as dropdown selection.
     */
    private async listPlanningItems(
        orderId: number,
        where: WhereOptions<OrderItemModel>,
        pageSize: number,
        requireConfirmed: boolean
    ): Promise<ProductionPlanningOrderItemResult[]> {
        const { Order, OrderItem, ProductMaster } = DB_PRIMARY
        const order: OrderModel | null = await Order.findByPk(orderId, { attributes: ['id', 'status'] })
        if (!order) throw entityNotFound('Order')
        if (requireConfirmed && order.status !== ORDER.STATUS.ORDER_CONFIRMED) throw badRequest('ProductionPlanningOrderNotConfirmed')

        const items: OrderItemModel[] = await OrderItem.findAll({
            where: { ...where, category: PRODUCT_MASTER.CATEGORY.PANEL },
            attributes: [
                'id', 'itemCode', 'ItemId', 'snapProductCode', 'snapProductName',
                'snapDisplaySpecification', 'category', 'lengthMm', 'quantity',
                'ProductMasterId', 'displayOrder', 'snapWidthMm', 'snapDryWeightPerM2', 'qtyProductionPlanned',
            ],
            include: [{
                model: ProductMaster,
                as: 'ProductMaster',
                // Paranoid filtering excludes deleted masters from the join, not the saved SO line.
                required: false,
                attributes: ['thicknessMm', 'diameterMm', 'panelType'],
            }],
            order: [['displayOrder', 'ASC'], ['id', 'ASC']],
            limit: pageSize,
        })

        return items.map((item) => {
            // Keep current technical metadata distinct from the historical identity/volume snapshots.
            const thicknessMm = toNumberOrNull(item.ProductMaster?.thicknessMm)
            const panelType = item.ProductMaster?.panelType ?? null

            return {
                id: item.id,
                itemCode: item.itemCode,
                ItemId: item.ItemId,
                snapProductCode: item.snapProductCode,
                snapProductName: item.snapProductName,
                snapDisplaySpecification: item.snapDisplaySpecification,
                category: item.category,
                lengthMm: toNumberOrNull(item.lengthMm),
                quantity: Number(item.quantity),
                qtyProductionPlanned: Number(item.qtyProductionPlanned),
                // Preserve inconsistent values for diagnosis rather than silently clamping the remainder.
                qtyRemainingToPlan: Number(item.quantity) - Number(item.qtyProductionPlanned),
                ProductMasterId: item.ProductMasterId,
                displayOrder: Number(item.displayOrder),
                thicknessMm,
                diameterMm: toNumberOrNull(item.ProductMaster?.diameterMm),
                panelType,
                minPcsPerBundle: getQrBundleMinPcsByThickness(thicknessMm),
                maxPcsPerBundle: getQrBundleMaxPcsByThickness(thicknessMm),
                snapWidthMm: toNumberOrNull(item.snapWidthMm),
                snapDryWeightPerM2: toNumberOrNull(item.snapDryWeightPerM2),
                concreteDensityKgPerM3: getProductionPlanningConcreteDensityKgPerM3(panelType),
            }
        })
    }
}

export const listOrderItemsDropdownUseCase = new ListOrderItemsDropdownUseCase()
