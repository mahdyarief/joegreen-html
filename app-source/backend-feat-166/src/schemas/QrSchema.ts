/**
 * QR Schemas - Validation for QR scan endpoints
 */
import { z } from '../helpers/ZodHelper'

/**
 * Scan QR Bundle param - requires bundleCode
 */
export const ScanQrBundleParamSchema = z.object({
    code: z.string().min(1),
})

/**
 * Scan Order param - requires orderCode
 */
export const ScanQrOrderParamSchema = z.object({
    code: z.string().min(1),
})

/**
 * Scan Order query - preferred for orderCode values containing slash.
 */
export const ScanQrOrderQuerySchema = z.object({
    code: z.string().min(1),
})

/**
 * Generate QR SVG path params - requires QR type and code.
 */
export const GenerateQrParamSchema = z.object({
    type: z.enum(['bundle', 'order']),
    code: z.string().min(1),
})

/**
 * Generate QR SVG query - preferred for code values containing slash.
 */
export const GenerateQrQuerySchema = z.object({
    code: z.string().min(1),
})

// Types
export type ScanQrBundleParamDto = z.infer<typeof ScanQrBundleParamSchema>
export type ScanQrOrderParamDto = z.infer<typeof ScanQrOrderParamSchema>
export type ScanQrOrderQueryDto = z.infer<typeof ScanQrOrderQuerySchema>
export type GenerateQrParamDto = z.infer<typeof GenerateQrParamSchema>
export type GenerateQrQueryDto = z.infer<typeof GenerateQrQuerySchema>
