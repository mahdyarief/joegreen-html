# PL-171 — FE Integration Guide: Email Deep Link + Project Switch

## Ringkasan

Email CTA link akan ditambahkan query param `?pid={projectId}`. FE perlu handle auto-switch project jika `pid` berbeda dari `activeProjectId`.

## Akun Test

| Role | Email | Password |
|------|-------|----------|
| External (multi-project) | zero.one1344@gmail.com | Password1! |

Akun ini memiliki 2 project:

| Project Name | Project Code | Project ID |
|-------------|-------------|------------|
| Project Wolverine | PC-2026-0001 | `019d6cd2-cd34-7109-a51b-4e5089f2fe45` |
| Tes A | CODE-ZERO | `019e6278-aa72-7239-8860-28c8d422656e` |

## Sample Link

```
# Format
https://joe-green-dev.ujiaplikasi.com/projects/order-history/{orderId}?pid={projectId}

# Contoh: order 9 milik Project Wolverine
https://joe-green-dev.ujiaplikasi.com/projects/order-history/9?pid=019d6cd2-cd34-7109-a51b-4e5089f2fe45
```

### Skenario Test

| # | Skenario | Langkah | Link |
|---|----------|---------|------|
| 1 | Normal (project sudah aktif) | Login → pilih Project Wolverine → klik link | `https://joe-green-dev.ujiaplikasi.com/projects/order-history/9?pid=019d6cd2-cd34-7109-a51b-4e5089f2fe45` |
| 2 | **PL-171** (project beda) | Login → pilih Tes A → klik link order Project Wolverine | `https://joe-green-dev.ujiaplikasi.com/projects/order-history/9?pid=019d6cd2-cd34-7109-a51b-4e5089f2fe45` |
| 3 | Email lama (tanpa pid) | Login → pilih Tes A → klik link tanpa pid | `https://joe-green-dev.ujiaplikasi.com/projects/order-history/9` |

> `pid` = ProjectId (UUID) dari project tempat order berada. Ditambahkan otomatis oleh BE di semua email CTA customer-facing.

## Endpoint: `POST /v1/auth/set-context`

### Request

```json
POST /v1/auth/set-context
Content-Type: application/json

{
  "ProjectId": "019d6cd2-cd34-7109-a51b-4e5089f2fe45"
}
```

### Response Sukses — 200

```json
{
  "status": "success",
  "data": {
    "activeProject": {
      "id": "019d6cd2-cd34-7109-a51b-4e5089f2fe45",
      "code": "PC-2026-0001",
      "name": "Project Wolverine"
    }
  }
}
```

### Error Responses

> **Catatan i18n**: BE menggunakan sistem translation (`LangHelper`). Error message otomatis di-translate berdasarkan `LANG_ACTIVE` di server config. FE **tidak perlu hardcode teks error** — cukup handle by HTTP status code dan tampilkan `response.message` apa adanya dari BE.

#### 400 — Bad Request

Terjadi ketika:
- User **tidak terdaftar** di project tersebut (sudah di-unassign)
- Project sudah **INACTIVE**
- User adalah **internal** (internal tidak boleh set project context)

```json
// LANG_ACTIVE=en
{
  "status": "error",
  "message": "You are not assigned to this project"
}

// LANG_ACTIVE=id
{
  "status": "error",
  "message": "Anda tidak ditugaskan ke project ini"
}
```

#### 401 — Unauthorized

Terjadi ketika:
- User **belum login** atau token expired

```json
{
  "status": "error",
  "message": "Unauthorized"
}
```

#### 422 — Validation Error

Terjadi ketika:
- `ProjectId` bukan format UUID yang valid (e.g. URL corrupt)

```json
{
  "status": "error",
  "message": "Validation failed",
  "errors": [
    {
      "path": "ProjectId",
      "message": "Invalid uuid"
    }
  ]
}
```

## Rekomendasi FE Flow

**Handle by HTTP status code, bukan by message string** — karena message bisa berubah teks dan bahasanya tergantung config server.

```
On page mount (order detail page):
1. Baca `pid` dari URL query param
2. Jika `pid` tidak ada → load order detail langsung (flow existing)
3. Jika `pid` ada DAN `pid` = activeProjectId → load order detail langsung
4. Jika `pid` ada DAN `pid` ≠ activeProjectId:
   a. Call POST /v1/auth/set-context { ProjectId: pid }
   b. 200 → invalidateQueries() → load order detail
   c. 400 → tampilkan response.message dari BE (sudah translated)
   d. 401 → redirect ke login (sudah di-handle oleh global interceptor)
   e. 422 → ignore pid, load order detail as-is (pid corrupt)
```

| HTTP Code | FE Action |
|-----------|-----------|
| **200** | Sukses → invalidate queries → load order |
| **400** | Tampilkan `response.message` langsung dari BE (sudah translated) |
| **401** | Redirect login (global interceptor) |
| **422** | Ignore pid, load as-is |

## Cases

| # | Kondisi | pid di URL | Hasil |
|---|---------|-----------|-------|
| 1 | User aktif di project yang benar | `pid` = activeProjectId | Langsung load, tidak panggil set-context |
| 2 | User aktif di project lain, tapi punya akses | `pid` ≠ activeProjectId, user assigned | set-context sukses → switch → load order |
| 3 | User sudah di-unassign dari project | `pid` = project yang di-unassign | set-context return 400 → tampilkan `response.message` |
| 4 | Project sudah INACTIVE | `pid` = project INACTIVE | set-context return 400 → tampilkan `response.message` |
| 5 | Email lama tanpa `pid` | tidak ada `pid` | Flow existing (tidak ada perubahan behavior) |
| 6 | URL corrupt / `pid` invalid | `pid` = "abc123" (bukan UUID) | set-context return 422 → ignore, load as-is |
| 7 | Internal user buka link dengan `pid` | ada `pid` | Internal **skip** logic pid — internal tidak perlu project context |
| 8 | User hanya punya 1 project | `pid` = satu-satunya project | `pid` = activeProjectId → langsung load |

