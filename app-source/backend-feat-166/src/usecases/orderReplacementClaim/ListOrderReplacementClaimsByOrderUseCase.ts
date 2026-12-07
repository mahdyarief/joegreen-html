import { validate } from '../../helpers/ZodHelper'
import { accessDenied } from '../../helpers/ErrorHelper'
import {
    OrderIdParamSchema,
    ListOrderReplacementClaimsByOrderQuerySchema,
    ListOrderReplacementClaimsByOrderQueryDto,
} from '../../schemas/OrderReplacementClaimSchema'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { buildUploadUrl } from '../../helpers/UploadHelper'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { getOrderReplacementClaimPermissions } from './helpers/OrderReplacementClaimPermissionHelper'

/**
 * ListOrderReplacementClaimsByOrderUseCase
 *
 * Returns replacement-claim history for a specific order, including claim
 * headers, claim items with order-item snapshot fields, and per-record
 * review permissions for current user action buttons.
 */
interface ListOrderReplacementClaimsByOrderParams {
    orderId: unknown
    query: unknown
    roleId?: string
    customerId?: string | null
    activeProjectId?: string
}

export class ListOrderReplacementClaimsByOrderUseCase {
    async execute(params: ListOrderReplacementClaimsByOrderParams) {
        const { orderId, query, roleId, customerId, activeProjectId } = params
        // 1. Validate params/query
        const { orderId: id } = validate(OrderIdParamSchema, { orderId })
        const dto = validate<ListOrderReplacementClaimsByOrderQueryDto>(
            ListOrderReplacementClaimsByOrderQuerySchema,
            query
        )

        const {
            Order,
            OrderReplacementClaim,
            OrderReplacementClaimItem,
            OrderItem,
            OrderReplacementClaimItemPhoto,
            Upload,
        } = DB_PRIMARY

        // 2. External account scope check
        if (isExternalAccount({ CustomerId: customerId }) && activeProjectId) {
            const allowedOrder = await Order.findOne({
                where: { id, ProjectId: activeProjectId },
                attributes: ['id'],
            })
            if (!allowedOrder) {
                throw accessDenied('AccessDenied')
            }
        }

        const claimWhere: any = { OrderId: id }
        if (dto.type) {
            claimWhere.type = dto.type
        }
        if (dto.status) {
            claimWhere.status = dto.status
        }

        // 3. Query paginated claims with separate item loading
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize
        const [rows, count] = await Promise.all([
            OrderReplacementClaim.findAll({
                where: claimWhere,
                include: [
                    {
                        model: OrderReplacementClaimItem,
                        as: 'Items',
                        separate: true,
                        attributes: [
                            'id',
                            'OrderReplacementClaimId',
                            'OrderItemId',
                            'claimQty',
                            'approvedQty',
                            'displayOrder',
                            'reasonCode',
                            'createdAt',
                        ],
                        include: [
                            {
                                model: OrderItem,
                                as: 'OrderItem',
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
                            },
                            {
                                model: OrderReplacementClaimItemPhoto,
                                as: 'Photos',
                                required: false,
                                attributes: ['id', 'OrderReplacementClaimItemId', 'UploadId', 'createdAt'],
                                include: [
                                    {
                                        model: Upload,
                                        as: 'Upload',
                                        required: false,
                                        attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                                    },
                                ],
                            },
                        ],
                        order: [['displayOrder', 'ASC']],
                    },
                ],
                order: [[dto.sortBy, dto.sortOrder]],
                limit: pageSize,
                offset,
            }),
            OrderReplacementClaim.count({ where: claimWhere }),
        ])

        const permissionCodes = roleId
            ? await permissionCheckHelper.getRolePermissionCodes(roleId)
            : []

        // 4. Return normalized plain objects (items lower-case + photo upload projection)
        const records = rows.map((row: any) => {
            const json = row.toJSON()
            const items = (json.Items || []).map((item: any) => {
                const photos = (item.Photos || []).map((photo: any) => {
                    const upload = photo.Upload
                    if (!upload) return null

                    return {
                        id: upload.id,
                        objectKey: upload.objectKey,
                        isPublic: upload.isPublic,
                        originalName: upload.originalName,
                        url: buildUploadUrl({
                            id: upload.id,
                            objectKey: upload.objectKey,
                            isPublic: upload.isPublic,
                        }),
                    }
                }).filter(Boolean)
                return {
                    ...item,
                    Photos: photos,
                }
            })

            const { Items, ...rest } = json
            return {
                ...rest,
                permissions: getOrderReplacementClaimPermissions(rest, { permissionCodes }),
                items,
            }
        })
        const pageNum = Math.ceil(count / pageSize)
        return {
            count,
            records,
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

export const listOrderReplacementClaimsByOrderUseCase =
    new ListOrderReplacementClaimsByOrderUseCase()
