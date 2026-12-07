# Soft-Delete Business Analysis: Role

## Scope

Dokumen ini merangkum analisis bisnis untuk soft-delete pada `Role`.

Tujuannya adalah menentukan rule bisnis fase berikutnya setelah core soft-delete backend sudah tersedia.

## Current Technical Context

- Tabel utama: `tb_role`
- Direferensikan langsung oleh `tb_account.RoleId`
- Relasi ke `tb_account` memakai foreign key `ON DELETE RESTRICT`
- Relasi ke `tb_role_permission` memakai foreign key `ON DELETE CASCADE`
- `Role` sekarang sudah mendukung soft-delete dengan `deletedAt`
- Nama role (`name`) bersifat unique dan saat soft-delete dimutasi ke suffix `__del__{uuid}`
- `roleType` dipakai langsung untuk membedakan account `INTERNAL` vs `EXTERNAL`

## Existing Business Coupling in Code

`Role` bukan hanya master data label. `Role` menentukan:

- klasifikasi account internal vs external lewat `roleType`
- validasi audience permission
- validasi `CustomerId` pada account creation/update
- permission set yang melekat ke account
- pembentukan session / profile / auth context

Implikasinya: soft-delete `Role` berpotensi langsung memengaruhi user management dan authorization.

## Additional Reference Impact

Selain dipakai di CRUD account, `Role` juga masih menjadi referensi runtime untuk:

- login dan mobile login
- profile/session hydration
- permission resolution
- notification recipient resolution berbasis permission

Artinya, membiarkan account aktif menunjuk ke role deleted akan memperluas defensive handling ke flow auth dan authorization.

## Business Risk Analysis

Risiko jika `Role` di-soft-delete saat masih dipakai `Account`:

- account masih menunjuk ke role yang sudah logically deleted
- permission dan identity role menjadi ambigu
- UI user management bisa menampilkan user dengan role yang secara bisnis sudah "tidak ada"
- auth/profile flow perlu defensive join atau fallback tambahan

Kesimpulan awal:

- `Role` paling aman memakai `block-on-reference`
- soft-delete sebaiknya ditolak jika masih ada account yang memakai role tersebut
- `RolePermission` tidak perlu jadi alasan block terpisah, karena itu child configuration yang memang wajar ikut "menghilang" bersama role

## Finalized Business Rules

Rule yang sudah disepakati:

- `ADMIN` adalah protected role dan tidak boleh di-soft-delete
- Tolak soft-delete jika masih direferensikan minimal satu `Account` aktif/non-deleted
- Restore diizinkan secara teknis jika row deleted memang ada
- Update tetap hanya berlaku untuk role aktif
- Dropdown role tetap hanya menampilkan role aktif
- Setelah rule block dipasang, join defensif `Role` pada flow auth/account layak dibersihkan

Error key yang dipakai:

- `RoleStillAssignedToAccounts`
- `ProtectedRoleCannotBeDeleted`

User-facing message:

- EN: `This role is protected and cannot be deleted.`
- EN: `This role is still assigned to account(s) and cannot be deleted.`

## Why Block-On-Reference Is Preferred

Untuk `Role`, model bisnis saat ini lebih cocok ke `block-on-reference` daripada cascade soft-delete.

Alasannya:

- `Role` adalah relasi inti, bukan child disposable
- cascade akan membuat restore jauh lebih kompleks
- cascade akan memperluas dampak ke auth, permission resolution, dan visibility logic
- block lebih sederhana, lebih aman, dan lebih production-friendly untuk fase awal

## Decision Direction

Keputusan yang paling masuk akal untuk phase berikutnya:

- `block-on-reference` penuh ke `tb_account`
- belum perlu cascade apa pun
- `ADMIN` diperlakukan sebagai protected role
- restore tetap murni teknis

## Implementation Status

Yang sudah diimplementasikan:

- guard delete untuk single dan bulk delete
- protected role check untuk `ADMIN`
- block-on-reference check ke `Account`
- translation key di locale:
  - `ProtectedRoleCannotBeDeleted`
  - `RoleStillAssignedToAccounts`
- cleanup join `Role` yang sebelumnya memakai `paranoid: false` secara defensif pada:
  - login
  - mobile login
  - profile
  - permission resolution
  - account detail/list

## Audit Summary

### Role Router

- `invalidateRoleWithRbac`
  - tetap dipakai
  - meng-invalidate cache entity `role`
  - meng-invalidate cache RBAC per role id
- `invalidateBulkRoleWithRbac`
  - tetap dipakai
  - meng-invalidate cache entity `role` untuk bulk flow
  - meng-invalidate cache RBAC untuk semua role id pada payload bulk

### Auth / Session

- `AuthHelper.refreshSession`
  - join `Role` tidak lagi memakai `paranoid: false`
  - artinya session hanya menganggap role aktif/non-deleted sebagai source of truth
- `LoginUseCase`
  - join `Role` tidak lagi memakai `paranoid: false`
  - login hanya valid bila account dan role aktif/non-deleted
- `LoginMobileUseCase`
  - join `Role` tidak lagi memakai `paranoid: false`
  - login mobile hanya valid bila account dan role aktif/non-deleted
- `GetProfileUseCase`
  - join `Role` tidak lagi memakai `paranoid: false`
  - join `Customer` masih dibiarkan untuk phase customer
- `GetMyPermissionsUseCase`
  - join `Role` tidak lagi memakai `paranoid: false`
  - permission runtime sekarang hanya resolve dari role aktif/non-deleted

### Role UseCases

- `SoftDeleteRoleUseCase`
  - sekarang pakai guard bisnis sebelum delete
  - block protected role
  - block on reference ke `Account`
- `BulkSoftDeleteRoleUseCase`
  - sekarang pakai guard bisnis sebelum bulk delete
  - block jika ada protected role
  - block jika ada role yang masih direferensikan `Account`
- `RestoreRoleUseCase`
  - tetap restore teknis
  - belum ada guard tambahan khusus
- `GetRoleUseCase`
  - tetap support `deletedScope`
  - tidak ada perubahan rule bisnis tambahan
- `ListRolesDropdownUseCase`
  - tetap active-only
  - tidak perlu dukungan deleted scope

### Role Helper / Validation

- `RoleDeleteGuardHelper`
  - helper baru untuk guard delete role
  - memisahkan block-on-reference dan protected-role check dari use case
- `ValidationHelper.ensureRoleExists`
  - tidak perlu perubahan khusus untuk soft-delete role phase ini
  - default lookup aktif/non-deleted sudah sesuai
- `ValidationHelper.getRoleType`
  - tidak perlu perubahan khusus
  - role deleted tidak boleh dianggap valid untuk flow bisnis normal
- `ValidationHelper.ensureRoleNameUnique`
  - tidak perlu perubahan tambahan
  - unique reuse sudah dibebaskan saat soft-delete melalui name mutation

### Role Model / Permission Resolution

- `tb_role`
  - soft-delete aktif via `deletedAt`
  - unique `name` dimutasi saat delete
- `PermissionCheckHelper.getRolePermissionCodes`
  - cache RBAC tetap relevan
  - invalidation tetap dilakukan dari router saat update/delete/restore role
- `NotificationRecipientHelper`
  - tetap resolve recipient via `RoleId -> RolePermission -> Permission`
  - dengan block delete role, flow ini tidak lagi perlu mengakomodasi role aktif yang sudah soft-deleted
- `SyncPermissionsUseCase`
  - tetap mengandalkan `ADMIN` role
  - sekarang lebih aman karena `ADMIN` diperlakukan sebagai protected role dan tidak boleh di-delete

### Account / Related Reads

- `GetAccountUseCase`
  - join `Role` tidak lagi memakai defensive `paranoid: false`
- `ListAccountsUseCase`
  - join `Role` tidak lagi memakai defensive `paranoid: false`
- `GetProfileUseCase`
  - sisi `Role` sudah dibersihkan
- login flow
  - sekarang hanya menerima role aktif/non-deleted

### Project

- impact untuk `Project` dari sisi role bersifat tidak langsung
- rule yang dipakai sekarang: hanya role aktif/non-deleted yang dianggap valid dalam flow auth dan account-related reads

### Customer

- belum dibahas di dokumen ini
- concern `Customer` tetap dipisahkan ke analisis customer

## Remaining Open Questions

- Apakah seeded role tertentu harus diblok restore/delete secara permanen?

## Recommended Next Decisions

1. Putuskan apakah protected role selain `ADMIN` juga perlu diblok delete
2. Putuskan apakah restore untuk protected role perlu dibatasi
3. Setelah final, lanjut ke analisis dan implementasi guard `Customer`
