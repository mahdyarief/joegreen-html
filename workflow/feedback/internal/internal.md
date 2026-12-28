# Feedback Internal · Panel Types

- Gunakan **Product Prefix** sebagai acuan pencarian item di Business Central. Contohnya, pencarian `PX` di aplikasi mencari Item No. yang diawali **Standard Prefix** `PS` atau **Custom Prefix** `PC`.
- Gunakan **Description** sebagai nama yang tampil di Product Master untuk tipe panel tersebut.
- Gabungkan pengaturan **Concrete Density** ke halaman **Panel Types**. Admin bisa melihat dan mengubah **Dry Weight (kg/m²)** dan **Density (kg/m³)** per tipe. Dry Weight mengikuti satuan luas yang sudah dipakai sistem.

## Wire Types

- Gunakan **Wired, Wire Code** untuk ekor kode seperti `F30` dan `F45`.
- Gunakan **Non Wire, Fixed Tail** untuk ekor kode tetap seperti `N00` dan `N0V`.

## Standard lengths

- Pindahkan **Standard lengths (mm)** ke Panel Types. Panjang yang terdaftar memakai Standard Prefix. Panjang lainnya memakai Custom Prefix.
- Hapus editor BC Mapping. Impor memakai katalog Panel Types dan Wire Types serta aturan bawaan yang mengenali kode BC lama.

## Tampilan Panel Types

- Tampilkan ringkasan Standard lengths dan Planning defaults berdampingan.
- Hapus **Panel Types guide** dari halaman konfigurasi.
