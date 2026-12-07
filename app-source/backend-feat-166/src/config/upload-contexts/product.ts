/**
 * Upload Context Config - Product related uploads
 */
export const PRODUCT_CONTEXTS = {
    'product-master:image': {
        allowedTypes: ['image/jpeg', 'image/png'],
        maxSizeBytes: 1 * 1024 * 1024, // 1MB
        isPublic: true,
        pathPattern: 'products/image',
    },
} as const
