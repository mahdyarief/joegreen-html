import { Op } from 'sequelize'

import { CUSTOMER } from '../../../constants/AppConstants'
import { createBcSalesApiClient, BcApiClient } from '../../../helpers/bc/BcApiClient'
import { badRequest } from '../../../helpers/ErrorHelper'
import { validate } from '../../../helpers/ZodHelper'
import { CustomerModel } from '../../../models/CustomerModel'
import {
    BcCustomerSearchQueryDto,
    BcCustomerSearchQuerySchema,
} from '../../../schemas/BcIntegrationSchema'
import {
    BC_CUSTOMER_ENDPOINT,
    BcODataListResponse,
    buildBcCustomerExternalKey,
    buildBcCustomerSearchFilter,
    normalizeBcCustomerNo,
    normalizeNullableString,
    RawBcCustomerSearchRow,
} from './helpers'

export type BcCustomerSearchResultRow = {
    no: string
    name: string | null
    businessRegistrationNumber: string | null
    address: string | null
    address2: string | null
    postCode: string | null
    phoneNo: string | null
    email: string | null
    localStatus: {
        isImported: boolean
        customerId: string | null
        externalKey: string | null
        deletedAt: Date | null
    }
}

export type SearchBcCustomersResult = {
    items: BcCustomerSearchResultRow[]
    count: number
    hasMore: boolean
    limit: number
}

type CustomerLookupRow = {
    id: string
    registrationNumber: string
    externalKey: string | null
    deletedAt: Date | null
}

/**
 * Prevent accidental broad BC reads. Manual import search must be explicit so
 * BC and local DB work stay bounded.
 */
function requireAtLeastOneSearchField(dto: BcCustomerSearchQueryDto) {
    if (dto.customerNo || dto.customerName || dto.businessRegistrationNumber) return

    throw badRequest('BcCustomerSearchRequired')
}

/**
 * Convert one loose BC row into the compact response shape used by the import
 * modal. Rows without a valid Customer No. are ignored because they cannot be
 * imported idempotently.
 */
function mapBcCustomerRow(row: RawBcCustomerSearchRow): Omit<BcCustomerSearchResultRow, 'localStatus'> | null {
    const no = normalizeBcCustomerNo(row.no)
    if (!no) return null

    return {
        no,
        name: normalizeNullableString(row.name, CUSTOMER.FIELD_MAX_LENGTH.NAME),
        // Local Business Registration No. now comes from BC gstUEN; the old
        // BC businessRegistrationNumber field remains raw/audit-only.
        businessRegistrationNumber: normalizeNullableString(
            row.gstUEN,
            CUSTOMER.FIELD_MAX_LENGTH.BUSINESS_REGISTRATION_NUMBER
        ),
        address: normalizeNullableString(row.address, 100),
        address2: normalizeNullableString(row.address2, 50),
        postCode: normalizeNullableString(row.postCode, CUSTOMER.FIELD_MAX_LENGTH.POSTAL_CODE),
        phoneNo: normalizeNullableString(row.phoneNo, CUSTOMER.FIELD_MAX_LENGTH.PHONE),
        email: normalizeNullableString(row.email, CUSTOMER.FIELD_MAX_LENGTH.EMAIL),
    }
}

/**
 * Index the local lookup result once so every BC row can be annotated without
 * issuing per-row queries.
 */
function indexLocalCustomers(rows: CustomerLookupRow[]) {
    const byRegistrationNumber = new Map<string, CustomerLookupRow>()
    const byExternalKey = new Map<string, CustomerLookupRow>()

    rows.forEach(row => {
        byRegistrationNumber.set(row.registrationNumber, row)
        if (row.externalKey) byExternalKey.set(row.externalKey, row)
    })

    return { byRegistrationNumber, byExternalKey }
}

export class SearchBcCustomersUseCase {
    constructor(private readonly bcApiClient?: BcApiClient) { }

    async execute(query: unknown): Promise<SearchBcCustomersResult> {
        // Step 1: validate and build a bounded BC OData search.
        const dto = validate(BcCustomerSearchQuerySchema, query) as BcCustomerSearchQueryDto
        requireAtLeastOneSearchField(dto)

        const filter = buildBcCustomerSearchFilter(dto)
        const bcApiClient = this.bcApiClient || createBcSalesApiClient()
        const response = await bcApiClient.get<BcODataListResponse<RawBcCustomerSearchRow>>(
            BC_CUSTOMER_ENDPOINT,
            {
                params: {
                    $top: dto.limit + 1,
                    ...(filter ? { $filter: filter } : {}),
                },
            }
        )

        // Step 2: normalize only the displayed page. The extra fetched row is
        // used only to determine whether BC has more data.
        const rawRows = response.value || []
        const hasMore = rawRows.length > dto.limit || Boolean(response['@odata.nextLink'])
        const normalizedItems = rawRows
            .slice(0, dto.limit)
            .map(mapBcCustomerRow)
            .filter((row): row is Omit<BcCustomerSearchResultRow, 'localStatus'> => Boolean(row))

        const customerNos = normalizedItems.map(item => item.no)
        const externalKeys = customerNos.map(buildBcCustomerExternalKey)

        // Step 3: annotate imported/new status with one local DB query.
        const localRows = customerNos.length
            ? (await CustomerModel.findAll({
                attributes: ['id', 'registrationNumber', 'externalKey', 'deletedAt'],
                where: {
                    [Op.or]: [
                        { registrationNumber: { [Op.in]: customerNos } },
                        { externalKey: { [Op.in]: externalKeys } },
                    ],
                },
                paranoid: false,
                raw: true,
            })) as CustomerLookupRow[]
            : []

        // Step 4: merge BC display rows with local import status for the modal.
        const localIndex = indexLocalCustomers(localRows)
        const items = normalizedItems.map(item => {
            const externalKey = buildBcCustomerExternalKey(item.no)
            const localCustomer =
                localIndex.byExternalKey.get(externalKey) ||
                localIndex.byRegistrationNumber.get(item.no) ||
                null

            return {
                ...item,
                localStatus: {
                    isImported: Boolean(localCustomer),
                    customerId: localCustomer?.id || null,
                    externalKey: localCustomer?.externalKey || null,
                    deletedAt: localCustomer?.deletedAt || null,
                },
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

export const searchBcCustomersUseCase = new SearchBcCustomersUseCase()
