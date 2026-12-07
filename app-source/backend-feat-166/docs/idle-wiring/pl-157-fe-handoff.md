# PL-157 FE Handoff - Project Order Edit Permission

## Summary

Backend menambah permission baru:

- `order.order.update_project`

Permission ini membuat external user bisa edit order milik user lain selama order tersebut ada di active project yang sama.

## API Contract

Tidak ada perubahan payload atau response contract.

FE tidak perlu ubah request body, query, atau response parsing.

## Button Visibility

Tetap gunakan field existing:

- `permissions.canEdit`

Jangan hardcode role seperti Customer Approver.

Jika user punya `order.order.update_project`, maka `permissions.canEdit` bisa bernilai `true` untuk order yang bukan dibuat oleh user tersebut.

## Available Products

Endpoint berikut sekarang bisa diakses oleh user dengan `order.order.update_project`:

- `GET /orders/available-products`

Ini dibutuhkan untuk membuka form edit order dan load product dropdown.

## Confirmed Order

Order dengan status `order_confirmed` tetap hanya bisa diedit jika:

- `isCustomerEditAllowed === true`

Permission baru ini tidak melonggarkan status lifecycle, hanya melonggarkan ownership dari own order menjadi active project.

## Forbidden Cases

User tetap tidak bisa edit jika:

- order beda active project
- order cancelled
- confirmed order belum dibuka lewat allow customer edit
- user tidak punya permission edit yang sesuai
