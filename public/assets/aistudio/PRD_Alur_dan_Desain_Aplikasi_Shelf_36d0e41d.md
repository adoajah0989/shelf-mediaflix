# PRD: Alur dan Desain Aplikasi Shelf

Disusun 25 Desember 2026 dari pembacaan kode Shelf-nu/shelf.nu. Ini PRD rekayasa balik, bukan dokumen resmi Shelf. Tujuan produk dan rincian alur sebagian merupakan tafsiran, jadi cocokkan dengan aplikasi yang berjalan.

## 1. Ringkasan produk

Shelf adalah aplikasi web pelacakan aset dan peminjaman peralatan. Ia menjawab empat pertanyaan: barang apa yang dimiliki, di mana lokasinya, siapa yang memegang, dan kapan dipakai.

**Pengguna sasaran:** tim yang berbagi peralatan, misalnya IT, produksi, sekolah, dan operasional.

**Di luar cakupan:** purchase order, penerimaan dari supplier, dan akuntansi. Stok kuantitas tersedia, tetapi Shelf bukan sistem gudang penuh.

## 2. Peran dan hak akses

Setiap data berada dalam satu **workspace**. Satu orang bisa menjadi anggota beberapa workspace dengan peran berbeda.

| Peran | Wewenang utama |
| --- | --- |
| Owner | Semua hal, termasuk tagihan, add-on, SSO, dan pemindahan kepemilikan. Satu per workspace. |
| Administrator | Mengelola katalog, pengaturan, tim, semua booking dan serah terima. |
| Manager | Mengurus booking, serah terima, dan audit semua orang. Ubah aset hanya jika diizinkan Owner; tidak bisa menghapus aset. |
| Self service | Membuat booking dan mengambil barang untuk dirinya sendiri. |
| Base | Mengajukan booking untuk dirinya; tidak bisa memegang serah terima. |

Ada juga anggota tanpa akun (non-registered member) untuk mencatat pemegang barang yang tidak perlu login.

## 3. Model data inti

| Objek | Fungsi |
| --- | --- |
| Asset | Barang satuan (individual) atau stok berjumlah (quantity tracked). |
| Kit | Kumpulan aset yang dipinjam sebagai satu paket. |
| Category, Tag | Pengelompokan dan pencarian. |
| Location | Tempat penyimpanan. |
| Custom field | Kolom tambahan: teks, pilihan, ya/tidak, tanggal, teks panjang, nominal, angka. |
| Asset model | Cetakan untuk aset sejenis. |
| QR / barcode | Identitas fisik yang membuka data aset saat dipindai. |
| Custody | Catatan siapa yang memegang aset. |
| Booking | Peminjaman terjadwal dengan waktu mulai dan selesai. |
| Audit | Pemeriksaan fisik dengan pemindaian. |

Stok berjumlah dicatat lewat jenis pergerakan: stok awal, restock, keluar, kembali, pindah, penyesuaian, hilang, rusak, dan habis pakai.

## 4. Arsitektur informasi

| Menu | Isi |
| --- | --- |
| Home | Ringkasan workspace. |
| Assets, Kits | Daftar, detail, tambah, ubah, impor, ekspor. |
| Categories, Tags, Locations | Data induk. |
| Audits | Daftar dan pelaksanaan audit. |
| Bookings | Daftar booking dan kalender. |
| Reminders, Issues, Reports | Pengingat, laporan masalah, dan laporan data. |
| Team | Pengguna, undangan, anggota tanpa akun. |
| Workspace settings | Umum, booking, custom field, asset model. |
| QR Scanner | Pindai dari kamera HP. |

## 5. Alur utama

### 5.1 Daftar dan masuk

1. Pengguna mendaftar, atau menerima undangan.
2. Verifikasi dengan kode OTP email. Login juga bisa memakai password; SSO tersedia bila dikonfigurasi.
3. Profil dan workspace dibuat, lalu pengguna menyelesaikan onboarding.
4. Aplikasi membuka workspace terpilih.

Jika akun belum dikonfirmasi, pengguna diarahkan ke halaman OTP.

### 5.2 Menambah aset

1. Buka Assets, pilih tambah, atau impor CSV untuk data banyak.
2. Isi nama, lalu kategori, lokasi, tag, foto, dan custom field bila perlu.
3. Simpan. Aset berstatus tersedia dan memiliki QR.
4. Cetak label dan tempel pada barang.

### 5.3 Serah terima (custody)

1. Buka detail aset atau kit.
2. Pilih serahkan, lalu tentukan pemegang.
3. Status berubah dari Available menjadi In custody dan tercatat di riwayat.
4. Saat dikembalikan, lepaskan custody sehingga status kembali Available.

### 5.4 Booking

| Status | Arti | Langkah berikutnya |
| --- | --- | --- |
| Draft | Sedang disusun | Reserve atau batalkan |
| Reserved | Jadwal dikunci | Check out |
| Ongoing | Barang sedang dipakai | Check in, bisa sebagian |
| Overdue | Lewat batas kembali | Check in |
| Complete | Sudah kembali | Arsipkan |
| Archived | Disimpan sebagai riwayat | Selesai |
| Cancelled | Dibatalkan | Selesai |

1. Buat booking: nama, waktu, dan penanggung jawab.
2. Pilih aset atau kit, lewat daftar atau pemindaian.
3. Reserve. Sistem memeriksa bentrok jadwal; permintaan tertentu memerlukan persetujuan.
4. Check out saat barang diambil.
5. Check in saat kembali. Booking selesai setelah semua barang kembali.

Booking juga bisa diperpanjang atau diduplikasi.

### 5.5 Audit

1. Buat audit dan tentukan cakupan aset serta petugas.
2. Audit bergerak dari Pending ke Active saat dikerjakan.
3. Petugas memindai barang. Tiap barang bertanda Pending, Found, Missing, atau Unexpected.
4. Tambahkan catatan, lalu selesaikan (Completed). Audit dapat dibatalkan atau diarsipkan.

### 5.6 Pindai QR

Pindai label, aplikasi membuka data barang, lalu pengguna menjalankan aksi sesuai peran, misalnya melihat detail atau melaporkan masalah.

## 6. Desain antarmuka

### 6.1 Token visual

| Elemen | Nilai |
| --- | --- |
| Font | Inter |
| Warna utama | Oranye #EF6820 |
| Netral | Skala abu-abu |
| Styling | Tailwind CSS |
| Ikon | Lucide tersedia di dependensi |

### 6.2 Pola halaman (tafsiran, periksa di aplikasi)

- Sidebar navigasi di desktop yang bisa disembunyikan di layar kecil.
- Halaman daftar: judul, pencarian dan filter, tabel, lalu aksi massal.
- Halaman detail: status di atas, tab (ringkasan, aktivitas, booking, pengingat), dan menu aksi.
- Aksi singkat seperti serah terima memakai dialog.
- Status ditampilkan sebagai badge berwarna beserta teks.

## 7. Kebutuhan fungsional

| ID | Kebutuhan | Kriteria terima |
| --- | --- | --- |
| F1 | Kelola aset | Tambah, ubah, cari, filter, impor, dan ekspor berjalan sesuai peran. |
| F2 | Label QR | Pemindaian membuka aset yang benar. |
| F3 | Serah terima | Status dan pemegang berubah serta tercatat. |
| F4 | Booking | Jadwal bentrok untuk aset satuan ditolak. |
| F5 | Check in sebagian | Sisa barang tetap tercatat belum kembali. |
| F6 | Audit | Hasil membedakan ditemukan, hilang, dan tak terduga. |
| F7 | Hak akses | Aksi terlarang ditolak di server, bukan hanya disembunyikan. |
| F8 | Riwayat | Perubahan penting muncul di aktivitas. |

Kriteria di atas adalah usulan untuk pengujian, bukan hasil uji.

## 8. Kebutuhan non-fungsional dan teknis

| Area | Ketentuan |
| --- | --- |
| Tumpukan | React Router, Hono, TypeScript, Prisma |
| Data dan login | PostgreSQL, Supabase Auth dan Storage |
| Email | SMTP |
| Perangkat | Browser desktop dan HP; kamera butuh HTTPS |
| Keamanan | Data terpisah per workspace; secret hanya di server |
| Operasional | Backup database, update berkala, pemantauan error |
| Lisensi | AGPL-3.0 untuk kode web app |

## 9. Hal yang perlu diputuskan untuk versi Anda

- Fitur mana yang dipakai pada tahap pertama.
- Apakah perlu bahasa Indonesia; saat ini teks Inggris tertulis di kode.
- Siapa mendapat peran apa.
- Penyedia email dan tempat hosting.
