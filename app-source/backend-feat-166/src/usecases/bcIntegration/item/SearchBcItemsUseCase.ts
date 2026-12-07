import { Op } from 'sequelize'

import { ITEM, PRODUCT_MASTER } from '../../../constants/AppConstants'
import { badRequest } from '../../../helpers/ErrorHelper'
import { createBcSalesApiClient, BcApiClient } from '../../../helpers/bc/BcApiClient'
import { generatePanelWireTail, PANEL_WIRE_THICKNESS_CODES } from '../../../helpers/ProductWireHelper'
import { validate } from '../../../helpers/ZodHelper'
import { ItemModel } from '../../../models/ItemModel'
import { ProductMasterModel } from '../../../models/ProductMasterModel'
import {
    BcItemSearchQueryDto,
    BcItemSearchQuerySchema,
} from '../../../schemas/BcIntegrationSchema'
import {
    BC_ITEM_ENDPOINT,
    BcODataListResponse,
    buildBcItemExternalKey,
    buildBcItemSearchFilter,
    buildBcProductExternalKey,
    normalizeBcItemNo,
    normalizeNullableNumber,
    normalizeNullableString,
    RawBcItemSearchRow,
} from './helpers'

export const BC_ITEM_SEARCH_LOCAL_STATUS = {
    NEW: 'NEW',
    IMPORTED: 'IMPORTED',
    CONFLICT: 'CONFLICT',
    SKIPPED: 'SKIPPED',
} as const

export type TypeBcItemSearchLocalStatus =
    typeof BC_ITEM_SEARCH_LOCAL_STATUS[keyof typeof BC_ITEM_SEARCH_LOCAL_STATUS]

export type BcItemSearchResultRow = {
    no: string
    description: string | null
    description2: string | null
    baseUOM: string | null
    uom2nd: string | null
    thickness: number | null
    hollow: number | null
    diameter: number | null
    width: number | null
    length: number | null
    wiredNonWired: string | null
    kgPerM2: number | null
    panel: string | null
    remarks: string | null
    normalizedProductCode: string | null
    normalizedItemCode: string | null
    hasDimensionMismatch: boolean
    localStatus: {
        status: TypeBcItemSearchLocalStatus
        productMasterId: string | null
        itemId: string | null
        deletedAt: Date | null
    }
}

export type SearchBcItemsResult = {
    items: BcItemSearchResultRow[]
    count: number
    hasMore: boolean
    limit: number
}

type ProductLookupRow = {
    id: string
    category: string
    code: string
    externalKey: string | null
    panelType: string | null
    thicknessMm: number | null
    diameterMm: number | null
    hollowCount: number | null
    widthMm: number | null
    wireType: string | null
    wiredCode: string | null
    deletedAt: Date | null
}

type ItemLookupRow = {
    id: string
    ProductMasterId: string
    itemCode: string
    externalKey: string | null
    lengthMm: number | null
}

type PanelPreviewIdentity = {
    productCode: string
    itemCode: string
    hasDimensionMismatch: boolean
    panelType: string
    thicknessMm: number
    diameterMm: number
    hollowCount: number
    widthMm: number
    lengthMm: number
    wireType: string
    wiredCode: string
}

const BC_PANEL_PREFIX_TO_TYPE: Record<string, string> = {
    PC: 'XS',
    PS: 'XS',
    PW: 'XS_WATERPROOF',
    PL: 'XS_L_SHAPE',
    PT: 'XS_T_SHAPE',
    ZC: 'X3',
    ZS: 'X3',
    ZW: 'X3_WATERPROOF',
    ZL: 'X3_L_SHAPE',
    ZT: 'X3_T_SHAPE',
    YC: 'X2',
    YS: 'X2',
    YW: 'X2_WATERPROOF',
    YL: 'X2_L_SHAPE',
    YT: 'X2_T_SHAPE',
    XC: 'X1',
    XS: 'X1',
    XW: 'X1_WATERPROOF',
    XL: 'X1_L_SHAPE',
    XT: 'X1_T_SHAPE',
    UC: 'UL',
    US: 'UL',
    UW: 'UL_WATERPROOF',
    UL: 'UL_L_SHAPE',
    UT: 'UL_T_SHAPE',
}

const BC_PANEL_PATTERN_WIRE_PREFIX_TO_TYPE: Record<string, string> = {
    W: PRODUCT_MASTER.WIRE_TYPE.WIRED,
    V: PRODUCT_MASTER.WIRE_TYPE.V_SHAPE,
    T: PRODUCT_MASTER.WIRE_TYPE.TWELVE,
    F: PRODUCT_MASTER.WIRE_TYPE.REAR,
}

const BC_ACCESSORY_ITEM_NO_PATTERN = /^2[0-9]{7}$/

function requireAtLeastOneSearchField(dto: BcItemSearchQueryDto) {
    if (
        dto.no ||
        dto.description ||
        dto.thickness !== undefined ||
        dto.hollow !== undefined ||
        dto.diameter !== undefined ||
        dto.width !== undefined ||
        dto.length !== undefined ||
        dto.wiredNonWired
    ) {
        return
    }

    throw badRequest('BcItemSearchRequired')
}

/**
 * Search rows with positive thickness are PANEL candidates. They still need
 * prefix, dimension, and wire-tail validation before becoming importable.
 */
function isPanelSearchRow(row: Pick<BcItemSearchResultRow, 'thickness'>): boolean {
    return row.thickness != null && row.thickness > 0
}

/**
 * Confirmed ACCESSORY scope from BC is local-style item no `2` + 7 digits.
 */
function isAccessorySearchRow(row: Pick<BcItemSearchResultRow, 'no'>): boolean {
    return BC_ACCESSORY_ITEM_NO_PATTERN.test(row.no)
}

/**
 * Keep preview identity strict: PANEL dimensions must be integer millimeters.
 */
function toInteger(value: number | null): number | null {
    if (value == null || !Number.isInteger(value)) return null

    return value
}

/**
 * Resolve local wire identity from BC Item No tail.
 *
 * Unknown tails intentionally return null so preview does not mark an
 * unresolved PANEL as safely imported before PM/BC confirms the mapping.
 */
function resolvePanelWire(itemNo: string): Pick<PanelPreviewIdentity, 'wireType' | 'wiredCode'> | null {
    if (itemNo.endsWith('N0V')) {
        return {
            wireType: PRODUCT_MASTER.WIRE_TYPE.NON_WIRE_V_GROOVE,
            wiredCode: '00',
        }
    }

    if (itemNo.endsWith('N00')) {
        return {
            wireType: PRODUCT_MASTER.WIRE_TYPE.NON_WIRE,
            wiredCode: '00',
        }
    }

    if (itemNo.endsWith('NV')) {
        return {
            wireType: PRODUCT_MASTER.WIRE_TYPE.NON_WIRE_V,
            wiredCode: '00',
        }
    }

    const patternMatch = itemNo.match(/([WVTF])(\d{2})$/)
    if (!patternMatch) return null
    if (!(PANEL_WIRE_THICKNESS_CODES as readonly string[]).includes(patternMatch[2])) return null

    return {
        wireType: BC_PANEL_PATTERN_WIRE_PREFIX_TO_TYPE[patternMatch[1]],
        wiredCode: patternMatch[2],
    }
}

/**
 * Parse the fixed-position dimension segments encoded in BC panel Item No.
 */
function parseBcNoDimensions(itemNo: string) {
    if (itemNo.length < 16) return null

    const dimensions = {
        thicknessMm: Number(itemNo.slice(2, 5)),
        diameterMm: Number(itemNo.slice(5, 7)),
        hollowCount: Number(itemNo.slice(7, 9)),
        widthMm: Number(itemNo.slice(9, 12)),
        lengthMm: Number(itemNo.slice(12, 16)),
    }

    return Object.values(dimensions).every(Number.isFinite) ? dimensions : null
}

/**
 * Build the local Product Master code that worker import will use for PANEL.
 */
function buildPanelProductCode(input: PanelPreviewIdentity): string {
    const panelPrefix = PRODUCT_MASTER.PANEL_PREFIX[input.panelType as keyof typeof PRODUCT_MASTER.PANEL_PREFIX]
    const thickness = String(input.thicknessMm).padStart(3, '0')
    const diameter = String(input.diameterMm).padStart(2, '0')
    const hollow = String(input.hollowCount).padStart(2, '0')
    const width = String(input.widthMm).padStart(3, '0')
    const wireTail = generatePanelWireTail(input.wireType, input.wiredCode)

    return `${panelPrefix}${thickness}${diameter}${hollow}${width}XXXX${wireTail}`
}

/**
 * Build the local Item code that worker import will use for a concrete PANEL length.
 */
function buildPanelItemCode(input: PanelPreviewIdentity): string {
    const prefixConfig = ITEM.PANEL_PREFIX_BY_TYPE[input.panelType as keyof typeof ITEM.PANEL_PREFIX_BY_TYPE]
    const prefix = (ITEM.PX_STANDARD_LENGTHS as readonly number[]).includes(input.lengthMm)
        ? prefixConfig.STANDARD
        : prefixConfig.CUSTOM
    const thickness = String(input.thicknessMm).padStart(3, '0')
    const diameter = String(input.diameterMm).padStart(2, '0')
    const hollow = String(input.hollowCount).padStart(2, '0')
    const width = String(input.widthMm).padStart(3, '0')
    const length = String(input.lengthMm).padStart(4, '0')
    const wireTail = generatePanelWireTail(input.wireType, input.wiredCode)

    return `${prefix}${thickness}${diameter}${hollow}${width}${length}${wireTail}`
}

/**
 * Generate the local PANEL preview identity used by search status lookup.
 * Returns null for ACCESSORY or unresolved PANEL rows.
 */
function buildPanelPreviewIdentity(
    item: Omit<BcItemSearchResultRow, 'localStatus'>
): PanelPreviewIdentity | null {
    // Step 1: accessory code pattern is the most specific confirmed rule, so it
    // wins even if BC accidentally sends positive technical dimensions.
    if (isAccessorySearchRow(item)) return null

    // Step 2: classify only supported PANEL rows; ACCESSORY rows use ProductMaster-only matching.
    if (!isPanelSearchRow(item)) return null

    const panelType = BC_PANEL_PREFIX_TO_TYPE[item.no.slice(0, 2)]
    const wire = resolvePanelWire(item.no)
    const thicknessMm = toInteger(item.thickness)
    const diameterMm = toInteger(item.diameter)
    const hollowCount = toInteger(item.hollow)
    const widthMm = toInteger(item.width)
    const lengthMm = toInteger(item.length)

    if (
        !panelType ||
        !wire ||
        thicknessMm == null ||
        diameterMm == null ||
        hollowCount == null ||
        widthMm == null ||
        lengthMm == null
    ) {
        return null
    }

    // Step 3: use BC dimension fields as source of truth for the generated local identity.
    const identityBase = {
        panelType,
        thicknessMm,
        diameterMm,
        hollowCount,
        widthMm,
        lengthMm,
        wireType: wire.wireType,
        wiredCode: wire.wiredCode,
    }

    // Step 4: keep the BC code parse only as a warning signal for FE/user awareness.
    const parsed = parseBcNoDimensions(item.no)
    const hasDimensionMismatch = Boolean(parsed && (
        parsed.thicknessMm !== thicknessMm ||
        parsed.diameterMm !== diameterMm ||
        parsed.hollowCount !== hollowCount ||
        parsed.widthMm !== widthMm ||
        parsed.lengthMm !== lengthMm
    ))
    const identity = {
        ...identityBase,
        productCode: '',
        itemCode: '',
        hasDimensionMismatch,
    }

    // Step 5: derive local keys used for set-based lookup and preview status.
    identity.productCode = buildPanelProductCode(identity)
    identity.itemCode = buildPanelItemCode(identity)

    return identity
}

/**
 * Normalize the limited BC fields needed for preview/import. Invalid Item No
 * rows are ignored at search time because the worker will validate again
 * before persisting.
 */
function mapBcItemRow(row: RawBcItemSearchRow): Omit<BcItemSearchResultRow, 'localStatus'> | null {
    const no = normalizeBcItemNo(row.no)
    if (!no) return null

    return {
        no,
        description: normalizeNullableString(row.description, 100),
        description2: normalizeNullableString(row.description2, 50),
        baseUOM: normalizeNullableString(row.baseUOM, 10),
        uom2nd: normalizeNullableString(row.uom2nd, 10),
        thickness: normalizeNullableNumber(row.thickness),
        hollow: normalizeNullableNumber(row.hollow),
        diameter: normalizeNullableNumber(row.diameter),
        width: normalizeNullableNumber(row.width),
        length: normalizeNullableNumber(row.length),
        wiredNonWired: normalizeNullableString(row.wiredNonWired, 20),
        kgPerM2: normalizeNullableNumber(row.kgPerM2),
        panel: normalizeNullableString(row.panel, 20),
        remarks: normalizeNullableString(row.remarks, 50),
        normalizedProductCode: null,
        normalizedItemCode: null,
        hasDimensionMismatch: false,
    }
}

/**
 * Build an in-memory lookup map after a bounded set-based DB query.
 */
function mapBy<T>(rows: T[], getKey: (row: T) => string | null): Map<string, T> {
    const map = new Map<string, T>()
    rows.forEach(row => {
        const key = getKey(row)
        if (key) map.set(key, row)
    })
    return map
}

/**
 * Dedupe IN-query values so duplicate/collapsed BC rows do not inflate predicates.
 */
function uniqueStrings(values: string[]): string[] {
    return [...new Set(values)]
}

/**
 * Resolve the local preview status without mutating data.
 *
 * PANEL rows are matched by generated local identity, not only the raw BC Item
 * No. This keeps preview status aligned with worker import when BC Item No
 * fixed-position dimensions differ from BC dimension fields.
 *
 * ACCESSORY rows are matched by Product Master external key/code because they
 * do not create `tb_item`. Unsupported rows are marked SKIPPED so FE cannot
 * enqueue an import that the worker will skip.
 */
function resolveLocalStatus(input: {
    item: Omit<BcItemSearchResultRow, 'localStatus'>
    panelPreviewIdentity: PanelPreviewIdentity | null
    productsByExternalKey: Map<string, ProductLookupRow>
    productsByCode: Map<string, ProductLookupRow>
    itemsByExternalKey: Map<string, ItemLookupRow>
    itemsByItemCode: Map<string, ItemLookupRow>
}): BcItemSearchResultRow['localStatus'] {
    const itemExternalKey = buildBcItemExternalKey(input.item.no)
    const productCode = input.panelPreviewIdentity?.productCode ?? input.item.no
    const productExternalKey = buildBcProductExternalKey(productCode)
    const productByExternalKey = input.productsByExternalKey.get(productExternalKey)
    const productByCode = input.productsByCode.get(productCode)
    const itemByExternalKey = input.itemsByExternalKey.get(itemExternalKey)
    const itemByItemCode = input.panelPreviewIdentity
        ? input.itemsByItemCode.get(input.panelPreviewIdentity.itemCode)
        : undefined

    if (input.panelPreviewIdentity) {
        // Step 1: prefer exact BC external key, but fall back to normalized local codes.
        const product = productByExternalKey || productByCode
        const item = itemByExternalKey || itemByItemCode

        // Step 2: preserve older preview behavior for already-linked Items without a loaded product.
        if (itemByExternalKey && !product) {
            return {
                status: BC_ITEM_SEARCH_LOCAL_STATUS.IMPORTED,
                productMasterId: null,
                itemId: itemByExternalKey.id,
                deletedAt: null,
            }
        }

        // Step 3: surface soft-deleted Product Masters as SKIPPED so FE cannot re-import them.
        if (product?.deletedAt) {
            return {
                status: BC_ITEM_SEARCH_LOCAL_STATUS.SKIPPED,
                productMasterId: product.id,
                itemId: item?.id ?? null,
                deletedAt: product.deletedAt,
            }
        }

        // Step 4: protect users from silently adopting a local ProductMaster with different identity.
        if (product && (
            product.category !== PRODUCT_MASTER.CATEGORY.PANEL ||
            product.panelType !== input.panelPreviewIdentity.panelType ||
            product.thicknessMm !== input.panelPreviewIdentity.thicknessMm ||
            product.diameterMm !== input.panelPreviewIdentity.diameterMm ||
            product.hollowCount !== input.panelPreviewIdentity.hollowCount ||
            product.widthMm !== input.panelPreviewIdentity.widthMm ||
            product.wireType !== input.panelPreviewIdentity.wireType ||
            product.wiredCode !== input.panelPreviewIdentity.wiredCode
        )) {
            return {
                status: BC_ITEM_SEARCH_LOCAL_STATUS.CONFLICT,
                productMasterId: product.id,
                itemId: item?.id ?? null,
                deletedAt: product.deletedAt,
            }
        }

        // Step 5: Item is imported only when it belongs to the same ProductMaster and length.
        if (item) {
            const itemMatches = product
                ? item.ProductMasterId === product.id && item.lengthMm === input.panelPreviewIdentity.lengthMm
                : false

            return {
                status: itemMatches
                    ? BC_ITEM_SEARCH_LOCAL_STATUS.IMPORTED
                    : BC_ITEM_SEARCH_LOCAL_STATUS.CONFLICT,
                productMasterId: product?.id ?? null,
                itemId: item.id,
                deletedAt: product?.deletedAt ?? null,
            }
        }

        // Step 6: Product may already exist while this concrete Item length is still new.
        return {
            status: BC_ITEM_SEARCH_LOCAL_STATUS.NEW,
            productMasterId: product?.id ?? null,
            itemId: null,
            deletedAt: null,
        }
    }

    if (!isAccessorySearchRow(input.item)) {
        return {
            status: BC_ITEM_SEARCH_LOCAL_STATUS.SKIPPED,
            productMasterId: null,
            itemId: null,
            deletedAt: null,
        }
    }

    if (productByExternalKey) {
        return {
            status: productByExternalKey.deletedAt
                ? BC_ITEM_SEARCH_LOCAL_STATUS.SKIPPED
                : BC_ITEM_SEARCH_LOCAL_STATUS.IMPORTED,
            productMasterId: productByExternalKey.id,
            itemId: null,
            deletedAt: productByExternalKey.deletedAt,
        }
    }

    if (productByCode) {
        if (productByCode.deletedAt) {
            return {
                status: BC_ITEM_SEARCH_LOCAL_STATUS.SKIPPED,
                productMasterId: productByCode.id,
                itemId: null,
                deletedAt: productByCode.deletedAt,
            }
        }

        if (
            productByCode.category !== PRODUCT_MASTER.CATEGORY.ACCESSORY ||
            productByCode.code !== input.item.no
        ) {
            return {
                status: BC_ITEM_SEARCH_LOCAL_STATUS.CONFLICT,
                productMasterId: productByCode.id,
                itemId: null,
                deletedAt: productByCode.deletedAt,
            }
        }

        if (productByCode.externalKey && productByCode.externalKey !== productExternalKey) {
            return {
                status: BC_ITEM_SEARCH_LOCAL_STATUS.CONFLICT,
                productMasterId: productByCode.id,
                itemId: null,
                deletedAt: productByCode.deletedAt,
            }
        }

        return {
            status: BC_ITEM_SEARCH_LOCAL_STATUS.NEW,
            productMasterId: productByCode.id,
            itemId: null,
            deletedAt: null,
        }
    }

    return {
        status: BC_ITEM_SEARCH_LOCAL_STATUS.NEW,
        productMasterId: null,
        itemId: null,
        deletedAt: null,
    }
}

export class SearchBcItemsUseCase {
    constructor(private readonly bcApiClient?: BcApiClient) { }

    /**
     * Search BC Items for manual Product Master import.
     *
     * Step 1: validate and build the BC filter.
     * Step 2: fetch at most limit+1 rows so hasMore is cheap.
     * Step 3: bulk-load local Product/Item rows by external keys/codes.
     * Step 4: attach localStatus in memory to avoid N+1 DB queries.
     */
    async execute(query: unknown): Promise<SearchBcItemsResult> {
        // Step 1: validate the query and translate it into BC OData syntax.
        const dto = validate(BcItemSearchQuerySchema, query) as BcItemSearchQueryDto
        requireAtLeastOneSearchField(dto)

        const filter = buildBcItemSearchFilter(dto)
        const bcApiClient = this.bcApiClient || createBcSalesApiClient()

        // Step 2: request one extra row so FE can show "has more" without a count query.
        const response = await bcApiClient.get<BcODataListResponse<RawBcItemSearchRow>>(
            BC_ITEM_ENDPOINT,
            {
                params: {
                    $top: dto.limit + 1,
                    $select: [
                        'no',
                        'description',
                        'description2',
                        'baseUOM',
                        'uom2nd',
                        'thickness',
                        'hollow',
                        'diameter',
                        'width',
                        'length',
                        'wiredNonWired',
                        'kgPerM2',
                        'panel',
                        'remarks',
                    ].join(','),
                    ...(filter ? { $filter: filter } : {}),
                },
            }
        )

        const rawRows = response.value || []
        const hasMore = rawRows.length > dto.limit || Boolean(response['@odata.nextLink'])

        // Step 3: normalize only the preview fields needed by FE/import.
        const normalizedItems = rawRows
            .slice(0, dto.limit)
            .map(mapBcItemRow)
            .filter((row): row is Omit<BcItemSearchResultRow, 'localStatus'> => Boolean(row))

        const itemNos = uniqueStrings(normalizedItems.map(item => item.no))
        const itemExternalKeys = itemNos.map(buildBcItemExternalKey)
        const panelPreviewIdentities = normalizedItems.map(buildPanelPreviewIdentity)
        const normalizedProductCodes = uniqueStrings(
            panelPreviewIdentities
                .map(identity => identity?.productCode)
                .filter((code): code is string => Boolean(code))
        )
        const normalizedItemCodes = uniqueStrings(
            panelPreviewIdentities
                .map(identity => identity?.itemCode)
                .filter((code): code is string => Boolean(code))
        )
        const productCodes = uniqueStrings([
            ...itemNos,
            ...normalizedProductCodes,
        ])
        const productExternalKeys = productCodes.map(buildBcProductExternalKey)
        const itemWhereConditions = [
            { externalKey: { [Op.in]: itemExternalKeys } },
            ...(normalizedItemCodes.length ? [{ itemCode: { [Op.in]: normalizedItemCodes } }] : []),
        ]

        // Step 4: load local ProductMaster/Item candidates in two set-based queries.
        const [productRowsResult, itemRowsResult] = itemNos.length
            ? await Promise.all([
                ProductMasterModel.findAll({
                    attributes: [
                        'id',
                        'category',
                        'code',
                        'externalKey',
                        'panelType',
                        'thicknessMm',
                        'diameterMm',
                        'hollowCount',
                        'widthMm',
                        'wireType',
                        'wiredCode',
                        'deletedAt',
                    ],
                    where: {
                        [Op.or]: [
                            { code: { [Op.in]: productCodes } },
                            { externalKey: { [Op.in]: productExternalKeys } },
                        ],
                    },
                    paranoid: false,
                    raw: true,
                }),
                ItemModel.findAll({
                    attributes: ['id', 'ProductMasterId', 'itemCode', 'externalKey', 'lengthMm'],
                    where: {
                        [Op.or]: itemWhereConditions,
                    },
                    raw: true,
                }),
            ])
            : [[], []]
        const productRows = productRowsResult as unknown as ProductLookupRow[]
        const itemRows = itemRowsResult as unknown as ItemLookupRow[]

        const productsByExternalKey = mapBy(productRows, row => row.externalKey)
        const productsByCode = mapBy(productRows, row => row.code)
        const itemsByExternalKey = mapBy(itemRows, row => row.externalKey)
        const itemsByItemCode = mapBy(itemRows, row => row.itemCode)

        // Step 5: resolve local preview status in memory; no DB writes happen here.
        const items = normalizedItems.map((item, index) => {
            const panelPreviewIdentity = panelPreviewIdentities[index]

            return {
                ...item,
                normalizedProductCode: panelPreviewIdentity?.productCode ?? null,
                normalizedItemCode: panelPreviewIdentity?.itemCode ?? null,
                hasDimensionMismatch: panelPreviewIdentity?.hasDimensionMismatch ?? false,
                localStatus: resolveLocalStatus({
                    item,
                    panelPreviewIdentity,
                    productsByExternalKey,
                    productsByCode,
                    itemsByExternalKey,
                    itemsByItemCode,
                }),
            }
        })

        return {
            items,
            count: items.length,
            hasMore,
            limit: dto.limit,
        }
    }
}

export const searchBcItemsUseCase = new SearchBcItemsUseCase()
