import { validate } from '../../helpers/ZodHelper'
import { accessDenied, entityNotFound } from '../../helpers/ErrorHelper'
import { ReplacementClaimIdSchema } from '../../schemas/OrderReplacementClaimSchema'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { buildUploadUrl } from '../../helpers/UploadHelper'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { getOrderReplacementClaimPermissions } from './helpers/OrderReplacementClaimPermissionHelper'

interface GetOrderReplacementClaimParams {
    replacementClaimId: unknown
    roleId?: string
    customerId?: string | null
    activeProjectId?: string
}

/**
 * GetOrderReplacementClaimUseCase
 *
 * Return a single replacement claim detail with:
 * - claim header
 * - claim items
 * - order-item snapshot
 * - flattened photos (upload projection)
 * - review permissions for current user
 */
export class GetOrderReplacementClaimUseCase {
    async execute(params: GetOrderReplacementClaimParams) {
        const { replacementClaimId, roleId, customerId, activeProjectId } = params
        const { replacementClaimId: id } = validate(ReplacementClaimIdSchema, { replacementClaimId })

        const {
            OrderReplacementClaim,
            OrderReplacementClaimItem,
            OrderReplacementClaimItemPhoto,
            OrderItem,
            Upload,
            Order,
        } = DB_PRIMARY

        const claim = await OrderReplacementClaim.findByPk(id, {
            include: [
                {
                    model: Order,
                    as: 'Order',
                    attributes: ['id', 'orderCode', 'ProjectId'],
                },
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
        })

        if (!claim) {
            throw entityNotFound('OrderReplacementClaim')
        }

        const order = claim.Order
        if (
            isExternalAccount({ CustomerId: customerId }) &&
            activeProjectId &&
            order?.ProjectId !== activeProjectId
        ) {
            throw accessDenied('AccessDenied')
        }

        const json = claim.toJSON()
        const items = (json.Items || []).map((item: any) => {
            const photos = (item.Photos || [])
                .map((photo: any) => {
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
                })
                .filter(Boolean)

            return {
                ...item,
                Photos: photos,
            }
        })

        const { Items, ...rest } = json
        const permissionCodes = roleId
            ? await permissionCheckHelper.getRolePermissionCodes(roleId)
            : []

        return {
            ...rest,
            items,
            permissions: getOrderReplacementClaimPermissions(rest, { permissionCodes }),
        }
    }
}

export const getOrderReplacementClaimUseCase = new GetOrderReplacementClaimUseCase()
