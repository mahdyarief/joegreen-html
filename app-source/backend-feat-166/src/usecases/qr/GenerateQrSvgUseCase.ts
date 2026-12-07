/**
 * GenerateQrSvgUseCase - Generate QR SVG for a type + code (on-the-fly)
 */
import QRCode from 'qrcode'
import { validate } from '../../helpers/ZodHelper'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { GenerateQrParamSchema } from '../../schemas/QrSchema'
import config from '../../config/AllConfig'

const buildQrPayload = async (type: string, code: string): Promise<string> => {
    if (type === 'order') {
        const baseUrl = config.env.QR_ORDER_WEB_BASE_URL?.replace(/\/$/, '')
        if (baseUrl) {
            const { Order } = DB_PRIMARY
            const order = await Order.findOne({
                where: { orderCode: code },
                attributes: ['id'],
            })
            if (!order) {
                throw entityNotFound('Order')
            }
            const orderId = order.id
            const encodedType = encodeURIComponent(type)
            const encodedCode = encodeURIComponent(code)
            const encodedOrderId = encodeURIComponent(String(orderId))
            return `${baseUrl}/orders/order-list-and-tracking/${encodedOrderId}?type=${encodedType}&code=${encodedCode}`
        }
    }
    return `JG-QR:v1?type=${type}&code=${code}`
}

export class GenerateQrSvgUseCase {
    async execute(params: unknown): Promise<string> {
        const { type, code } = validate(GenerateQrParamSchema, params)
        const payload = await buildQrPayload(type, code)

        const svg = await QRCode.toString(payload, {
            type: 'svg',
            errorCorrectionLevel: 'M',
            margin: 1,
            width: 256,
        })

        return svg
    }
}

export const generateQrSvgUseCase = new GenerateQrSvgUseCase()
