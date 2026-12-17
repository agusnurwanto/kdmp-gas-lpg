# Sistem Distribusi Gas LPG KDMP Desa Gulun

Aplikasi Google Apps Script untuk mengelola anggota, jadwal pasokan LPG, antrian distribusi, transaksi penjualan, laporan, dan integrasi AI melalui MCP Server. Dokumen ini menjelaskan fitur yang tersedia pada kode di repository; beberapa batasan implementasi dicatat agar tidak disalahartikan sebagai jaminan sistem.

---

## 1. Ringkasan Kebutuhan & Parameter Operasional

- **Organisasi**: Koperasi Desa Merah Putih (KDMP) Desa Gulun, Kec. Maospati, Kab. Magetan
- **Total Anggota**: ± 150 Orang
- **Alokasi Pasokan Gas**: 100 Tabung per Bulan
- **Contoh jadwal operasional**: 25 tabung setiap Jumat sore (empat batch per bulan); jumlah aktual dapat disesuaikan.
- **Alur distribusi**: Kuota dan jadwal dapat disesuaikan. Nilai default yang digunakan sistem adalah 25 tabung per batch, dengan pemilihan anggota berdasarkan total pembelian bulanan terendah lalu total pembelian kumulatif terendah. Jika kedua nilai tersebut sama, sistem FIFO mendahulukan waktu masuk antrian paling awal, lalu nomor antrian terkecil, waktu pengambilan paling awal, dan ID anggota.
  1. Pengurus membuat batch dan menjalankan **Generate Antrian** sesuai kuota batch.
  2. Sebelum generate, sistem menampilkan filter dan jumlah kandidat untuk dikonfirmasi admin. Jika kandidat baru tidak mencukupi, modal menampilkan seluruh anggota yang tersedia sebagai cadangan sesuai urutan prioritas fairness, termasuk batch/nomor antrian asal, waktu masuk antrian, dan waktu pengambilan terakhir; kolom penanda menunjukkan anggota yang benar-benar dipakai untuk mengisi kuota. Anggota aktif yang tercatat pada pengecualian manual dilewati. Penerima berstatus **Menunggu** / **Sudah diambil** di batch lain diprioritaskan di belakang anggota yang belum mendapat giliran. Penerima yang masih **Menunggu** tidak dipilih kembali pada batch baru; jika kandidat baru kurang, cadangan dipilih menurut urutan fairness dari penerima batch sebelumnya yang sudah mengambil gas. Anggota asli yang digantikan dan penerima dengan status lain tidak memengaruhi filter riwayat. Jika jumlah anggota yang memenuhi aturan tetap kurang dari kuota, sistem membuat antrian sebanyak kandidat yang tersedia. Admin dapat menggenerate ulang batch terakhir; antrian yang sudah diambil atau memiliki catatan data MAP dipertahankan.
  3. Transaksi pengambilan memperbarui stok batch serta riwayat pembelian anggota.
- **Beranda dan laporan**: Menampilkan ringkasan distribusi, batch, pencarian antrian, dan laporan anggota.
- **WhatsApp**: Membuat draf pesan personal untuk dibuka di WhatsApp serta menyalin teks pengumuman grup dengan kuota sesuai jumlah stok batch yang dipilih. Aplikasi tidak mengirim pesan WhatsApp secara otomatis; pencatatan waktu adalah log tindakan dari aplikasi, bukan konfirmasi bahwa pesan terkirim.
- **Penyesuaian lapangan**: Menukar urutan, mengganti penerima, menandai antrian batal/lewat, serta mencatat pengambilan dan pembayaran.
- **Produk non-LPG**: Admin dapat menyimpan katalog produk yang dipakai berulang (misalnya telur, gas non-subsidi 5.5/12 kg, Minyak Kita 1/2 liter, beras SPHP), mencatat barang masuk dan penjualan, serta menjual layanan seperti pulsa listrik/paket data tanpa stok fisik. Penjualan dapat dicatat atas nama anggota (ID dan snapshot nama disimpan untuk dasar poin) atau masyarakat umum. Admin dapat mengaktifkan pemesanan publik untuk produk tertentu dan menetapkan jumlah maksimum per anggota. Pesanan publik menyimpan snapshot nama/alamat, cara pengambilan, keterangan, serta status. Saat admin mengonfirmasi status **Sudah diambil**, harga dan metode pembayaran dikonfirmasi sebelum transaksi penjualan dicatat dan stok barang dikurangi. Admin dapat mengubah jumlah pesanan setelah diambil; sistem merekonsiliasi transaksi dan stok secara otomatis. Status **Selesai** disembunyikan dari daftar utama dan dapat ditampilkan kembali dengan filter admin. Menu publik **Laporan Produk** menyediakan rekap berdasarkan produk terpilih, dengan jumlah pemesan, transaksi, dan kuantitas yang sudah dibeli per pemesan; pesanan yang masih berstatus **Pesan** tidak dihitung.
- **Pengaturan**: Data koperasi, harga, kuota, logo, dan PIN admin dikelola melalui aplikasi/database.
- **Integrasi AI Agent (MCP Server)**: MCP Server TypeScript/Node.js dan Python menyediakan tools untuk pemantauan dan operasi sistem.
- **Basis Teknologi**:
  - **Database**: Google Spreadsheet
  - **Frontend & Backend**: Google Apps Script (GAS) Web App (HTML Service, Modern CSS, Vanilla JS SPA)
  - **AI Integration**: Model Context Protocol (MCP) Server (Node.js/TypeScript & Python FastMCP)

---

## 2. Struktur Database (Google Spreadsheet)

Database menggunakan satu file Google Spreadsheet dengan 10 lembar kerja (Sheets):

```
Google Spreadsheet Database: [KDMP_Desa_Gulun_Gas_LPG]
 ├── ANGGOTA (Data master anggota & riwayat akumulasi)
 ├── BATCH_PENGIRIMAN (Data pengiriman 25 tabung tiap Jumat)
 ├── ANTRIAN_DISTRIBUSI (Data slot antrian per batch, penyesuaian lapangan & log tindakan WA)
 ├── PENGECUALIAN_ANTRIAN_LPG (Anggota yang dilewati saat generator membuat antrian batch baru)
 ├── TRANSAKSI_PENJUALAN (Catatan penjualan riil saat gas diambil & dibayar)
 ├── PRODUK (Master katalog barang dan layanan non-LPG)
 ├── BARANG_MASUK (Penerimaan produk dari pemasok dan penambahan stok)
 ├── TRANSAKSI_PRODUK (Penjualan barang dan layanan non-LPG)
 ├── PESANAN_PRODUK (Pesanan produk publik per anggota dan produk)
 └── PENGATURAN (Konfigurasi kuota batch, harga, PIN admin & profil koperasi)
```

### Rincian Kolom Setiap Sheet:

#### 1. Sheet `ANGGOTA`
| Kolom | Tipe Data | Deskripsi |
| :--- | :--- | :--- |
| `id_anggota` | String (PK) | Contoh: `MBR-001` s/d `MBR-150` |
| `no_ktp` | String | Nomor NIK KTP |
| `no_kk` | String | Nomor Kartu Keluarga |
| `nama_lengkap` | String | Nama lengkap anggota |
| `rt_rw` | String | Contoh: `RT 02 / RW 01` |
| `no_whatsapp` | String | Nomor kontak WhatsApp untuk notifikasi |
| `status_aktif` | Enum | `AKTIF` / `NONAKTIF` |
| `total_beli_kumulatif`| Integer | Total tabung yang pernah dibeli seumur hidup |
| `total_beli_bulan_ini`| Integer | Total tabung yang dibeli pada bulan berjalan |
| `tgl_terakhir_beli` | Datetime | Waktu terakhir kali anggota mengambil gas |
| `catatan` | String | Keterangan tambahan (pekerjaan, JK, sumber data referensi) |
| `alasan_keluar` | String | Alasan keluar anggota; anggota beralasan keluar dari impor ditandai `NONAKTIF` |

#### 2. Sheet `BATCH_PENGIRIMAN`
| Kolom | Tipe Data | Deskripsi |
| :--- | :--- | :--- |
| `id_batch` | String (PK) | Contoh: `BATCH-20260821-01` |
| `tgl_jadwal` | Date | Tanggal kedatangan gas (Jumat, format: `YYYY-MM-DD`) |
| `hari` | String | Default: `Jumat` |
| `waktu_kirim` | String | Default: `16:00 WIB` |
| `jumlah_stok` | Integer | Default: `25` |
| `jumlah_terambil` | Integer | Jumlah tabung yang sudah diambil pembeli |
| `sisa_stok` | Integer | `jumlah_stok - jumlah_terambil` |
| `status_batch` | Enum | `DRAFT`, `ANTRIAN_SIAP`, `DISTRIBUSI_BERJALAN`, `SELESAI` |

#### 3. Sheet `ANTRIAN_DISTRIBUSI`
| Kolom | Tipe Data | Deskripsi |
| :--- | :--- | :--- |
| `id_antrian` | String (PK) | Contoh: `Q-20260821-001` |
| `id_batch` | String (FK) | Relasi ke `BATCH_PENGIRIMAN` |
| `no_urut` | Integer | Nomor antrian `1` s/d `25` |
| `id_anggota_asli` | String (FK) | Anggota yang mendapatkan giliran otomatis |
| `id_anggota_penerima` | String (FK) | Anggota aktual pengambil (jika terjadi tukar/ganti) |
| `status_antrian` | Enum | `MENUNGGU`, `SUDAH_DIAMBIL`, `DIGANTIKAN`, `DITUKAR_URUTAN`, `BATAL_LEWAT` |
| `keterangan_penyesuaian` | String | Alasan ganti orang / tukar giliran / titip |
| `waktu_generate` | Datetime | Waktu antrian dibuat |
| `waktu_ambil` | Datetime | Waktu aktual pengambilan fisik tabung |
| `waktu_terakhir_wa` | Datetime | Waktu pengiriman pesan pengingat WhatsApp personal |
| `map_atas_nama` | String | Nama yang digunakan pada catatan MAP untuk slot antrian |
| `map_diperbarui_pada` | Datetime | Waktu terakhir catatan MAP diubah |
| `map_anggota_id` | String | ID anggota koperasi yang dipilih sebagai nama pada MAP |
| `map_nama_snapshot` | String | Snapshot nama anggota yang dipilih saat catatan MAP disimpan |

#### 4. Sheet `TRANSAKSI_PENJUALAN`
| Kolom | Tipe Data | Deskripsi |
| :--- | :--- | :--- |
| `id_transaksi` | String (PK) | Contoh: `TRX-20260821-001` |
| `id_antrian` | String (FK) | Relasi ke `ANTRIAN_DISTRIBUSI` |
| `id_batch` | String (FK) | Relasi ke `BATCH_PENGIRIMAN` |
| `id_anggota` | String (FK) | Relasi ke `ANGGOTA` aktual pembeli |
| `tgl_waktu_transaksi`| Datetime | Waktu bayar dan ambil |
| `jumlah_tabung` | Integer | Default: `1` |
| `harga_per_tabung`| Integer | Contoh: `Rp 20.000` (mengikuti konfigurasi database) |
| `total_bayar` | Integer | `jumlah_tabung * harga_per_tabung` |
| `metode_bayar` | Enum | `TUNAI`, `QRIS`, `TRANSFER` |
| `nama_pengambil` | String | Nama yang mengambil fisik gas di lokasi |
| `petugas_pencatat`| String | Nama petugas koperasi yang melayani |

#### 5. Sheet `PRODUK`
| Kolom | Deskripsi |
| :--- | :--- |
| `id_produk` | ID master produk yang dipakai kembali pada transaksi |
| `nama_produk`, `kategori`, `satuan` | Identitas produk, misalnya Telur / Sembako / kg |
| `tipe_produk` | `BARANG` menggunakan stok; `LAYANAN` tidak menggunakan stok fisik |
| `harga_jual` | Harga jual default per satuan |
| `stok` | Stok berjalan; bertambah dari barang masuk dan berkurang saat penjualan barang |
| `status_aktif` | `AKTIF` dapat dijual; `NONAKTIF` disimpan namun tidak ditawarkan untuk penjualan |
| `dibuat_pada`, `diperbarui_pada` | Waktu pencatatan dan perubahan master |
| `bisa_dipesan` | Boolean; produk aktif dengan nilai `TRUE` ditampilkan pada form pemesanan publik |
| `maks_pesanan` | Bilangan bulat positif; batas jumlah dalam satu pesanan oleh setiap anggota untuk produk tersebut |

#### 6. Sheet `BARANG_MASUK`
Mencatat ID dan snapshot nama produk, waktu, jumlah masuk, harga beli satuan, total pembelian, pemasok, catatan, serta petugas. Barang masuk hanya berlaku untuk produk bertipe `BARANG`.

#### 7. Sheet `TRANSAKSI_PRODUK`
Mencatat ID dan snapshot nama/tipe produk, waktu, jumlah, harga jual satuan, total pembayaran, metode bayar, nama pembeli, petugas, `jenis_pembeli` (`ANGGOTA`/`UMUM`), dan `id_anggota` jika pembeli anggota. Nama anggota disimpan sebagai snapshot; penjualan produk ini tidak mengubah kuota distribusi LPG. Waktu transaksi dapat disunting admin.

Riwayat barang masuk dan penjualan dapat diedit atau dihapus admin. Setiap tindakan menyediakan pilihan rekonsiliasi stok otomatis (default) atau manual. Rekonsiliasi otomatis menjaga stok berjalan sesuai perubahan riwayat dan ditolak jika menghasilkan stok negatif. Untuk pilihan manual, stok dapat diselaraskan lewat tombol **Atur Stok** pada katalog barang. Kolom jenis pembeli dan ID anggota ditambahkan di akhir header transaksi produk lama saat fitur dibuka, tanpa menghapus data riwayat yang sudah tercatat.

#### 8. Sheet `PESANAN_PRODUK`
| Kolom | Deskripsi |
| :--- | :--- |
| `id_pesanan` | ID unik pesanan |
| `id_produk`, `nama_produk` | ID dan snapshot nama produk |
| `id_anggota`, `nama_anggota` | ID anggota dan snapshot nama pemesan |
| `jumlah`, `satuan` | Jumlah pesanan dan snapshot satuan produk |
| `dibuat_pada`, `diperbarui_pada` | Waktu pesanan pertama dibuat dan terakhir diperbarui |
| `alamat_anggota` | Snapshot alamat RT/RW saat pesanan dibuat |
| `status_pesanan` | `PESAN`, `SUDAH_DIAMBIL`, atau `SELESAI` |
| `cara_pengambilan` | `DIKIRIM` atau `AMBIL_SENDIRI` |
| `keterangan` | Catatan tambahan, misalnya waktu pengambilan atau titip kepada siapa |
| `id_transaksi` | ID transaksi `TRANSAKSI_PRODUK` yang dibuat saat pesanan diambil |

Kolom selain ID transaksi bersifat deskriptif: `alamat_anggota` menyimpan snapshot RT/RW, `status_pesanan` berisi `PESAN`, `SUDAH_DIAMBIL`, atau `SELESAI`, `cara_pengambilan` berisi `DIKIRIM` atau `AMBIL_SENDIRI`, dan `keterangan` menyimpan catatan pemesan. `id_transaksi` menghubungkan pesanan yang telah diambil dengan baris penjualan di `TRANSAKSI_PRODUK`.

Pesanan yang masih berstatus `PESAN` dapat diperbarui saat anggota mengirim ulang. Pesanan berstatus diambil/selesai tetap menjadi riwayat; pesanan baru oleh anggota yang sama membuat baris baru. Daftar dan total mengikuti produk serta filter yang sedang ditampilkan. Tabel default diurutkan menurut waktu pemesanan menaik dan semua kolom dapat diurutkan. Tombol **Copy Data WA** menyalin baris yang tampil dalam format ringkas nama, alamat, jumlah, dan status. Produk layanan tidak memiliki stok fisik; pengambilan barang dan layanan tetap dicatat sebagai transaksi penjualan. Stok barang berubah pada saat transaksi penjualan berhasil dibuat atau direkonsiliasi.

#### 9. Sheet `PENGATURAN`
| Kunci | Nilai Default | Deskripsi |
| :--- | :--- | :--- |
| `NAMA_KOPERASI` | `Koperasi Desa Merah Putih (KDMP) Desa Gulun` | Nama resmi koperasi |
| `KUOTA_PER_BATCH` | `25` | Kuota tabung per pengiriman Jumat |
| `HARGA_PER_TABUNG`| `20000` | Harga resmi per tabung gas 3kg |
| `ATURAN_ROTASI` | `FAIR_PRIORITY_ROUND_ROBIN` | Algoritma rotasi antrian |
| `TAMPILKAN_TOTAL_KUMULATIF` | `false` | Admin dapat memilih apakah total pembelian kumulatif tampil pada laporan publik |
| `ADMIN_PIN` | `123456` | PIN keamanan akses panel pengurus |

Pemesanan publik tersedia pada menu **Pesan Produk** tanpa login. Anggota dapat dicari berdasarkan nama atau RT/RW; daftar pemesan menampilkan nama dan alamat tanpa NIK/no. WhatsApp. Hanya produk berstatus `AKTIF` dengan `bisa_dipesan` aktif yang ditawarkan. Server memvalidasi anggota aktif, jumlah positif, dan `maks_pesanan` saat data dikirim. Admin dapat mengubah status/jumlah melalui kontrol tabel; status **Sudah diambil** meminta harga dan metode bayar, lalu mencatat transaksi melalui riwayat penjualan produk. Perubahan jumlah setelah pengambilan merekonsiliasi jumlah transaksi dan stok otomatis. Status **Selesai** dapat disembunyikan dari daftar utama; filter admin menampilkan kembali riwayatnya. Migrasi menambahkan kolom tanpa menggeser data produk/pesanan lama dan backup versi sebelumnya tetap dapat dipulihkan.

---

## 3. Pemilihan Antrian

Kuota, jumlah anggota, dan frekuensi batch bergantung pada data operasional. Generator memilih anggota aktif dan memprioritaskan riwayat pembelian lebih rendah. Urutan pembanding yang digunakan adalah:

1. `total_beli_bulan_ini` menaik.
2. Tanggal pembelian terakhir yang paling lama terlebih dahulu.
3. `total_beli_kumulatif` menaik.
4. `id_anggota` sebagai pemutus seri deterministik.

Generator mengambil sejumlah anggota sesuai kuota yang diminta lalu menyimpan slot antrian dengan status `MENUNGGU`. Urutan ini membantu pemerataan berdasarkan data pembelian, tetapi bukan reservasi otomatis lintas beberapa batch yang dibuat sebelum transaksi batch sebelumnya dicatat.

Contoh operasional dapat menggunakan empat batch berkuota 25 tabung per bulan. Jumlah dan jadwal tersebut merupakan konfigurasi operasional, bukan batas tetap aplikasi.

---

## 4. Penanganan Fleksibilitas di Lapangan & Kasir Cepat

Sistem dirancang fleksibel terhadap dinamika lapangan tanpa merusak integritas pelaporan data:

```mermaid
graph TD
    A[Antrian Tergenerate: Anggota A di No. 3] --> B{Ada Perubahan di Lapangan?}
    B -->|Mau Duluan / Tukar Jam| C[Tukar Urutan / Swap Position]
    C --> C1[Tukar No. Urut dengan Anggota Lain di Batch yang Sama]
    C1 --> C2[Hak Gas Tetap Milik Anggota A, Hanya Jam Ambil Berubah]
    
    B -->|Berhalangan / Ingin Kasih ke Anggota B| D[Ganti Penerima / Replace Member]
    D --> D1[Ubah id_anggota_penerima menjadi Anggota B]
    D1 --> D2[Beri Catatan: Misal 'Dititipkan ke Pak Budi']
    D2 --> D3[Saat Gas Diambil: Transaksi & Riwayat pembelian dicatat untuk penerima]

    B -->|Tidak Hadir / Batal| E[Tandai Batal / Lewat]
    E --> E1[Status BATAL_LEWAT; slot tidak otomatis diisi cadangan]
```

### Fitur Transaksi & Kasir:
- **Pengaturan Massal Antrian Batch**: Tombol **Ganti Masal** menampilkan modal konfirmasi sebelum membuka pengaturan. Perubahan penerima, MAP, dan status yang tidak memerlukan transaksi langsung disimpan ke spreadsheet; bila slot belum memiliki catatan MAP, kolom Orang MAP tetap kosong sampai anggota dipilih. Checkbox pengambilan massal hanya aktif untuk anggota yang belum diambil; pilihan dapat diproses sekaligus dengan metode pembayaran dan harga yang sama, sementara nama pengambil dicatat sesuai nama masing-masing anggota. Setiap anggota tetap dibuatkan transaksi secara terpisah. Pada slot berstatus **SUDAH_DIAMBIL**, tersedia aksi **Batalkan Pengambilan** yang menghapus transaksi terkait, mengembalikan status ke `MENUNGGU`, serta mengoreksi stok batch dan rekap pembelian anggota.
- **Pengumuman WhatsApp**: Teks daftar antrian dapat diperiksa dan diedit pada modal dengan pratinjau langsung sebelum disalin. Nama hari pada jadwal mengikuti tanggal batch; tampilan jadwal tidak menyertakan jam.
- **Konfirmasi pengambilan dan pembayaran (`confirmPickupAndPayment`)**: Mencatat pembeli/pengambil, metode bayar, transaksi, serta perubahan stok dan riwayat pembelian. Konfirmasi satu anggota dari pengaturan massal memakai modal **Konfirmasi Pengambilan & Pembayaran** yang sama dengan aksi antrian; untuk pengambilan massal, metode bayar dan harga dikonfirmasi sekali lalu transaksi setiap anggota diproses satu per satu.
- **Harga dan kuota**: Pengurus dapat mengelola nilai konfigurasi aplikasi. Periksa nilai yang tampil sebelum mencatat transaksi.
- Aksi batal/lewat mengubah status slot; sistem tidak otomatis mengisi slot itu dengan anggota cadangan.
- Catatan “Kirim ke MAP” memungkinkan admin memilih anggota koperasi berdasarkan nama/NIK, lalu menyimpan ID anggota terpilih dan snapshot namanya sebagai metadata slot antrian di spreadsheet. NIK tetap berasal dari anggota penerima dan hanya ditampilkan pada UI admin. Belum ada pengiriman melalui API MAP eksternal.

---

## 5. Portal Beranda Publik, Notifikasi WhatsApp & Dashboard Transparansi

Aplikasi menyediakan tampilan publik dan panel pengurus. Endpoint/API dan pemanggilan fungsi Apps Script tetap perlu ditinjau terpisah dari tampilan antarmuka.

Menu menggunakan tautan ke URL Web App utama dengan parameter `page`, misalnya `.../exec?page=tab-public-orders`. Memilih menu akan memuat ulang Web App agar URL utama berubah; tautan tersebut dapat dibagikan dan membuka tab yang dituju.

### 1. Beranda dan laporan
- Beranda menampilkan ringkasan distribusi, daftar batch, pencarian anggota/antrian, dan riwayat batch.
- Panel laporan menampilkan ringkasan pembelian dan status distribusi, termasuk filter dan ekspor yang tersedia bagi pengurus.
- Kolom **Total Kumulatif** pada laporan publik disembunyikan secara default. Admin dapat memilih tampil/sembunyi melalui **Setup & PIN → Tampilan Total Kumulatif**; saat disembunyikan, angka tersebut tidak dikirim oleh fungsi data anggota publik.
- Manifest mengizinkan akses anonim. Pada implementasi saat ini, sebagian tampilan memanggil fungsi Apps Script langsung dan responsnya dapat mencakup data anggota/antrian sensitif. Jangan publikasikan URL kepada pengguna umum sebelum pemeriksaan dan perbaikan otorisasi serta penyaringan data di server selesai. Menyembunyikan kolom di antarmuka bukan perlindungan data.

### 2. WhatsApp
- Aplikasi membuka tautan/draf WhatsApp personal dan menyediakan teks pengumuman grup untuk disalin.
- Aplikasi tidak mengirim pesan WhatsApp melalui API. Log waktu dicatat saat aksi pengingat dilakukan dan tidak memverifikasi status terkirim.

### 3. Admin dan anggota
- Login admin menggunakan PIN dan sesi; tersedia operasi pengelolaan anggota, reset kuota bulanan, impor anggota referensi, pengaturan identitas/logo, dan perubahan PIN.
- Impor anggota membaca ID spreadsheet dari Script Property `REFERENCE_SHEET_ID` dan membutuhkan akses akun yang menjalankan Apps Script. Kolom `Alasan Keluar` pada sumber menandai anggota `NONAKTIF`; alasannya bisa dilihat pada tooltip status dan diedit dari modal anggota.

---

## 6. Integrasi AI Agent (Model Context Protocol / MCP Server)

Sistem menyediakan MCP Server TypeScript/Node.js dan Python FastMCP untuk menghubungkan klien seperti Antigravity, Claude Desktop, atau Cursor ke endpoint Google Apps Script. Operasi yang memerlukan autentikasi harus dikonfigurasi dengan `GAS_API_KEY` yang cocok dengan Script Property API pada project GAS.

### Daftar 12 Tools MCP yang Disediakan:

| No | Nama Tool MCP | Parameter | Fungsi |
| :-: | :--- | :--- | :--- |
| 1 | `get_dashboard_analytics` | - | Mengambil ringkasan KPI, anggota terlayani, dan kuota |
| 2 | `get_current_batches` | - | Melihat daftar batch beserta status stok (pastikan versi MCP dan endpoint GAS kompatibel; periksa action API bila pemanggilan gagal) |
| 3 | `create_new_batch` | `tglJadwal`, `waktuKirim`, `jumlahStok` | Membuat jadwal batch pengiriman baru untuk hari Jumat |
| 4 | `generate_queue_batch` | `batchId`, `quotaLimit` | Membuat antrian sesuai kuota dengan prioritas berdasarkan riwayat pembelian |
| 5 | `get_batch_queue` | `batchId` | Melihat daftar anggota antrian, nomor urut, dan status pengambilan |
| 6 | `swap_queue_position` | `queueId1`, `queueId2` | Menukar posisi nomor urut antara 2 antrian di lapangan |
| 7 | `replace_queue_member` | `queueId`, `newMemberId`, `reason` | Mengubah anggota penerima slot |
| 8 | `confirm_gas_pickup` | `queueId`, `paymentMethod`, `collectorName`, `price` | Kasir 1-klik: konfirmasi fisik gas telah diambil dan dibayar |
| 9 | `get_member_purchase_report` | `search`, `unservedOnly` | Mencari data anggota, riwayat beli kumulatif/bulanan, atau memfilter yang belum pernah dapat |
| 10 | `register_new_member` | `nama_lengkap`, `no_ktp`, `rt_rw`, `no_whatsapp` | Mendaftarkan warga baru ke master database anggota |
| 11 | `sync_reference_members` | - | Mengimpor anggota dari sheet referensi yang dikonfigurasi |
| 12 | `record_wa_sent` | `queueId` | Mencatat waktu aksi pengingat WhatsApp pada slot antrian |

> MCP tool dan parameter tersedia dalam implementasi TypeScript dan Python. Pastikan `GAS_WEBAPP_URL` dan `GAS_API_KEY` terisi. Diketahui tool `get_current_batches` pada klien MCP mengirim action POST `getBatches`, sementara router POST GAS saat ini belum menangani action tersebut; tool itu perlu diperbaiki atau endpoint diselaraskan sebelum dipakai. Periksa kembali action lainnya terhadap versi GAS yang sedang dipublikasikan.

---

## 7. Deploy Google Apps Script dengan clasp

Deployment mengambil berkas GAS dari folder `src/`, sesuai `rootDir` pada `.clasp.json`.

### Persiapan pertama kali

1. Pasang Node.js versi LTS yang menyertakan npm. Pastikan keduanya tersedia:

  ```powershell
  node --version
  npm --version
  ```

2. Pasang clasp secara global dan periksa versinya:

  ```powershell
  npm install -g @google/clasp
  clasp --version
  ```

3. Aktifkan Google Apps Script API pada pengaturan akun Google Apps Script.
4. Dari root repository, salin `.clasp.json.example` menjadi `.clasp.json`, lalu isi `scriptId` dengan ID project Apps Script dan pertahankan `rootDir` sebagai `./src`. File `.clasp.json` bersifat lokal dan jangan commit jika berisi ID project privat.
5. Login dengan akun Google yang memiliki akses ke project:

  ```powershell
  clasp login
  ```

  Ikuti browser untuk memberi izin. Bila callback localhost tidak dapat digunakan, jalankan `clasp login --no-localhost` dan ikuti instruksi kode yang ditampilkan. File kredensial clasp bersifat rahasia dan tidak boleh dimasukkan ke Git.

### Menambahkan file atau project

Untuk menambahkan file sumber ke project yang sudah dihubungkan, buat atau salin file `.gs`, `.html`, atau `appsscript.json` ke dalam `src/`. Clasp akan mendeteksi file tersebut berdasarkan `rootDir`; periksa daftar file dengan `clasp status`, kemudian unggah dengan `clasp push`.

```powershell
# Setelah file baru dibuat di src/
clasp status
clasp push
```

Jika ingin menautkan folder lokal ke project Apps Script yang sudah ada dan belum memiliki `.clasp.json`, gunakan `clasp clone` dengan Script ID:

```powershell
clasp clone "SCRIPT_ID" --rootDir ./src
```

Untuk membuat project Apps Script baru dari folder lokal, gunakan `clasp create`. Contoh standalone:

```powershell
clasp create --type standalone --title "KDMP Gas LPG" --rootDir ./src
```

`clasp create` membuat project baru dan menulis konfigurasi project lokal. Gunakan hanya saat memang ingin membuat project baru; untuk project KDMP yang sudah ada, pertahankan Script ID yang benar pada `.clasp.json`.

### Siklus kerja dari komputer lokal

Jalankan perintah dari direktori root `kdmp-gas-lpg` (folder yang berisi `.clasp.json`). `rootDir: "./src"` berarti hanya berkas GAS di dalam `src/` yang disinkronkan.

```powershell
# Lihat perubahan lokal dibanding project Apps Script
clasp status

# Unggah berkas lokal ke project Apps Script sebagai HEAD
clasp push
```

`clasp push` hanya memperbarui kode HEAD pada project Apps Script; perintah itu tidak otomatis memperbarui Web App yang memakai deployment berversi. Sebelum mengambil kode remote dengan `clasp pull`, simpan atau commit perubahan lokal dan periksa berkas yang akan terkena dampak karena pull dapat mengganti berkas di `src/`.

```powershell
# Ambil berkas project Apps Script ke rootDir lokal
clasp pull
```

Jangan gunakan `clasp push --force` sebagai langkah rutin. Opsi force melewati pemeriksaan perbedaan dan dapat menimpa perubahan remote yang belum ada di lokal. Periksa `clasp status` dan sinkronkan perubahan terlebih dahulu.

### Push dan buat versi

Jalankan perintah dari root repository:

```powershell
clasp status
clasp push
clasp version "Deskripsi perubahan"
```

Catat nomor versi yang ditampilkan oleh `clasp version`, lalu lihat ID deployment yang sudah ada:

```powershell
clasp deployments
```

### Perbarui deployment Web App yang sudah ada

Pilih ID deployment Web App yang sedang digunakan, kemudian gunakan nomor versi yang baru dibuat:

```powershell
clasp deploy -i "ID_DEPLOYMENT" -V NOMOR_VERSI -d "Deskripsi rilis"
```

Contoh:

```powershell
clasp deploy -i "AKfycb..." -V 16 -d "Perbaikan laporan"
clasp deployments
```

Pastikan keluaran deploy menyebut ID yang benar dan daftar deployment menunjukkan versi terbaru. Redeploy memakai ID deployment yang sama sehingga URL Web App tetap sama. Deployment `@HEAD` adalah deployment tanpa versi tetap; untuk rilis yang dipakai pengguna, gunakan deployment berversi yang memang menjadi URL produksi. Jangan memilih ID sebelum memastikan URL yang digunakan.

Untuk memulihkan rilis, buat versi baru dari kode yang sudah dipulihkan lalu redeploy ID deployment produksi yang sama ke nomor versi tersebut. Jangan menghapus deployment aktif atau membuat ID deployment baru jika URL produksi harus tetap dipakai.

Untuk deployment pertama, buat deployment Web App dari Apps Script atau gunakan `clasp deploy` tanpa `-i`, lalu catat ID/URL yang dihasilkan. Periksa pengaturan **Execute as** dan **Who has access** di Apps Script. Manifest saat ini menggunakan `USER_DEPLOYING` dan `ANYONE_ANONYMOUS`; pastikan pengaturan akses sesuai kebijakan sebelum memublikasikan. Setelah perubahan berikutnya, ulangi `clasp push`, `clasp version`, lalu redeploy ID yang sama.

### Konfigurasi secret API

Tambahkan Script Property `API_SECRET_KEY` di **Apps Script → Project Settings → Script Properties**. Nilainya harus cocok dengan `GAS_API_KEY` pada konfigurasi MCP. Jangan menaruh key asli di README, `.clasp.json`, atau repository.

Properti runtime seperti `API_SECRET_KEY`, `REFERENCE_SHEET_ID`, dan `SPREADSHEET_ID` dikelola di **Project Settings → Script Properties**. Properti ini terpisah dari `.clasp.json` dan tidak disinkronkan oleh `clasp push`; atur atau periksa nilainya di project Apps Script yang benar, termasuk setelah membuat project/deployment baru.

## 8. Arsitektur File Proyek

```
kdmp-gas-lpg/
│
├── README.md                     # Ringkasan fitur dan panduan deploy
├── .clasp.json.example           # Contoh konfigurasi clasp (isi scriptId sendiri)
├── src/                          # Root project Google Apps Script
│   ├── appsscript.json           # Manifest konfigurasi Google Apps Script
│   ├── Code.gs                   # Controller, database, autentikasi dan router
│   ├── ServiceMember.gs          # Data anggota, import dan reset bulanan
│   ├── ServiceQueue.gs           # Batch dan manajemen antrian
│   ├── ServiceTransaction.gs     # Transaksi dan pembaruan stok
│   ├── ServiceProduct.gs         # Katalog produk non-LPG, stok, barang masuk & penjualan
│   ├── ServiceReport.gs          # Analitik dan laporan
│   ├── Api.gs                    # Router REST GET/POST untuk MCP
│   └── views/                    # Antarmuka HTML Service
│       ├── Index.html
│       ├── Header.html
│       ├── PublicHomeView.html
│       ├── QueueView.html
│       ├── DashboardView.html
│       ├── MemberView.html
│       ├── ProductView.html
│       ├── Style.html
│       └── Script.html
├── docs/
│   └── SETUP_GOOGLE_APPS_SCRIPT.md # Setup spreadsheet dan konfigurasi awal
└── mcp_server/                   # MCP Server TypeScript dan Python
  ├── package.json
  ├── server.py
  └── src/index.ts
```

## 9. Ringkasan Fitur

1. Pengelolaan batch, antrian, anggota, transaksi, dan laporan berbasis Google Sheets.
2. Pemilihan antrian berdasarkan riwayat pembelian anggota dan kuota batch.
3. Penyesuaian urutan/penerima, konfirmasi pengambilan, dan pencatatan tindakan WhatsApp.
4. Antarmuka Web App Google Apps Script dan integrasi melalui MCP Server.
5. Pengelolaan katalog produk non-LPG, barang masuk, stok, serta penjualan barang dan layanan digital.
