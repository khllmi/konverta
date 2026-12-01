# Konverta

Kumpulan alat PDF, dokumen, dan gambar yang berjalan **sepenuhnya di browser**. File tidak pernah diunggah ke server.

## Fitur (19 alat)

**PDF:** Gabung, Pisah, Hapus Halaman, Putar, Kompres, Tanda Tangan, Kunci dengan Kata Sandi, Watermark, Nomor Halaman, PDF ke JPG/PNG, Gambar ke PDF, PDF ke Teks
**Dokumen:** Word ke PDF, Word ke Teks, Word ke HTML, Teks ke PDF
**Gambar:** Konversi Format (JPG/PNG/WEBP), Ubah Ukuran, Kompres

## Struktur

```
index.html      halaman utama
style.css       tampilan (mode terang & gelap otomatis)
favicon.svg
.nojekyll       agar GitHub Pages tidak memproses situs dengan Jekyll
js/lib.js       pemuat pustaka CDN + fungsi bantu
js/tools.js     daftar alat & logika setiap alat
js/app.js       antarmuka, perutean (#id-alat)
```

Tidak perlu build atau `npm install`. Pustaka (pdf-lib, PDF.js, jsPDF, Mammoth, html2pdf.js, JSZip) dimuat dari CDN **hanya saat alatnya dipakai**.

## Deploy ke GitHub Pages

1. Buat repositori baru di GitHub, misalnya `konverta`.
2. Unggah semua isi folder ini ke root repositori (termasuk file `.nojekyll`):
   ```bash
   git init
   git add .
   git commit -m "Konverta"
   git branch -M main
   git remote add origin https://github.com/USERNAME/konverta.git
   git push -u origin main
   ```
3. Di repositori: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, pilih branch `main` dan folder `/ (root)`, lalu **Save**.
4. Tunggu 1–2 menit. Situs aktif di `https://USERNAME.github.io/konverta/`.

Agar alamatnya `https://USERNAME.github.io/` (tanpa nama repo), beri nama repositori `USERNAME.github.io`.

Semua path di proyek ini relatif, jadi berjalan baik di subfolder repo maupun domain kustom.

## Menjalankan secara lokal

Buka lewat server lokal (bukan klik dua kali file), misalnya:

```bash
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

## Menambah alat baru

Tambahkan objek ke array `TOOLS` di `js/tools.js`:

```js
{
  id: 'alat-saya', cat: 'pdf', icon: 'doc', name: 'Alat Saya',
  desc: 'Penjelasan singkat.',
  accept: ACC.pdf, match: isPdf, libs: ['pdflib'],
  fields: [{ id: 'x', type: 'text', label: 'Opsi', value: '' }],
  async run(files, opts, ctx) {
    ctx.progress('Memproses…', 0.5);
    return [{ name: 'hasil.pdf', blob: new Blob([...]) }];
  }
}
```


## Catatan

- **Kompres PDF** mengubah halaman menjadi gambar, sehingga teks tidak bisa diseleksi lagi (paling efektif untuk hasil pindaian).
- **Kunci PDF** memakai `@cantoo/pdf-lib` untuk enkripsi; bila gagal dimuat, otomatis beralih ke jsPDF (halaman disimpan sebagai gambar).
- **Word ke PDF** mempertahankan teks, judul, tabel, daftar, dan gambar; tata letak rumit disederhanakan.
- Watermark dan nomor halaman memakai huruf standar PDF (huruf Latin).
