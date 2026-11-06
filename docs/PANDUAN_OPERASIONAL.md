# Panduan Operasional Pengurus Koperasi Desa Merah Putih (KDMP) Desa Gulun

Buku panduan praktis pengelolaan distribusi kuota gas LPG 3kg untuk pengurus, petugas kasir pangkalan, dan warga anggota KDMP Desa Gulun.

---

## 1. Akses Sistem: Mode Publik vs Mode Pengurus (Admin)

Aplikasi Web KDMP Desa Gulun dirancang dengan 2 tingkatan akses yang aman dan mudah:

| Halaman / Fitur | Pengunjung Umum / Warga | Pengurus / Admin Koperasi |
| :--- | :---: | :---: |
| **🏠 Beranda & Info Publik** | ✅ Terbuka (Tanpa Login) | ✅ Terbuka |
| **🛒 Pesan Produk** | ✅ Terbuka (Pesanan atas nama anggota) | ✅ Terbuka + Pengelolaan pesanan |
| **📈 Laporan Produk** | ✅ Terbuka (Rekap pembelian per produk) | ✅ Terbuka |
| **📊 Laporan Rekapitulasi** | ✅ Terbuka (Nomor HP Tersembunyi) | ✅ Terbuka + Lengkap No HP & Tombol CSV |
| **📋 Antrian Batch & Kasir** | ❌ Terkunci | ✅ Akses Penuh via PIN Admin |
| **👥 Master Anggota** | ❌ Terkunci | ✅ Akses Penuh via PIN Admin |
| **🛍️ Produk & Stok** | ❌ Terkunci | ✅ Akses Penuh via PIN Admin |
| **⚙️ Pengaturan, PIN & Impor Penjualan** | ❌ Terkunci | ✅ Akses Penuh via PIN Admin |

> **🔐 Cara Masuk Mode Admin**:
> 1. Klik tombol **`🔐 Login Admin`** di pojok kanan atas.
> 2. Masukkan PIN Admin (Default awal: **`123456`**).
> 3. Menu pengelolaan antrian, kasir, anggota, produk, dan setup akan otomatis muncul.
> 4. Sesi admin berlaku maksimal **8 jam**. Setelah kedaluwarsa, akses admin dihentikan dan aplikasi kembali ke beranda publik; login kembali diperlukan untuk melanjutkan.

Setiap menu memiliki alamat fragmen, misalnya `#tab-queue` untuk Antrian Batch. Alamat menu mengikuti pilihan navigasi, sehingga halaman dapat dimuat ulang atau dibagikan dengan menu yang sama terbuka. Menu admin tetap memerlukan sesi admin yang valid.

### Pengecualian Antrian LPG 3kg

1. Buka tab **Master Anggota** dan klik **`+ Pengecualian Antrian LPG 3kg`**.
2. Klik **`+ Tambah Data`**, pilih anggota, lalu isi alasan tidak membeli LPG 3kg dan simpan. Satu anggota hanya dapat memiliki satu catatan aktif.
3. Gunakan tombol **Edit** untuk mengubah anggota atau alasan, dan **Hapus** untuk menghapus pengecualian.
4. Gunakan **Copy Data WA** untuk menyalin daftar nomor, nama, alamat, dan alasan agar dapat ditempel pada WhatsApp.
5. Anggota dalam daftar dilewati saat pengurus membuat atau menggenerate ulang antrian. Tombol **Generate Ulang Antrian** hanya memproses batch terakhir: slot yang belum diambil dan belum memiliki catatan data MAP dapat berubah, sedangkan slot yang sudah diambil atau memiliki data MAP dipertahankan. Catatan waktu WA pada slot yang berubah akan dihapus. Tindakan ini meminta konfirmasi sebelum dijalankan.

---

## 2. Pengelolaan Produk Non-LPG

1. Buka tab **🛍️ Produk & Stok** sebagai admin dan tambahkan produk baru satu kali. Isi nama, kategori, tipe, satuan, dan harga jual default.
2. Pilih tipe **Barang** untuk produk fisik seperti telur, gas non-subsidi 5.5/12 kg, Minyak Kita 1/2 liter, atau beras SPHP. Gunakan **Catat Barang Masuk** setiap menerima stok dari pemasok; jumlah stok akan bertambah.
3. Pilih tipe **Layanan digital (tanpa stok)** untuk pulsa listrik, paket data, atau layanan lain. Layanan dapat dijual tanpa pencatatan barang masuk atau stok fisik.
4. Catat transaksi pada form **Catat Penjualan** dengan memilih produk tersimpan. Pilih jenis pembeli **Masyarakat umum** lalu isi nama manual, atau pilih **Anggota** lalu pilih anggota dari daftar. Untuk anggota, sistem menyimpan ID anggota dan snapshot nama sebagai dasar sistem poin mendatang; transaksi ini tidak memengaruhi kuota LPG. Harga dan waktu transaksi (default waktu saat ini) dapat disesuaikan sebelum disimpan.
5. Saat menerima barang, waktu pada form **Catat Barang Masuk** juga otomatis terisi waktu saat ini dan dapat diubah. Penjualan barang mengurangi stok otomatis dan sistem menolak penjualan jika stok tidak cukup.
6. Riwayat barang masuk dan penjualan terbaru dapat **diedit** atau **dihapus** oleh admin. Pilih **Sesuaikan stok otomatis** (default) agar stok ikut direkonsiliasi berdasarkan perubahan riwayat; sistem menolak penyesuaian yang membuat stok negatif. Pilih **Atur stok manual** jika stok akan diselaraskan terpisah; dalam pilihan ini perubahan riwayat tidak mengubah stok. Setelahnya, gunakan tombol **Atur Stok** pada produk barang di katalog untuk memasukkan jumlah stok fisik yang benar.
7. Produk yang memiliki stok atau riwayat transaksi tidak dapat dihapus; ubah statusnya menjadi **NONAKTIF** agar tidak muncul sebagai pilihan penjualan. Produk tanpa stok dan tanpa riwayat dapat dihapus.
8. Pada tab publik **🛒 Pesan Produk**, anggota dapat memesan produk yang diaktifkan admin. Untuk transparansi pembelian, tab **📈 Laporan Produk** menyediakan pemilih produk, jumlah pemesan dan transaksi, serta kuantitas yang dibeli per nama pemesan. Laporan hanya menghitung pesanan **Sudah diambil** atau **Selesai**; pesanan yang masih menunggu tidak dihitung. Nama pemesan ditampilkan, tetapi alamat dan keterangan pesanan tidak ditampilkan dalam laporan.

---

## 3. Siklus Distribusi Mingguan (Hari Jumat Sore)

Setiap bulan pangkalan menerima pasokan **100 tabung**, yang disalurkan dalam **4 siklus pengiriman (25 tabung setiap hari Jumat pukul 16:00 WIB)**:

```
MINGGU I   (Jumat Sore): Batch 1 -> 25 Anggota Prioritas 1–25
MINGGU II  (Jumat Sore): Batch 2 -> 25 Anggota Prioritas 26–50
MINGGU III (Jumat Sore): Batch 3 -> 25 Anggota Prioritas 51–75
MINGGU IV  (Jumat Sore): Batch 4 -> 25 Anggota Prioritas 76–100
------------------------------------------------------------------
Sisa 50 anggota yang belum dapat bulan ini otomatis menjadi antrian
prioritas Batch 1 & 2 di awal bulan berikutnya (Sistem Bergulir Adil).
```

---

## 4. Alur Kerja Pengurus Setiap Hari Jumat

### Langkah 1: Generate Antrian Berkeadilan
1. Buka Web App KDMP Desa Gulun di HP atau Laptop pengurus, lalu Login Admin.
2. Di tab **📋 Antrian Batch**, pilih batch Jumat berjalan (atau klik `+ Batch Baru` jika belum ada).
3. Klik tombol **`⚡ Generate Antrian (25 Tabung)`**.
4. Algoritma otomatis memilih 25 warga paling berhak:
   - Anggota yang bulan ini belum pernah membeli (0 tabung) diprioritaskan di nomor atas.
   - Anggota yang paling lama tidak membeli gas akan ditempatkan di nomor antrian awal.

---

### Langkah 2: Publikasi & Notifikasi WhatsApp (Massal & Personal)
Sistem menyediakan dua cara notifikasi ke warga:

1. **Pengumuman Grup WhatsApp Desa (Massal)**:
   - Klik tombol **`📢 Salin Teks WA`** di bagian atas tab antrian.
   - Periksa dan edit teks pada modal; pratinjau di samping akan berubah mengikuti edit.
   - Klik **Salin Teks**, lalu buka grup WhatsApp Warga Desa Gulun dan tempelkan (*paste*).
   - Pesan memuat daftar nama anggota, nomor urut, dan jadwal dengan hari yang sesuai tanggal batch; jam pengambilan tidak dicantumkan.
2. **Pengingat WhatsApp Personal ke Tiap Warga**:
   - Pada kartu antrian masing-masing warga, klik tombol hijau **`📱 WA`**.
   - Sistem akan langsung membuka aplikasi/web WhatsApp dengan draf pesan pengingat personal ramah warga (nama, nomor antrian, harga dinamis, dan hari/tanggal batch).
   - Waktu pengiriman akan dicatat otomatis (*timestamp*) dan muncul di kartu antrian sebagai bukti konfirmasi.
3. **Pengecekan Mandiri oleh Warga**:
   - Warga dapat langsung membuka link beranda publik, mengetikkan nama di kolom pencarian, atau memilih riwayat pengiriman per-Jumat pada dropdown filter batch.

---

### Langkah 3: Menangani Penyesuaian di Lapangan (Fleksibel)
Jika pada hari H terjadi situasi khusus:

- **Kasus A: Warga Ingin Mengambil Duluan (Tukar Jam)**
  - Klik tombol **`⇄ Tukar`** pada kartu antrian warga tersebut.
  - Pilih nomor antrian tujuan tukar. Posisi jam ambil bertukar tanpa mengganggu jatah kuota masing-masing.
- **Kasus B: Warga Berhalangan & Jatah Dialihkan / Dititipkan ke Tetangga**
  - Klik tombol **`✎ Ganti Orang`** pada kartu antrian.
  - Pilih nama anggota pengganti yang riil membeli dan masukkan catatan alasan.
  - **Keuntungan Sistem:** Riwayat beli akan dicatatkan pada **anggota pengganti**, sedangkan anggota awal tetap berstatus belum beli sehingga akan otomatis diprioritaskan di batch Jumat berikutnya!
- **Kasus C: Warga Tidak Hadir / Lewat Batas Waktu**
  - Klik tombol **`✕ Lewat`** untuk menandai status `BATAL_LEWAT` agar slot dapat diberikan ke anggota cadangan yang siap di pangkalan.
- **Pengaturan Massal Batch**
  - Klik **`⇄ Ganti Masal`**, lalu atur penerima, orang MAP, dan/atau status pengambilan per slot.
  - Setiap perubahan tersimpan otomatis. Perubahan status menjadi `SUDAH_DIAMBIL` akan mencatat transaksi TUNAI memakai harga aplikasi dan nama anggota penerima sebagai pengambil, lalu memperbarui stok serta kuota.
  - Untuk slot berstatus `SUDAH_DIAMBIL`, tombol **Batalkan Pengambilan** tersedia di bawah status. Setelah konfirmasi, transaksi terkait dihapus, status slot kembali `MENUNGGU`, dan stok batch serta rekap pembelian anggota dikoreksi.

---

### Langkah 4: Kasir Cepat 1-Klik & Penyerahan Gas
1. Saat warga tiba di lokasi pangkalan membawa tabung kosong:
2. Klik tombol hijau **`✓ Ambil & Bayar`** pada kartu nomor antriannya.
3. Pilih metode pembayaran: **TUNAI** (mengikuti harga resmi pada konfigurasi), **QRIS**, atau **TRANSFER**.
4. Masukkan nama pengambil fisik (jika diwakilkan keluarga).
5. Klik **`✓ Serahkan Gas & Selesai`**.
6. Stok batch otomatis berkurang, status kartu berubah menjadi hijau (*✓ Sudah Diambil*), dan kuota anggota terdata di sistem.

---

## 5. Monitoring & Laporan di Dashboard Transparansi

Pengurus, kepala desa, dan seluruh warga dapat memantau realisasi kuota secara langsung di tab **📊 Laporan Rekap**:
- **Statistik Kuota Bulanan**: Memantau berapa tabung yang sudah terealisasi dari kuota 100 tabung per bulan.
- Ringkasan anggota membedakan warga **Belum Dapat (Prioritas)** dari **Anggota Tidak Membeli** yang tercatat pada Pengecualian Antrian LPG 3kg.
- Statistik juga menampilkan jumlah **Anggota Tidak Aktif**; kolom Status Kuota menampilkan alasan keluar untuk anggota yang berstatus tidak aktif.
- Kolom **Total Kumulatif** selalu ditampilkan kepada admin; untuk pengunjung publik, kolom tetap mengikuti pilihan privasi di menu pengaturan.
- **Penyaringan Cepat**:
  - Filter `⏳ Belum Dapat Bulan Ini (Prioritas)` untuk melihat warga yang berhak atas alokasi berikutnya.
  - Filter `ℹ️ Tidak Membeli (Pengecualian Antrian)` untuk melihat anggota beserta alasan pengecualiannya.
  - Filter `✅ Sudah Dapat Bulan Ini` untuk audit penyaluran.
  - Pencarian berdasarkan nama, NIK, atau nomor RT/RW.
- **Unduh Laporan (Khusus Admin)**: Klik tombol **`📥 Download CSV`** untuk mengunduh rekapitulasi data penjualan ke format Excel/Spreadsheet untuk laporan resmi pengurus koperasi.
- **Copy Data WA (Khusus Admin)**: Klik tombol **`📋 Copy Data WA`** untuk menyalin daftar anggota yang membeli bulan ini (No, Nama, Alamat/RT-RW, jumlah pembelian, dan Total Kumulatif sesuai pengaturan tampilan) agar siap ditempel ke WhatsApp.

---

## 6. Keamanan & Pergantian PIN Admin

Untuk menjaga keamanan operasional pangkalan:
1. Buka tab **⚙️ Setup & PIN** (hanya terlihat saat login Admin).
2. Pada kartu **Keamanan & Autentikasi**, masukkan PIN Lama dan PIN Baru (minimal 4 digit).
3. Klik **`Simpan PIN Baru`**. PIN baru langsung tersimpan aman di database Spreadsheet.
4. Pada kartu **Backup & Restore Data JSON**, klik **`Unduh Backup JSON`** untuk menyimpan salinan sembilan sheet aplikasi. Nama file memuat nama koperasi, hari, dan tanggal backup.
5. Untuk pemulihan, pilih file backup JSON lalu klik **`Restore dari JSON`**. Pastikan file benar: restore mengganti isi sembilan sheet aplikasi (anggota, batch, antrian, pengecualian antrian LPG, transaksi LPG, produk, barang masuk, transaksi produk, pengaturan) dan meminta konfirmasi; sheet lain tidak diubah. Backup versi sebelumnya tanpa sheet pengecualian tetap dapat dipulihkan.

---

## 7. Prosedur Pergantian Bulan Baru (Reset Siklus Kuota)

Pada awal bulan baru (setiap tanggal 1):
1. Buka tab **⚙️ Setup & PIN**.
2. Klik tombol **`🔄 Reset Kuota untuk Bulan Baru`**.
3. Sistem akan mereset kolom `total_beli_bulan_ini` menjadi 0 untuk seluruh anggota, sementara `total_beli_kumulatif` tetap tersimpan aman. Siklus 100 tabung baru siap bergulir secara adil!

---

## 8. Impor Penjualan Historis dari JSON

Gunakan fitur ini untuk memasukkan rekap bulanan dari file seperti `09-2026.json`:

1. Login Admin, buka tab **⚙️ Setup & PIN**, lalu pilih file JSON pada bagian **Impor Rekap Penjualan dari JSON**.
2. Klik **Tinjau File JSON**. Sistem memeriksa format, jumlah tabung, periode nama file `MM-YYYY.json`, dan mencocokkan pelanggan melalui NIK lengkap yang sama persis atau nama unik yang dinormalisasi.
3. Periksa ringkasan `gross`, `modal`, `profit`, jumlah tabung, pelanggan yang cocok, nama ambigu/tidak cocok, dan transaksi yang sudah pernah diimpor.
4. Untuk pelanggan ambigu atau tidak cocok, pilih anggota yang benar secara manual. Biarkan pilihan kosong untuk melewati pelanggan tersebut.
5. Masukkan atau periksa harga historis per tabung. Sistem mengusulkan `gross / sold` hanya bila hasilnya bilangan bulat; harga wajib dikonfirmasi sebelum impor.
6. Klik **Impor Transaksi Terpilih** dan setujui konfirmasi. Hasil menampilkan transaksi/tabung yang masuk, total nilai, duplikat yang dilewati, dan pelanggan yang perlu ditinjau.

ID transaksi dibentuk secara deterministik dari periode dan `customerReportId`, sehingga file yang sama aman diproses ulang tanpa menggandakan transaksi atau statistik. Impor historis mencatat `id_antrian` dan `id_batch` kosong, metode bayar `IMPOR_HISTORIS`, serta petugas `IMPOR JSON`; impor tidak membuat antrian, batch, atau mengurangi stok. Riwayat kumulatif dan tanggal pembelian anggota diperbarui untuk transaksi yang baru ditambahkan. Kuota bulan berjalan hanya bertambah jika tanggal transaksi memang berada pada bulan berjalan.

JSON yang rusak, nilai tabung tidak valid, tanggal ISO tidak nyata, atau total kuantitas baris yang berbeda dari `summaryReport.sold` akan ditolak sebelum penulisan. File yang diperlukan harus dipilih dari perangkat admin; Web App tidak membaca folder `data_penjualan` di server lokal proyek.
