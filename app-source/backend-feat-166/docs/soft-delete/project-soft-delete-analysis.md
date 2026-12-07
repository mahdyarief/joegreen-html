# Soft-Delete Business Analysis: Project

## Analysis

`Project` adalah master data operasional yang masih dipakai langsung oleh flow runtime.

`Project` bukan sekadar historical reference, karena masih dipakai untuk:

- create/update order via [OrderValidationHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/helpers/OrderValidationHelper.ts)
- customer active project context di auth/order flow
- allowed product whitelist per project
- assignment account ke project
- dropdown/list project operasional

Artinya, soft-delete `Project` yang terlalu longgar berisiko merusak flow aktif, bukan hanya histori.

## Summary

- `Project` sebaiknya memakai `block-on-reference`
- blocker utama yang paling kuat adalah `Order` dan `ProjectAccount`
- `Project.code` yang dimutasi saat delete sudah cukup untuk membebaskan unique code
- restore perlu mempertimbangkan conflict `code` terhadap row aktif
- dropdown project tetap active-only
- get/list admin tetap support `deletedScope`

## Important Relations

- `tb_order.ProjectId -> tb_project.id` (`ON DELETE RESTRICT`)
- `tb_project_account.ProjectId -> tb_project.id` (`ON DELETE CASCADE`)
- `tb_project_allowed_product.ProjectId -> tb_project.id` (`ON DELETE CASCADE`)
- `tb_notification.ProjectId -> tb_project.id` (`ON DELETE SET NULL`)
- `tb_qr_batch.ProjectId -> tb_project.id` (`ON DELETE SET NULL`)

Kesimpulan:

- relasi paling sensitif secara bisnis adalah `Order` dan `ProjectAccount`
- relasi `ProjectAllowedProduct` penting untuk runtime, tapi lebih tepat dipandang sebagai downstream configuration
- `Notification` dan `QrBatch` lebih cocok diperlakukan sebagai historical/optional reference, bukan blocker utama

## Unique Constraint Impact

`Project` punya unique field:

- `code`

Implikasinya:

- current soft-delete mutation pada `code` sudah tepat
- create project baru dengan code lama seharusnya bisa setelah project lama di-soft-delete
- restore bisa bentrok jika sudah ada project aktif lain yang memakai code asli tersebut

## Decision

Rekomendasi current phase:

- block soft-delete jika project masih direferensikan `Order`
- block soft-delete jika project masih direferensikan `ProjectAccount`
- bulk soft-delete juga fail-fast dengan rule yang sama
- restore single/bulk tetap teknis
- tidak perlu cascade business delete ke account assignment, allowed product, notification, atau QR batch
- dropdown project tetap hanya menampilkan project aktif/non-deleted
- get/list admin tetap support `deletedScope`

## Current Implementation

Yang sudah masuk:

- `tb_project` sudah `paranoid: true`
- single delete sudah memutasi unique `code`
- bulk delete sudah memutasi unique `code`
- single delete sekarang diblok jika project masih dipakai `Order`
- single delete sekarang diblok jika project masih dipakai `ProjectAccount`
- bulk delete sekarang fail-fast dengan blocker yang sama
- single restore tetap teknis
- bulk restore tetap teknis
- get/list project sudah support `deletedScope`
- `GetProjectUseCase` dan `ListProjectsUseCase` sudah mewajibkan `Customer` aktif/non-deleted
- `accountCount` project sudah menghitung hanya account non-deleted
- dropdown project sudah active-only
- auth/account reads yang membawa relasi project sudah otomatis exclude project deleted via default paranoid
- order/project-scoped product flows sudah otomatis reject project deleted via default paranoid
- helper notif project-recipient sekarang explicit exclude project deleted
- report/query yang melewati `Project` sekarang explicit exclude `p.deletedAt IS NULL`

Yang belum masuk:

- integration test `Project` untuk guard delete / restore
- review apakah restore perlu future behavior untuk mengembalikan code asli

## Blocker Candidates

### Must Block

- `Order`
  - alasan: project masih menjadi runtime dependency untuk create/update/approval/order context

- `ProjectAccount`
  - alasan: project deleted akan memutus assignment account aktif dan bisa merusak active project context

### Do Not Block

- `ProjectAllowedProduct`
  - alasan: ini konfigurasi turunan project, bukan parent blocker utama

- `Notification`
  - alasan: historical/nullable reference

- `QrBatch`
  - alasan: optional/nullable reference

## Audit Summary

### Project UseCases

- [CreateProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/CreateProjectUseCase.ts)
  - saat ini hanya validasi customer exists
  - default paranoid pada `Customer` sudah cukup untuk memastikan customer deleted tidak bisa dipakai

- [UpdateProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UpdateProjectUseCase.ts)
  - saat ini update masih teknis
  - belum ada pre-check duplicate `code` yang lebih ramah bisnis

- [SoftDeleteProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/SoftDeleteProjectUseCase.ts)
  - sekarang memblok delete jika project masih dipakai `Order`
  - sekarang memblok delete jika project masih dipakai `ProjectAccount`
  - tetap memutasi `code` lalu soft-delete

- [BulkSoftDeleteProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/BulkSoftDeleteProjectUseCase.ts)
  - sekarang fail-fast jika ada project yang masih dipakai `Order`
  - sekarang fail-fast jika ada project yang masih dipakai `ProjectAccount`
  - tetap memutasi `code` lalu bulk soft-delete

- [RestoreProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/RestoreProjectUseCase.ts)
  - restore tetap teknis
  - restore tidak mengembalikan `code` asli yang sudah dimutasi saat delete
  - kalau ada unique conflict edge case, enforcement jatuh ke DB/app-level handler

- [BulkRestoreProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/BulkRestoreProjectUseCase.ts)
  - bulk restore tetap teknis
  - bulk restore tidak mengembalikan `code` asli yang sudah dimutasi saat delete
  - kalau ada unique conflict edge case, enforcement jatuh ke DB/app-level handler

- [ProjectDeleteGuardHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/helpers/ProjectDeleteGuardHelper.ts)
  - helper baru untuk:
    - block-on-reference ke `Order`
    - block-on-reference ke `ProjectAccount`
    - fail-fast bulk delete

### Project Reads / Dropdown

- [GetProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/GetProjectUseCase.ts)
  - `Customer` sudah `required: true`
  - `accountCount` hanya menghitung account non-deleted
  - ini sudah tepat untuk current phase

- [ListProjectsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListProjectsUseCase.ts)
  - list sudah support `deletedScope`
  - `Customer` sudah `required: true`
  - `accountCount` sudah exclude deleted account

- [ListProjectsDropdownUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/dropdown/ListProjectsDropdownUseCase.ts)
  - tetap active-only
  - ini sudah benar untuk operasional

### Auth / Account / Context

- [AuthHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/helpers/AuthHelper.ts)
  - `refreshSession()` hanya memuat project assignment yang project-nya `ACTIVE` dan non-deleted
  - alasan: session projects tidak boleh memuat project deleted

- [LoginUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/auth/LoginUseCase.ts)
  - project list customer user hanya mengambil project `ACTIVE` dan non-deleted
  - alasan: login tidak boleh memberi context ke project deleted

- [SetContextUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/auth/SetContextUseCase.ts)
  - validasi assignment mewajibkan project `ACTIVE` dan non-deleted
  - alasan: project deleted tidak boleh dipilih sebagai active context

- [GetAccountUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/GetAccountUseCase.ts)
  - include `Projects` sudah default paranoid
  - alasan: account detail normal tidak perlu menampilkan project deleted

- [ListAccountsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/ListAccountsUseCase.ts)
  - project list per account sudah default paranoid
  - alasan: account list normal tidak perlu menghitung/menampilkan project deleted

### Customer / Order / QR Reads

- [GetCustomerUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/GetCustomerUseCase.ts)
  - include `Projects` dan `projectCount` sudah default paranoid
  - alasan: customer detail normal tidak menghitung project deleted

- [GetOrderUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/GetOrderUseCase.ts)
  - `Project` dan `Customer` sudah `required: true`
  - alasan: order normal hanya boleh lewat project/customer yang valid

- [ListOrdersUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/ListOrdersUseCase.ts)
  - `Project` dan `Customer` sudah `required: true`
  - alasan: list order normal tidak boleh memuat project deleted

- [ListOrderReplacementClaimsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/orderReplacementClaim/ListOrderReplacementClaimsUseCase.ts)
  - `Order -> Project -> Customer` sudah `required: true`
  - alasan: list claim normal hanya boleh memuat project/customer valid

- [ScanQrOrderUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/qr/ScanQrOrderUseCase.ts)
  - `Project` dan `Customer` sudah `required: true`
  - alasan: scan order normal hanya boleh memuat project/customer valid

- [GetQrBatchUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/qrBatch/GetQrBatchUseCase.ts)
  - `Project` tetap `required: false`
  - alasan: `QrBatch.ProjectId` nullable dan relasi project di batch bersifat optional/historical

### Project Assignment / Allowed Product

- [AssignAccountsToProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/AssignAccountsToProjectUseCase.ts)
  - target project divalidasi via default paranoid
  - alasan: account tidak boleh di-assign ke project deleted

- [UnassignAccountsFromProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UnassignAccountsFromProjectUseCase.ts)
  - target project divalidasi via default paranoid
  - alasan: flow manajemen normal hanya bekerja pada project aktif/non-deleted

- [UpdateAllowedProductsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UpdateAllowedProductsUseCase.ts)
  - target project divalidasi via default paranoid
  - alasan: whitelist product tidak boleh dimutasi untuk project deleted

- [UpdateAllowedProductSelfCollectionUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UpdateAllowedProductSelfCollectionUseCase.ts)
  - target project divalidasi via default paranoid
  - alasan: self-collection config tidak boleh dimutasi untuk project deleted

- [ListAllowedProductsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListAllowedProductsUseCase.ts)
  - target project divalidasi via default paranoid
  - alasan: list whitelist normal tidak boleh membaca project deleted

- [ListAvailableProductsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/ListAvailableProductsUseCase.ts)
  - target project divalidasi via default paranoid
  - alasan: order product picker tidak boleh memakai project deleted

- [OrderValidationHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/helpers/OrderValidationHelper.ts)
  - `validateProductsWithAllowed()` bergantung pada `ProjectAllowedProduct` by `ProjectId`
  - aman karena flow caller lebih dulu memvalidasi project via default paranoid
  - alasan: tidak perlu patch tambahan di helper ini

### Order Runtime

- [OrderValidationHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/helpers/OrderValidationHelper.ts)
  - `validateProject()` pakai default paranoid dan mewajibkan project `ACTIVE`
  - ini membuat project soft-deleted langsung invalid untuk create/update order

- [CreateOrderUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/CreateOrderUseCase.ts)
  - order create masih bergantung ke project runtime

- [UpdateOrderUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/UpdateOrderUseCase.ts)
  - order update juga masih bergantung ke project runtime

### Project Assignment / Config

- [AssignAccountsToProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/AssignAccountsToProjectUseCase.ts)
  - menganggap project target harus valid/non-deleted
  - ini benar untuk current phase

- [UnassignAccountsFromProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UnassignAccountsFromProjectUseCase.ts)
  - juga menganggap project target harus valid/non-deleted
  - ini benar untuk flow manajemen normal

- [UpdateAllowedProductsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UpdateAllowedProductsUseCase.ts)
  - project deleted otomatis tidak bisa dipakai karena default paranoid
  - ini benar

- [ListAllowedProductsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListAllowedProductsUseCase.ts)
  - project deleted otomatis tidak tampil di flow normal
  - ini juga benar

### Downstream Historical / Optional References

- `Notification.ProjectId`
  - secara DB sudah `SET NULL`
  - tidak perlu dijadikan blocker utama

- `QrBatch.ProjectId`
  - secara DB juga `SET NULL`
  - tidak perlu dijadikan blocker utama

- reporting/query yang join `tb_project`
  - akan terdampak kalau project deleted dibiarkan lolos tanpa rule jelas
  - karena itu blocker `Order` + `ProjectAccount` lebih aman diterapkan di awal

### Notification / Email

- [NotificationRecipientHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/notification/helpers/NotificationRecipientHelper.ts)
  - `resolveActiveProjectUserIdsByPermission()` sekarang explicit join `tb_project` dan filter `prj.deletedAt IS NULL`
  - alasan: notif recipient berbasis project tidak boleh resolve dari project deleted

- [NotifyOrderEventUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/notification/NotifyOrderEventUseCase.ts)
  - aman karena recipient project-user sekarang turun ke helper yang sudah aware ke project deleted

- [AdminApprovalUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/flow/AdminApprovalUseCase.ts)
  - side effect email order sekarang mengikuti shared `orderEmail` pipeline
  - tidak lagi bergantung pada helper legacy confirmed-email yang lama

## Dropdown / Read Decision

- dropdown project = active-only
- get/list project = support `deletedScope`
- master data normal = deleted project hidden / non-selectable

## Total / Report Impact

Jika `Project` boleh di-soft-delete tanpa blocker, total dan report berikut bisa ikut berubah atau menjadi misleading:

- `project.accountCount`
  - di [GetProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/GetProjectUseCase.ts)
  - di [ListProjectsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListProjectsUseCase.ts)

- `project.allowedProductCount`
  - di [GetProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/GetProjectUseCase.ts)
  - di [ListProjectsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListProjectsUseCase.ts)

- customer activity report
  - karena query join `tb_project`

- customer-filtered order volume trend
  - karena filter customer melewati `tb_project`

- customer-filtered product contribution
  - karena filter customer juga melewati `tb_project`

Kesimpulan:

- project deleted tidak hanya memengaruhi master data
- tapi juga bisa memengaruhi total/report customer-scoped
- ini menguatkan keputusan `block-on-reference`

### Defensive Report Changes Already Applied

- [CustomerActivityQueryHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/customerActivity/CustomerActivityQueryHelper.ts)
  - sekarang explicit `p.deletedAt IS NULL`

- [OrderVolumeTrendQueryHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/orderVolumeTrend/OrderVolumeTrendQueryHelper.ts)
  - customer filter sekarang explicit `p_filter.deletedAt IS NULL`

- [ProductContributionQueryHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/productContribution/ProductContributionQueryHelper.ts)
  - customer filter join sekarang explicit `p.deletedAt IS NULL`

Alasan:

- menambah defensive safety untuk data legacy / manual DB changes / future rule changes
- memastikan report customer/project-scoped tidak ikut menghitung project deleted

## Business Risk

Jika `Project` boleh di-soft-delete bebas:

- create/update order bisa gagal atau jadi inconsistent
- customer active project context bisa menunjuk ke project deleted
- assignment account ke project deleted jadi dangling
- allowed product whitelist jadi orphan
- query/report yang join `Project` bisa berubah perilaku tanpa keputusan bisnis yang jelas

## Error Direction

Kalau blocker delete diterapkan, arah message yang masuk akal:

- `ProjectStillAssignedToOrders`
- `ProjectStillAssignedToAccounts`
- contoh:
  - `This project is still assigned to order(s) and cannot be deleted.`
  - `This project is still assigned to account(s) and cannot be deleted.`

Kalau restore conflict diterapkan, arah message yang masuk akal:

- `ProjectCodeAlreadyExists`
- catatan:
  - saat ini lebih relevan untuk create/update
  - restore masih mengandalkan DB/app-level unique handling

## File Summary

- [ProjectModel.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/models/ProjectModel.ts)
- [CreateProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/CreateProjectUseCase.ts)
- [UpdateProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UpdateProjectUseCase.ts)
- [SoftDeleteProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/SoftDeleteProjectUseCase.ts)
- [BulkSoftDeleteProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/BulkSoftDeleteProjectUseCase.ts)
- [RestoreProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/RestoreProjectUseCase.ts)
- [BulkRestoreProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/BulkRestoreProjectUseCase.ts)
- [ProjectDeleteGuardHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/helpers/ProjectDeleteGuardHelper.ts)
- [GetProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/GetProjectUseCase.ts)
- [ListProjectsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListProjectsUseCase.ts)
- [ListProjectsDropdownUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/dropdown/ListProjectsDropdownUseCase.ts)
- [OrderValidationHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/helpers/OrderValidationHelper.ts)
- [AssignAccountsToProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/AssignAccountsToProjectUseCase.ts)
- [UnassignAccountsFromProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UnassignAccountsFromProjectUseCase.ts)
- [UpdateAllowedProductsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UpdateAllowedProductsUseCase.ts)

## To Do

1. Tambahkan integration test untuk:
   - delete blocker by order
   - delete blocker by project-account
   - deletedScope visibility
2. Pertimbangkan apakah future restore perlu mengembalikan `code` asli
3. Tambahkan unit test untuk `ProjectDeleteGuardHelper`
