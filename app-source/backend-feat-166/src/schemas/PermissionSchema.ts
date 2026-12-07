import { z } from '../helpers/ZodHelper'
import { ACCOUNT, PERMISSION } from '../constants/AppConstants'

// List Permissions Query
export const ListPermissionsQuerySchema = z.object({
    // Allowed values: INTERNAL | EXTERNAL
    roleType: z.enum([ACCOUNT.TYPE.INTERNAL, ACCOUNT.TYPE.EXTERNAL]),
    // Allowed values: flat | tree | both
    view: z.enum([
        PERMISSION.ME_VIEW.FLAT,
        PERMISSION.ME_VIEW.TREE,
        PERMISSION.ME_VIEW.BOTH,
    ]).default(PERMISSION.ME_VIEW.BOTH),
})

export type ListPermissionsQueryDto = z.infer<typeof ListPermissionsQuerySchema>

// Get My Permissions Query
export const GetMyPermissionsQuerySchema = z.object({
    view: z.enum([
        PERMISSION.ME_VIEW.FLAT,
        PERMISSION.ME_VIEW.TREE,
        PERMISSION.ME_VIEW.BOTH,
    ]).default(PERMISSION.ME_VIEW.FLAT),
})

export type GetMyPermissionsQueryDto = z.infer<typeof GetMyPermissionsQuerySchema>

// Sync Permissions Body
export const SyncPermissionsBodySchema = z.object({
    removeInUse: z.coerce.boolean().default(false),
})

export type SyncPermissionsBodyDto = z.infer<typeof SyncPermissionsBodySchema>
