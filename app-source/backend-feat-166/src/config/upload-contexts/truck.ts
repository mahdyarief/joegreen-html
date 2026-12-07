/**
 * Upload Context Config - Truck related uploads
 */
export const TRUCK_CONTEXTS = {
    'truck:image': {
        allowedTypes: ['image/jpeg', 'image/png'],
        maxSizeBytes: 1 * 1024 * 1024, // 1MB
        isPublic: true,
        pathPattern: 'trucks/image',
    },
} as const
