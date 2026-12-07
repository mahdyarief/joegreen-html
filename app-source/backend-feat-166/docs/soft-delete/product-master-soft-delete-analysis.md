# Soft-Delete Business Analysis: Product Master

## Analysis

`Product Master` adalah master data teknis yang masih dipakai langsung oleh flow runtime.

`Product Master` tidak hanya dipakai saat create/update order, tetapi juga masih muncul di:

- validasi product saat create/update order via [OrderValidationHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/helpers/OrderValidationHelper.ts)
- whitelist allowed product per project via [ListAllowedProductsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListAllowedProductsUseCase.ts) dan [UpdateAllowedProductsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UpdateAllowedProductsUseCase.ts)
- available products untuk order via [ListAvailableProductsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/ListAvailableProductsUseCase.ts)
- item generation setelah order confirm via [EnsureOrderItemsHaveItemUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/flow/EnsureOrderItemsHaveItemUseCase.ts)
- QR bundle scan via [ScanQrBundleUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/qr/ScanQrBundleUseCase.ts)
- order detail read via [GetOrderUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/GetOrderUseCase.ts)
- beberapa report/query product-based via [ProductContributionQueryHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/productContribution/ProductContributionQueryHelper.ts) dan [OrderVolumeTrendQueryHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/orderVolumeTrend/OrderVolumeTrendQueryHelper.ts)

Artinya, `Product Master` bukan sekadar referensi historis. Soft-delete yang terlalu longgar bisa memutus flow operasional, itemization, dan QR.

## Summary

- `Product Master` sebaiknya memakai `block-on-reference`
- blocker utama paling aman adalah `OrderItem`, `Item`, dan `ProjectAllowedProduct`
- soft-delete bebas terlalu berisiko karena beberapa flow masih join ke `ProductMaster` live
- unique `code` yang dimutasi saat delete sudah cukup untuk membebaskan reuse code
- restore perlu explicit conflict check untuk `code`
- dropdown/list operasional product tetap published/non-deleted only
- histori order relatif aman sebagian karena snapshot, tetapi belum sepenuhnya snapshot-only

## Important Relations

- `tb_project_allowed_product.ProductMasterId -> tb_product_master.id`
- `tb_order_item.ProductMasterId -> tb_product_master.id`
- `tb_item.ProductMasterId -> tb_product_master.id`
- `tb_qr_batch.ItemId -> tb_item.id -> tb_product_master.id`

Kesimpulan:

- `ProjectAllowedProduct` adalah runtime configuration
- `OrderItem` masih menyimpan `ProductMasterId` walau sudah ada snapshot product fields
- `Item` dan `QrBatch` membuat `Product Master` tetap relevan setelah order berjalan

## Unique Constraint Impact

`Product Master` punya unique field:

- `code`

Implikasinya:

- current soft-delete mutation pada `code` sudah tepat
- create product baru dengan code lama bisa dilakukan setelah row lama di-soft-delete
- restore bisa bentrok jika code asli sudah dipakai row aktif lain

## Decision

Keputusan current phase:

- block soft-delete jika product masih direferensikan `OrderItem`
- block soft-delete jika product masih direferensikan `Item`
- block soft-delete jika product masih direferensikan `ProjectAllowedProduct`
- bulk soft-delete juga fail-fast dengan rule yang sama
- restore single/bulk perlu explicit conflict check untuk `code`
- tidak perlu cascade business delete ke whitelist project atau item
- flow order/product selection tetap hanya membaca product `PUBLISHED` dan non-deleted
- get/list admin tetap support `deletedScope`

## Why Block-On-Reference Is Preferred

Untuk `Product Master`, model bisnis saat ini lebih cocok ke `block-on-reference` daripada soft-delete bebas.

Alasannya:

- `Product Master` adalah source of truth teknis untuk whitelist, order validation, item generation, dan QR
- `OrderItem` memang menyimpan snapshot, tetapi beberapa read/runtime flow masih join ke `ProductMaster` live
- `Item` dan `QrBatch` tidak punya snapshot penuh pengganti `ProductMaster`
- soft-delete bebas akan memaksa defensive handling di lebih banyak flow
- block lebih aman dan lebih production-friendly untuk phase awal

## Current Implementation

Yang sudah masuk:

- `tb_product_master` sudah `paranoid: true`
- single delete sudah memutasi unique `code`
- bulk delete sudah memutasi unique `code`
- single delete sudah diblok jika product masih dipakai `OrderItem`
- single delete sudah diblok jika product masih dipakai `Item`
- single delete sudah diblok jika product masih dipakai `ProjectAllowedProduct`
- bulk delete sudah diblok dengan rule yang sama
- get/list product master sudah support `deletedScope`
- create/update order hanya menerima product `PUBLISHED` dan non-deleted
- list allowed / available products hanya membaca product `PUBLISHED` dan non-deleted

Yang belum masuk:

- restore conflict check untuk `code`
- bulk restore conflict check untuk `code`
- final decision apakah dashboard/report harus ikut hide deleted product

## Audit Summary

### Product Master UseCases

- [CreateProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/CreateProductMasterUseCase.ts)
  - create masih teknis
  - code di-generate saat create

- [UpdateProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/UpdateProductMasterUseCase.ts)
  - update masih teknis
  - belum ada pre-check conflict code yang eksplisit

- [SoftDeleteProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/SoftDeleteProductMasterUseCase.ts)
  - sekarang pakai guard bisnis sebelum delete
  - block by `OrderItem`
  - block by `Item`
  - block by `ProjectAllowedProduct`

- [BulkSoftDeleteProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/BulkSoftDeleteProductMasterUseCase.ts)
  - sekarang pakai guard bisnis sebelum bulk delete
  - fail-fast jika ada product yang masih dipakai downstream reference

- [RestoreProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/RestoreProductMasterUseCase.ts)
  - saat ini restore masih teknis
  - belum ada pre-check conflict code

- [BulkRestoreProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/BulkRestoreProductMasterUseCase.ts)
  - saat ini bulk restore masih teknis
  - belum ada pre-check batch conflict code

- [ProductMasterDeleteGuardHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/helpers/ProductMasterDeleteGuardHelper.ts)
  - helper guard sudah memblok delete untuk `OrderItem`, `Item`, dan `ProjectAllowedProduct`
  - bulk guard juga sudah fail-fast
  - alasan: menjaga flow order, item, QR, dan whitelist project tetap konsisten

### Order Runtime

- [OrderValidationHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/helpers/OrderValidationHelper.ts)
  - `validateProductsWithAllowed()` hanya menerima product `PUBLISHED`, allowed, dan non-deleted
  - ini membuat product soft-deleted langsung invalid untuk create/update order

- [CreateOrderUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/CreateOrderUseCase.ts)
  - order create masih bergantung ke product runtime
  - order item menyimpan snapshot product fields

- [UpdateOrderUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/UpdateOrderUseCase.ts)
  - order update juga masih bergantung ke product runtime

- [GetOrderUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/GetOrderUseCase.ts)
  - masih include `ProductMaster` live untuk item detail
  - untuk current phase masih aman karena delete product diblok jika masih ada `OrderItem`
  - alasan: walau historical read belum sepenuhnya snapshot-only, blocker `OrderItem` menjaga join ini tetap stabil

### Project Whitelist

- [ListAllowedProductsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListAllowedProductsUseCase.ts)
  - hanya membaca product `PUBLISHED` dan non-deleted
  - tidak perlu perubahan tambahan karena product deleted memang harus hilang dari UI operasional

- [UpdateAllowedProductsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UpdateAllowedProductsUseCase.ts)
  - add whitelist hanya menerima product `PUBLISHED` dan non-deleted
  - tetap aman karena `ProjectAllowedProduct` juga menjadi blocker delete

- [UpdateAllowedProductSelfCollectionUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UpdateAllowedProductSelfCollectionUseCase.ts)
  - masih include `ProjectAllowedProduct -> ProductMaster`
  - tidak perlu `paranoid: false`
  - alasan: kalau product masih ada di whitelist, delete sudah diblok oleh `ProjectAllowedProduct`

- [GetProjectUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/GetProjectUseCase.ts)
  - hanya menghitung `allowedProductCount`
  - tidak perlu perubahan tambahan
  - alasan: count tetap stabil karena whitelist product menjadi blocker delete

- [ListProjectsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListProjectsUseCase.ts)
  - hanya menghitung `allowedProductCount`
  - tidak perlu perubahan tambahan
  - alasan: project tidak akan kehilangan allowed product aktif akibat soft-delete product yang lolos

- [ListAvailableProductsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/ListAvailableProductsUseCase.ts)
  - hanya membaca product yang allowed, `PUBLISHED`, dan non-deleted
  - ini sudah sesuai untuk UI operasional

### Item / QR Runtime

- [EnsureOrderItemsHaveItemUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/flow/EnsureOrderItemsHaveItemUseCase.ts)
  - masih load `ProductMaster` live untuk panel item creation
  - product deleted atau non-published bisa memutus item generation

- [GetItemUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/item/GetItemUseCase.ts)
  - masih include `Item -> ProductMaster`
  - tidak perlu perubahan tambahan
  - alasan: delete product diblok jika masih ada `Item`

- [ListItemsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/item/ListItemsUseCase.ts)
  - masih include `Item -> ProductMaster` dengan `required: true`
  - tidak perlu perubahan tambahan
  - alasan: blocker `Item` menjaga list item tetap aman

- [ScanQrBundleUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/qr/ScanQrBundleUseCase.ts)
  - masih join `Item -> ProductMaster`
  - tidak perlu perubahan tambahan
  - alasan: kalau QR masih ada, berarti `Item` masih ada, dan `Item` sudah menjadi blocker delete

- [GetQrBatchUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/qrBatch/GetQrBatchUseCase.ts)
  - masih join `QrBatch -> Item -> ProductMaster`
  - tidak perlu perubahan tambahan
  - alasan: delete product diblok jika masih ada `Item`

- [ListQrBatchesUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/qrBatch/ListQrBatchesUseCase.ts)
  - masih join `QrBatch -> Item -> ProductMaster`
  - tidak perlu perubahan tambahan
  - alasan: blocker `Item` menjaga join tetap stabil

### Reporting

- [ProductContributionQueryHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/productContribution/ProductContributionQueryHelper.ts)
  - query berbasis `OrderItem`
  - beberapa report turunan masih join ke `tb_product_master`
  - untuk current phase belum diubah
  - alasan: blocker `OrderItem` membuat product yang sudah masuk transaksi tetap tidak bisa di-delete

- [GetProductContributionSummaryUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/productContribution/GetProductContributionSummaryUseCase.ts)
  - masih join `tb_product_master`
  - tidak diubah dulu
  - alasan: keputusan hide deleted product dari dashboard belum difinalkan

- [GetProductContributionTopProductsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/productContribution/GetProductContributionTopProductsUseCase.ts)
  - masih join `tb_product_master`
  - tidak diubah dulu
  - alasan: keputusan hide deleted product dari dashboard belum difinalkan

- [OrderVolumeTrendQueryHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/reports/orderVolumeTrend/OrderVolumeTrendQueryHelper.ts)
  - filter product dilakukan dari `OrderItem.ProductMasterId`
  - report tetap sensitif terhadap lifecycle product master
  - untuk current phase belum perlu perubahan karena blocker `OrderItem` sudah menjaga stabilitas data

## Dashboard Note

Untuk dashboard/report product-based, keputusan final belum diubah.

Posisi current phase:

- UI operasional harus hide product deleted
- dashboard/report belum dipaksa hide product deleted
- alasannya: perubahan dashboard akan mengubah makna historical report dan perlu keputusan bisnis terpisah

Selama blocker `OrderItem` tetap dipakai:

- product yang sudah pernah masuk transaksi tidak akan hilang dari dashboard hanya karena soft-delete
- angka dashboard tetap stabil
- refactor report ke active-only bisa ditunda sampai ada keputusan bisnis yang eksplisit

## Business Risk

Jika `Product Master` boleh di-soft-delete bebas:

- create/update order tidak bisa lagi memakai product tersebut
- whitelist project bisa menyisakan orphan config yang menunjuk row deleted
- item generation setelah order confirm bisa gagal
- QR bundle scan berpotensi rusak karena masih butuh `ProductMaster` live
- order detail bisa berubah/berkurang datanya karena include `ProductMaster` default paranoid
- restore/create conflict `code` akan makin sering jadi edge case

## Error Direction

Kalau blocker delete diterapkan, arah message yang masuk akal:

- `ProductMasterStillAssignedToOrderItems`
- `ProductMasterStillAssignedToItems`
- `ProductMasterStillAssignedToProjects`

Contoh:

- `This product is still assigned to order item(s) and cannot be deleted.`
- `This product is still assigned to item(s) and cannot be deleted.`
- `This product is still assigned to project allowed product(s) and cannot be deleted.`

Kalau restore conflict diterapkan:

- `ProductMasterCodeAlreadyExists`

Contoh:

- `An active product with this code already exists.`

## File Summary

- [ProductMasterModel.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/models/ProductMasterModel.ts)
- [CreateProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/CreateProductMasterUseCase.ts)
- [UpdateProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/UpdateProductMasterUseCase.ts)
- [SoftDeleteProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/SoftDeleteProductMasterUseCase.ts)
- [BulkSoftDeleteProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/BulkSoftDeleteProductMasterUseCase.ts)
- [RestoreProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/RestoreProductMasterUseCase.ts)
- [BulkRestoreProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/BulkRestoreProductMasterUseCase.ts)
- [GetProductMasterUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/GetProductMasterUseCase.ts)
- [ListProductMastersUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/productMaster/ListProductMastersUseCase.ts)
- [OrderValidationHelper.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/helpers/OrderValidationHelper.ts)
- [ListAllowedProductsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/ListAllowedProductsUseCase.ts)
- [UpdateAllowedProductsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/project/UpdateAllowedProductsUseCase.ts)
- [ListAvailableProductsUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/ListAvailableProductsUseCase.ts)
- [EnsureOrderItemsHaveItemUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/order/flow/EnsureOrderItemsHaveItemUseCase.ts)
- [ScanQrBundleUseCase.ts](/D:/Work/Nusantech/JoeGreen/QR/backend-126-soft-delete-master-data/src/usecases/qr/ScanQrBundleUseCase.ts)

## To Do

1. Tambahkan restore conflict check `code`
2. Tambahkan bulk restore conflict check `code`
3. Finalkan keputusan dashboard/report:
   - tetap tampilkan historical product walau master di-delete
   - atau hide product deleted dari dashboard/report
