/**
 * Upload Context Config
 * Merged from entity-specific context files
 */
import { ORDER_CONTEXTS } from './order'
import { USER_CONTEXTS } from './user'
import { PRODUCT_CONTEXTS } from './product'
import { TRUCK_CONTEXTS } from './truck'
import { USER_GUIDE_CONTEXTS } from './user-guide'

export const UPLOAD_CONTEXTS = {
    ...ORDER_CONTEXTS,
    ...USER_CONTEXTS,
    ...PRODUCT_CONTEXTS,
    ...TRUCK_CONTEXTS,
    ...USER_GUIDE_CONTEXTS,
} as const

export type UploadContextType = keyof typeof UPLOAD_CONTEXTS

export { ORDER_CONTEXTS, USER_CONTEXTS, PRODUCT_CONTEXTS, TRUCK_CONTEXTS, USER_GUIDE_CONTEXTS }
