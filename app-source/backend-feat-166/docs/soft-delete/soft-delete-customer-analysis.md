# Soft-Delete Business Analysis: Customer

## Analysis

`Customer` sebaiknya tetap memakai `block-on-reference`.

Alasannya:

- `Customer` masih dipakai oleh `Account`
- `Customer` masih dipakai oleh `Project`
- `Order` terhubung ke `Customer` secara tidak langsung lewat `Project`
- kalau customer di-delete saat masih dipakai, ownership bisnis dan reporting bisa jadi ambigu

## Affected Areas

`Customer` saat ini memengaruhi:

- external account ownership
- project ownership
- active project context untuk customer user
- customer-based reporting
- order visibility secara tidak langsung melalui `Project`

## Important Relations

- `tb_account.CustomerId -> tb_customer.id`
- `tb_project.CustomerId -> tb_customer.id`
- `tb_order.ProjectId -> tb_project.id`

Kesimpulan:

- hubungan `Customer -> Order` adalah indirect via `Project`
- blocker utama soft-delete customer adalah `Account` dan `Project`

## Summary

- `Customer` harus tetap memakai `block-on-reference`
- blocker utama adalah `Account` dan `Project`
- `Order` tidak direct ke `Customer`, tetapi indirect via `Project`
- current runtime belum butuh special handling reporting karena customer yang masih direferensikan memang tidak bisa di-delete

## Decision

Keputusan yang diambil:

- block soft-delete jika customer masih direferensikan `Account`
- block soft-delete jika customer masih direferensikan `Project`
- hitung semua referensi non-deleted, tidak dibedakan `ACTIVE/INACTIVE`
- restore tetap teknis
- belum perlu cascade

## Reporting Notes

Untuk runtime saat ini, skenario ini praktis belum terjadi karena delete customer diblok jika masih direferensikan `Account` atau `Project`.

Namun, report customer activity sudah disesuaikan dari sekarang agar hanya menghitung customer yang belum soft-deleted.

Jadi keputusan reporting di bawah ini sebagian sudah diterapkan untuk customer-based report, dan sisanya baru relevan jika nanti PM membuka bypass seperti `skipReferenceValidation`.

Kalau future force soft-delete dibuka:

- customer deleted tidak boleh tampil di customer-based reporting normal
- customer deleted tidak boleh ikut terhitung di customer-based aggregate/report normal
- customer deleted tidak boleh tampil sebagai entity aktif di customer-based history/report
- transaksi seperti `Order` tidak otomatis ikut di-hide hanya karena customer master-nya deleted

Artinya:

- query reporting customer-based pada akhirnya harus exclude `customer.deletedAt IS NOT NULL`

## Error Message

Lebih baik pakai message detail count.

Contoh:

- `This customer is still assigned to 3 account(s) and cannot be deleted.`
- `This customer is still assigned to 2 project(s) and cannot be deleted.`

Error key yang dipakai:

- `CustomerStillAssignedToAccounts`
- `CustomerStillAssignedToProjects`

## Future Option

Kalau nanti PM meminta bypass block-on-reference, bisa disiapkan override:

- `skipReferenceValidation: true`

Catatan:

- ini bukan default flow
- normal behavior tetap block-on-reference
- kalau override nanti diaktifkan, customer deleted tetap harus tidak tampil dan tidak terhitung di customer-based reporting normal

## Current Implementation

Yang sudah diimplementasikan:

- guard delete customer untuk single delete
- guard delete customer untuk bulk delete
- block-on-reference ke `Account`
- block-on-reference ke `Project`
- error message detail count untuk account reference dan project reference
- locale key sudah ditambahkan:
  - `CustomerStillAssignedToAccounts`
  - `CustomerStillAssignedToProjects`
- cleanup join `Customer` yang sebelumnya defensif pada:
  - account detail
  - account list
  - profile
- relasi yang wajib punya customer aktif sekarang dibuat lebih strict pada:
  - order detail
  - order list
  - replacement claim list
  - project detail
  - project list
  - QR order scan
- customer activity report sekarang sudah exclude customer soft-deleted pada:
  - summary
  - list
  - top customers
  - trend

Behavior sekarang:

- delete customer gagal jika masih ada account non-deleted yang mereferensikan customer
- delete customer gagal jika masih ada project non-deleted yang mereferensikan customer
- bulk delete tetap fail-fast dengan satu error response
- restore tetap teknis
- report customer activity tidak menampilkan dan tidak menghitung customer yang soft-deleted

## File Summary

File yang disesuaikan untuk current phase:

- delete guard:
  - [CustomerDeleteGuardHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/helpers/CustomerDeleteGuardHelper.ts)
- single and bulk delete:
  - [SoftDeleteCustomerUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/SoftDeleteCustomerUseCase.ts)
  - [BulkSoftDeleteCustomerUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/BulkSoftDeleteCustomerUseCase.ts)
- restore:
  - [RestoreCustomerUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/RestoreCustomerUseCase.ts)
  - [BulkRestoreCustomerUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/BulkRestoreCustomerUseCase.ts)
- read/list customer:
  - [GetCustomerUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/GetCustomerUseCase.ts)
  - [ListCustomersUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/customer/ListCustomersUseCase.ts)
- locale messages:
  - [en.json](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/locales/en.json)
  - [id.json](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/locales/id.json)
- account/profile reads that now rely on active customer only:
  - [GetAccountUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/GetAccountUseCase.ts)
  - [ListAccountsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/account/ListAccountsUseCase.ts)
  - [GetProfileUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/auth/GetProfileUseCase.ts)
- required customer relation on current operational reads:
  - [GetOrderUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/GetOrderUseCase.ts)
  - [ListOrdersUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/ListOrdersUseCase.ts)
  - [ListOrderReplacementClaimsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/orderReplacementClaim/ListOrderReplacementClaimsUseCase.ts)
  - [GetProjectUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/GetProjectUseCase.ts)
  - [ListProjectsUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListProjectsUseCase.ts)
  - [ScanQrOrderUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/qr/ScanQrOrderUseCase.ts)
- customer-based dashboard/report exclusion for soft-deleted customer:
  - [CustomerActivityQueryHelper.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/customerActivity/CustomerActivityQueryHelper.ts)
  - [GetCustomerActivitySummaryUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/customerActivity/GetCustomerActivitySummaryUseCase.ts)
  - [ListCustomerActivityUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/customerActivity/ListCustomerActivityUseCase.ts)
  - [GetCustomerActivityTopCustomersUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/customerActivity/GetCustomerActivityTopCustomersUseCase.ts)
  - [GetCustomerActivityTrendUseCase.ts](/mnt/d/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/customerActivity/GetCustomerActivityTrendUseCase.ts)

## Audit Summary

### Customer UseCases

- `SoftDeleteCustomerUseCase`
  - sekarang pakai guard bisnis sebelum delete
  - block on reference ke `Account`
  - block on reference ke `Project`
- `BulkSoftDeleteCustomerUseCase`
  - sekarang pakai guard bisnis sebelum bulk delete
  - fail-fast jika ada customer yang masih direferensikan
- `RestoreCustomerUseCase`
  - tetap restore teknis
- `BulkRestoreCustomerUseCase`
  - tetap bulk restore teknis
- `GetCustomerUseCase`
  - tetap support `deletedScope`
- `ListCustomersUseCase`
  - tetap support `deletedScope`

### Customer Helper / Locale

- `CustomerDeleteGuardHelper`
  - helper baru untuk guard delete customer
  - memisahkan block-on-reference dari use case utama
- locale key:
  - `CustomerStillAssignedToAccounts`
  - `CustomerStillAssignedToProjects`

### Account / Auth Reads

- `GetAccountUseCase`
  - join `Customer` tidak lagi memakai defensive handling
  - current rule menganggap customer aktif/non-deleted sebagai source of truth
- `ListAccountsUseCase`
  - join `Customer` tidak lagi memakai defensive handling
- `GetProfileUseCase`
  - join `Customer` tidak lagi memakai defensive handling

### Order / Project / QR Reads

- `GetOrderUseCase`
  - `Project -> Customer` sekarang `required: true`
- `ListOrdersUseCase`
  - `Project -> Customer` sekarang `required: true`
- `ListOrderReplacementClaimsUseCase`
  - `Order -> Project -> Customer` sekarang `required: true`
- `GetProjectUseCase`
  - `Project -> Customer` sekarang `required: true`
- `ListProjectsUseCase`
  - `Project -> Customer` sekarang `required: true`
- `ScanQrOrderUseCase`
  - `Project -> Customer` sekarang `required: true`

### Dashboard / Report

- `CustomerActivityQueryHelper`
  - sekarang exclude `Customer` soft-deleted dengan filter `c.deletedAt IS NULL`
- `GetCustomerActivitySummaryUseCase`
  - sekarang hanya menghitung customer non-deleted
- `ListCustomerActivityUseCase`
  - sekarang hanya menampilkan customer non-deleted
- `GetCustomerActivityTopCustomersUseCase`
  - sekarang hanya menampilkan customer non-deleted
- `GetCustomerActivityTrendUseCase`
  - sekarang hanya menghitung customer non-deleted
- report transaksi/history global
  - belum diubah
  - tetap dibiarkan mengikuti histori transaksi, bukan lifecycle master `Customer`

## To Do

1. Putuskan bersama PM apakah `skipReferenceValidation` benar-benar diperlukan
2. Jika force soft-delete dibuka, audit report/query customer-based agar exclude customer deleted
3. Jika force soft-delete dibuka, review flow yang bergantung pada ownership customer
4. Tambahkan integration test setelah decision bisnis final stabil
