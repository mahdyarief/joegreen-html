/**
 * Upload Context Config - Order related uploads
 */
export const ORDER_CONTEXTS = {
    'order:delivery-order': {
        allowedTypes: ['application/pdf'],
        maxSizeBytes: 10 * 1024 * 1024, // 10MB
        isPublic: false,
        pathPattern: 'orders/{entityId}/do',
    },
    'order:proof-of-delivery': {
        allowedTypes: ['application/pdf', 'image/jpeg', 'image/png'],
        maxSizeBytes: 10 * 1024 * 1024, // 10MB
        isPublic: false,
        pathPattern: 'orders/{entityId}/proof-of-delivery',
    },
    'order:replacement-claim-photo': {
        allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
        maxSizeBytes: 2 * 1024 * 1024, // 2MB
        isPublic: true,
        pathPattern: 'orders/{entityId}/replacement-claims/photos',
    },
} as const
