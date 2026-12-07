/**
 * Upload Context Config - User Guide related uploads
 */
import { USER_GUIDE } from '../../constants/AppConstants'

export const USER_GUIDE_CONTEXTS = {
    [USER_GUIDE.UPLOAD_CONTEXT.PDF]: {
        allowedTypes: ['application/pdf'],
        maxSizeBytes: 20 * 1024 * 1024, // 20MB
        isPublic: true,
        pathPattern: 'user-guides/pdf',
    },
    [USER_GUIDE.UPLOAD_CONTEXT.VIDEO]: {
        allowedTypes: ['video/mp4'],
        maxSizeBytes: 200 * 1024 * 1024, // 200MB
        isPublic: true,
        pathPattern: 'user-guides/video',
    },
} as const
