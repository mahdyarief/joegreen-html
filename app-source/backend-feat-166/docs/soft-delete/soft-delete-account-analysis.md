# Soft-Delete Business Analysis: Account

## Analysis

`Account` diperlakukan sebagai user lifecycle entity, bukan parent business owner seperti `Role` atau `Customer`.

Implikasinya:

- soft-delete account tetap boleh walau account pernah dipakai di flow transaksi
- transaksi/history tidak boleh hilang hanya karena account dihapus
- account deleted harus langsung dianggap invalid untuk auth/runtime flow
- actor historis dibahas case-by-case, bukan dijadikan blocker delete

## Summary

- soft-delete `Account` tetap diizinkan
- self-delete diblok
- protected account `admin@gmail.com` diblok
- delete/restore harus membersihkan cache target user
- auth/runtime flow hanya menganggap account non-deleted sebagai valid
- historical actor reads lain tetap case-by-case

## Decision

Keputusan current phase:

- delete account boleh walau account punya project assignment
- tidak ada block-on-reference ke `ProjectAccount`, `Order`, `OrderReplacementClaim`, atau `Notification`
- session dan context target user wajib diinvalidate setelah delete/restore
- auth-tag cache target user juga diinvalidate setelah delete/restore
- login/profile/context/runtime reads tetap default paranoid
- restore tetap teknis

## Current Implementation

Yang sudah masuk:

- `tb_account` sudah `paranoid: true`
- unique email dimutasi saat soft-delete
- single delete, bulk delete, single restore, bulk restore sudah ada
- `deletedScope` sudah ada di get/list account
- self-delete sudah diblok
- protected account `admin@gmail.com` sudah diblok
- notification recipient sekarang exclude account soft-deleted
- invalidation delete/restore sekarang membersihkan:
  - session
  - context
  - auth-tag cache target user

## Audit Summary

### Account UseCases

- [SoftDeleteAccountUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/SoftDeleteAccountUseCase.ts)
  - block self-delete
  - block protected account
  - mutate unique email
  - soft-delete row
  - invalidate session/context via `invalidateUserSession`
  - invalidate auth-tag target user
  - alasan: user deleted harus langsung logout secara runtime dan tidak menyisakan auth response cache stale

- [BulkSoftDeleteAccountUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/BulkSoftDeleteAccountUseCase.ts)
  - block self-delete jika payload berisi actor sendiri
  - block protected account
  - bulk mutate email
  - bulk soft-delete
  - invalidate session/context semua target
  - invalidate auth-tag semua target
  - alasan: bulk delete harus punya efek runtime yang sama dengan single delete

- [RestoreAccountUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/RestoreAccountUseCase.ts)
  - restore deleted row
  - invalidate session/context target
  - invalidate auth-tag target
  - alasan: state auth lama harus dibuang agar request berikutnya rebuild dari DB

- [BulkRestoreAccountUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/BulkRestoreAccountUseCase.ts)
  - bulk restore deleted rows
  - invalidate session/context semua target
  - invalidate auth-tag semua target
  - alasan: konsisten dengan single restore

### Use Default Paranoid

Area ini memang harus menganggap account deleted sebagai tidak ada:

- [LoginUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/auth/LoginUseCase.ts)
  - alasan: login hanya boleh untuk account aktif/non-deleted
- [LoginMobileUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/auth/LoginMobileUseCase.ts)
  - alasan: sama seperti login web
- [AuthHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/helpers/AuthHelper.ts) `refreshSession`
  - alasan: session hanya boleh dibangun dari account runtime yang valid
- [GetProfileUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/auth/GetProfileUseCase.ts)
  - alasan: profile tidak boleh resolve dari account deleted
- [SetContextUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/auth/SetContextUseCase.ts)
  - alasan: context hanya boleh diset oleh account runtime yang valid
- [ListAccountsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/ListAccountsUseCase.ts)
  - alasan: default list account hanya menampilkan active dataset, meski endpoint support `deletedScope`
- [GetAccountUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/GetAccountUseCase.ts)
  - alasan: default detail account tetap active only, meski endpoint support `deletedScope`
- [GetMyPermissionsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/auth/GetMyPermissionsUseCase.ts)
  - alasan: permission me hanya valid untuk account runtime non-deleted
- `ensureEmailUnique` di [ValidationHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/helpers/ValidationHelper.ts)
  - alasan: email uniqueness cukup cek account non-deleted; email lama freed by mutation saat delete
- `resolveActiveUserIdsByPermission` di [NotificationRecipientHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/notification/helpers/NotificationRecipientHelper.ts)
  - alasan: notification recipient runtime tidak boleh resolve account deleted

### Used By Other Guards / Runtime Reads

Area ini memakai `Account` aktif/non-deleted sebagai referensi blocker atau count runtime:

- `ensureRoleIsNotAssigned` di [RoleDeleteGuardHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/role/helpers/RoleDeleteGuardHelper.ts)
  - alasan: role delete hanya diblok oleh account non-deleted
- `ensureRolesAreNotAssigned` di [RoleDeleteGuardHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/role/helpers/RoleDeleteGuardHelper.ts)
  - alasan: bulk role delete juga hanya diblok oleh account non-deleted
- [ListProjectsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListProjectsUseCase.ts)
  - alasan: `accountCount` sekarang hanya hitung assignment ke account non-deleted
- [GetProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/GetProjectUseCase.ts)
  - alasan: `Accounts` list dan `accountCount` harus konsisten, jadi deleted account tidak ikut tampil/terhitung
- [AssignAccountsToProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/AssignAccountsToProjectUseCase.ts)
  - alasan: account deleted tidak boleh di-assign ke project
- [UnassignAccountsFromProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UnassignAccountsFromProjectUseCase.ts)
  - alasan: flow normal unassign hanya memproses account non-deleted
- `ensureCustomersAreNotAssignedToAccounts` di [CustomerDeleteGuardHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/helpers/CustomerDeleteGuardHelper.ts)
  - alasan: customer delete diblok oleh account non-deleted
- `ensureCustomerIsNotAssignedToAccounts` di [CustomerDeleteGuardHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/helpers/CustomerDeleteGuardHelper.ts)
  - alasan: sama untuk single customer delete
- [GetCustomerUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/GetCustomerUseCase.ts)
  - alasan: `accountCount` customer hanya hitung account non-deleted
- [GetOrderUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/GetOrderUseCase.ts)
  - alasan: `CreatedByAccount` dibiarkan optional/null bila creator sudah deleted; order tetap tampil

### Need Explicit Deleted-Row Access

Area ini memang perlu akses deleted rows:

- [RestoreAccountUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/RestoreAccountUseCase.ts)
  - alasan: restore harus mencari row deleted
- [BulkRestoreAccountUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/BulkRestoreAccountUseCase.ts)
  - alasan: bulk restore harus memvalidasi row deleted
- [GetAccountUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/GetAccountUseCase.ts)
  - alasan: endpoint support `deletedScope`
- [ListAccountsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/ListAccountsUseCase.ts)
  - alasan: endpoint support `deletedScope`
- [ForgotPasswordUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/auth/ForgotPasswordUseCase.ts)
  - tidak perlu deleted-row access
  - alasan: account deleted tidak boleh terlibat dalam reset flow
- [ResetPasswordUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/auth/ResetPasswordUseCase.ts)
  - tidak perlu deleted-row access
  - alasan: token reset untuk account deleted harus dianggap invalid saat final reset

### Case By Case

Area ini sengaja tidak dipaksa `paranoid: false` sekarang:

- [GetOrderUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/GetOrderUseCase.ts) `CreatedByAccount`
  - alasan: actor historis boleh null; order tidak boleh hilang
- `OrderStatusLog` bila suatu saat actor detail dibutuhkan
  - alasan: ini kandidat audit trail yang paling layak membaca deleted account
- replacement claim / transaction actor reads lain
  - alasan: dibahas per flow, tidak dibuka global

## Locale / Message

- `AccountSelfDeleteNotAllowed`
- `ProtectedAccountCannotBeDeleted`

## Open Questions

- apakah restore account perlu guard tambahan jika role/customer berubah secara bisnis?
- apakah inactive vs deleted perlu dibedakan lebih tegas di UI?

## To Do

1. Tambahkan integration test untuk self-delete dan protected account guard
2. Tambahkan integration test untuk invalidate session/context/auth-tag pada delete dan restore
3. Putuskan guard tambahan restore jika rule bisnis relasi berubah
