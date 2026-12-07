# Email CTA Deep Link — Analisis Kondisi & Solusi (PL-171)

Dokumen ringkas mengenai penanganan deep-link dari email notifikasi order ke aplikasi JoeGreen Panel.

## Masalah (PL-171)
External user yang memiliki **lebih dari satu project** mengalami loading spinner berputar selamanya jika mengklik link CTA email saat active project mereka berbeda dengan project order tersebut (BE mengembalikan error `404 Not Found` karena filter project mismatch).

---

## Solusi Terpilih (Opsi D)
Menyertakan context project ID langsung pada URL email agar frontend (FE) dapat melakukan auto-switch project.

### 1. Perubahan di Backend (BE)
BE secara otomatis menambahkan query parameter `?pid={projectId}` pada seluruh tombol/CTA email:
- **External URL**: `https://.../projects/order-history/{orderId}?pid={projectId}`
- **Internal URL**: `https://.../orders/order-list-and-tracking/{orderId}?pid={projectId}`

### 2. Perubahan di Frontend (FE)
Saat halaman detail diakses, FE melakukan pengecekan:
1. Jika terdapat parameter `pid` dan nilainya **berbeda** dari `activeProjectId` yang sedang aktif:
   - FE memanggil `POST /v1/auth/set-context` dengan body `{ "ProjectId": pid }`.
   - Setelah sukses (HTTP 200), FE melakukan *query invalidation* dan memuat ulang detail order.
2. Jika parameter `pid` sama atau tidak ada (email lama), FE memuat order secara normal.

---

## Daftar Kondisi & Status

| Skenario | Deskripsi | Status | Solusi / Penanganan |
|---|---|---|---|
| **PL-171 (Multi-project mismatch)** | External user aktif di Project A, klik CTA email order Project B. | ✅ **Fixed** | Menggunakan Opsi D (`?pid=` + auto-switch FE). |
| **Normal Flow** | User aktif di project yang sesuai dengan order. | ✅ **OK** | Langsung memuat data secara normal. |
| **Belum Login** | User klik CTA email saat belum terautentikasi. | ✅ **OK** | Di-guard `RequireAuth` FE → redirect login → kembali ke tujuan. |
| **Tidak Memiliki Akses** | User klik CTA untuk project yang sudah di-unassign / inactive. | ✅ **OK** | `POST /set-context` return `400 Bad Request` → Tampilkan pesan error dari BE. |
| **Internal klik link External** (atau sebaliknya) | Admin klik link customer `/projects/...` atau sebaliknya. | 🟡 **Pending** | Di-guard oleh permission system FE/BE (menampilkan `403 Forbidden`). Lihat penjelasan di bawah. |

---

## Kondisi yang Belum Ideal (UX Issues & Rencana Tindak Lanjut)

Berikut adalah beberapa kondisi yang saat ini belum ditangani secara otomatis/sempurna di sistem karena tingkat urgensinya rendah (hanya terjadi pada skenario khusus seperti email forwarding manual):

### 1. Cross-Audience Link Access (Admin vs Customer)
* **Masalah**: Admin mengklik link CTA khusus Customer (`/projects/order-history/{id}`), atau Customer mengklik link CTA khusus Admin (`/orders/order-list-and-tracking/{id}`).
* **Perilaku Saat Ini**: User akan langsung melihat halaman **403 Forbidden** karena halaman tersebut dilindungi oleh *permission guard* masing-masing role. Secara fungsional aman (tidak bocor data), tetapi kurang baik dari sisi UX.
* **Solusi Masa Depan**: Jika di kemudian hari ingin ditangani secara mulus, kita bisa menerapkan **Opsi E (Unified Deep Link)** dengan format URL netral `/go/order/{id}?pid={projectId}`. FE kemudian akan memeriksa tipe akun user dan secara dinamis me-redirect ke path internal atau external yang tepat.

---

> **Catatan Integrasi Detail**: Panduan teknis lengkap integrasi FE untuk penanganan error dan response API dapat dilihat pada [pl-171-fe-integration-guide.md](../idle-wiring/pl-171-fe-integration-guide.md).
