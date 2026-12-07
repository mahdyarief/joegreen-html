# SO BSO Line Inspector

Helper manual untuk cek live BSO line di Business Central sebelum test SO staging

## Fungsi

- Input `BSO No` dan `BSO Line No`
- Ambil BSO line dari BC
- Call availability BC
- Tampilkan item, UOM, width, length, availability
- Untuk panel, hitung `1 PC = x M2`
- Jika requested qty diisi, tampilkan shortage dan payload suggestion

## Cara Pakai

```bash
node tools/navision/so-bso-line-inspector
```

Input:

```txt
BSO No: BSO-JGMPL25-00010
BSO Line No: 70000
Requested qty/PCS: 10
```

Requested qty boleh dikosongkan untuk hanya cek line, availability, dan konversi

## Env

Script membaca credential dari:

```txt
docs/navision/http/.env
```

Tidak perlu install package tambahan
