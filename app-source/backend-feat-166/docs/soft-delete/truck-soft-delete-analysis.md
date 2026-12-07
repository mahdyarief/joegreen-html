# Soft-Delete Business Analysis: Truck

## Analysis

`Truck` dipakai sebagai master data operasional untuk order `DELIVERY`.

Walau order menyimpan snapshot:

- `truckSize`
- `truckMaxLoadTon`

order tetap menyimpan:

- `TruckId`

dan flow create/update order masih memvalidasi truck dari master data aktif di:

- [OrderValidationHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/helpers/OrderValidationHelper.ts)

Artinya, `Truck` bukan sekadar historical reference. `Truck` masih dipakai sebagai runtime dependency untuk order delivery.

## Summary

- `Truck` sebaiknya memakai `block-on-reference`
- blocker yang paling aman adalah order `DELIVERY` yang belum `delivered`
- create/update perlu membedakan duplicate active vs duplicate deleted
- restore tetap teknis
- create ulang truck dengan konfigurasi sama setelah delete tidak perlu didukung untuk current phase

## Important Relations

- `tb_order.TruckId -> tb_truck.id`
- order delivery juga menyimpan snapshot:
  - `truckSize`
  - `truckMaxLoadTon`

Kesimpulan:

- histori order relatif aman karena ada snapshot
- tapi order runtime/edit flow tetap bisa terdampak kalau `Truck` dihapus saat masih direferensikan

## Unique Constraint Impact

`Truck` punya unique composite:

- `idx_truck_size_maxload_unique`
- `(size, maxLoadTon)`

Implikasinya:

- soft-delete `Truck` tidak membebaskan kombinasi `size + maxLoadTon`
- mutation pattern seperti `Role`/`Customer` tidak cocok untuk `Truck`, karena unique-nya composite dan field-nya bukan string sederhana
- duplicate create/update perlu dibedakan:
  - row aktif -> conflict biasa
  - row deleted -> arahkan restore

## Decision

Keputusan current phase:

- block soft-delete jika truck masih direferensikan order `DELIVERY` yang belum `delivered`
- tidak ada cascade
- restore tetap teknis
- duplicate create/update dibedakan:
  - duplicate active -> `TruckConfigAlreadyExists`
  - duplicate deleted -> `TruckDeletedConfigRestoreInstead`
- dropdown truck tetap active-only
- get/list admin tetap support `deletedScope`

## Current Implementation

Yang sudah masuk:

- `tb_truck` sudah `paranoid: true`
- single delete truck sudah diblok jika masih dipakai order delivery yang belum selesai
- bulk delete truck sudah diblok dengan rule yang sama
- create truck sekarang pre-check duplicate config
- update truck sekarang pre-check duplicate config
- duplicate config ke row deleted sekarang diarahkan ke restore
- single restore tetap teknis
- bulk restore tetap teknis
- `deletedScope` sudah ada di get/list truck
- dropdown truck tetap hanya membaca row aktif/non-deleted

## Audit Summary

### Truck UseCases

- [CreateTruckUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/truck/CreateTruckUseCase.ts)
  - sekarang cek duplicate config sebelum create
  - alasan: supaya bisa bedakan duplicate active vs duplicate deleted

- [UpdateTruckUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/truck/UpdateTruckUseCase.ts)
  - sekarang cek duplicate config sebelum update
  - alasan: update tidak boleh diam-diam bentrok dengan config truck lain

- [SoftDeleteTruckUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/truck/SoftDeleteTruckUseCase.ts)
  - sekarang pakai guard bisnis sebelum delete
  - block jika truck masih dipakai order `DELIVERY` yang belum `delivered`

- [BulkSoftDeleteTruckUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/truck/BulkSoftDeleteTruckUseCase.ts)
  - sekarang pakai guard bisnis sebelum bulk delete
  - fail-fast jika ada truck yang masih dipakai order delivery aktif

- [RestoreTruckUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/truck/RestoreTruckUseCase.ts)
  - tetap restore teknis
  - conflict duplicate, kalau terjadi, tetap dijaga oleh unique constraint DB

- [BulkRestoreTruckUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/truck/BulkRestoreTruckUseCase.ts)
  - tetap bulk restore teknis
  - kalau ada duplicate conflict di batch, seluruh batch bisa gagal dari DB

- [GetTruckUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/truck/GetTruckUseCase.ts)
  - tetap support `deletedScope`
  - tidak perlu perubahan bisnis tambahan

- [ListTrucksUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/truck/ListTrucksUseCase.ts)
  - tetap support `deletedScope`
  - tidak perlu perubahan bisnis tambahan

### Truck Helper / Locale

- [TruckBusinessRuleHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/truck/helpers/TruckBusinessRuleHelper.ts)
  - helper baru untuk:
    - block-on-reference ke order delivery aktif
    - duplicate config check untuk create/update

- locale key:
  - `TruckStillAssignedToOrders`
  - `TruckDeletedConfigRestoreInstead`

### Order Runtime

- [OrderValidationHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/helpers/OrderValidationHelper.ts)
  - tetap default paranoid lewat `Truck.findByPk`
  - alasan: create/update order hanya boleh memakai truck aktif/non-deleted

- [CreateOrderUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/CreateOrderUseCase.ts)
  - tetap validasi truck hidup lalu simpan snapshot ke order
  - alasan: order write flow masih butuh truck runtime

- [UpdateOrderUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/UpdateOrderUseCase.ts)
  - tetap validasi truck hidup lalu update snapshot
  - alasan: order edit flow masih bergantung ke truck runtime

### Order / Historical Reads

- [GetOrderUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/GetOrderUseCase.ts)
  - tidak perlu include `Truck`
  - alasan: read utama sudah memakai `TruckId`, `truckSize`, `truckMaxLoadTon` dari order

- [ListOrdersUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/ListOrdersUseCase.ts)
  - tidak perlu include `Truck`
  - alasan: list order juga sudah memakai snapshot di order

- [ScanQrOrderUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/qr/ScanQrOrderUseCase.ts)
  - tidak perlu include `Truck`
  - alasan: flow scan cukup memakai `TruckId` dan data order historis

### Dropdown / Truck Reads

- [ListTrucksDropdownUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/dropdown/ListTrucksDropdownUseCase.ts)
  - tetap active-only
  - alasan: dropdown operasional tidak boleh menampilkan truck deleted

## Error Message

Error key yang dipakai:

- `TruckStillAssignedToOrders`
- `TruckDeletedConfigRestoreInstead`

Contoh message:

- `This truck is still assigned to active delivery order(s) and cannot be deleted.`
- `A deleted truck with this configuration already exists. Please restore it instead.`

## Test Coverage Status

Integration test utama `Truck` sudah ditambahkan di:

- [truck.test.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/tests/integration/usecases/truck/truck.test.ts)

Coverage yang sudah ada:

- create truck
- duplicate create:
  - active duplicate
  - deleted duplicate -> suggest restore
- update truck
- duplicate update:
  - active duplicate
  - deleted duplicate -> suggest restore
- single soft-delete truck
- single soft-delete blocked by active delivery order
- single soft-delete allowed for delivered order
- single restore truck
- bulk soft-delete truck
- bulk soft-delete blocked by active delivery order
- bulk restore truck

Unit test untuk helper guard belum ditambahkan dan saat ini tidak wajib, karena business value utama sudah tercakup lewat integration test.

## Remaining Follow-Up

- review swagger / API error response truck jika nanti ingin dirapikan setelah seluruh master data soft-delete stabil
