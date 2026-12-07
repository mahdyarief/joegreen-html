# File Upload Flow

## Overview
Upload menggunakan **Presigned URL pattern** - FE upload langsung ke object storage (GCS/S3).

## Status Lifecycle
```
PENDING → CONFIRMED → DELETED
```

## Create Flow
1. FE → `POST /uploads/presigned-url` (context, contentType, originalName)
2. BE → Create record `PENDING`, return `{ id, presignedUrl }`
3. FE → Upload file ke `presignedUrl`
4. FE → Submit form dengan `imageId: "upload-uuid"`
5. BE → Confirm: `PENDING` → `CONFIRMED`, move temp → permanent

## Update Flow

| FE Payload | BE Action |
|------------|-----------|
| `imageId: "same-id"` | Skip |
| field tidak dikirim | Skip |
| `imageId: null` | Old → `DELETED` |
| `imageId: "new-id"` | Old → `DELETED`, New → `CONFIRMED` |

## Read Flow
- **Public file**: Langsung akses via `GCS_PUBLIC_URL/{objectKey}`
- **Private file**: Request signed URL via `GET /uploads/:id/signed-url`
