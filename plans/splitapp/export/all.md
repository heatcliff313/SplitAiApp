# SplitApp

# PRD — SplitApp

## 1. Overview

Nongkrong dan makan bersama sering berakhir dengan satu orang membayar lebih dulu, lalu perhitungan dibagi ulang di grup pesan. Menghitung item, diskon, biaya layanan, dan pajak secara manual rawan salah, membuat tagihan tertunda, dan kadang menimbulkan rasa tidak nyaman karena ada yang merasa membayar lebih. SplitApp memindahkan pekerjaan itu ke ponsel: unggah foto struk, biarkan bacaan otomatis menyusun daftar pesanan, lalu tentukan siapa memesan apa.

Aplikasi ini ditujukan untuk satu orang yang biasanya menjadi penanggung jawab pembayaran di meja. Pengguna tidak perlu mendaftar; sesi anonim dibuat otomatis dan data tetap terpisah per perangkat. Hasil akhirnya adalah teks rekap berisi bagian tiap orang yang siap ditempel ke grup WhatsApp, dengan pilihan nominal apa adanya atau dibulatkan.

## 2. Requirements

- Izin: kamera dan galeri diminta hanya saat pengguna menekan tombol unggah, disertai penjelasan singkat. Bila izin kamera ditolak, pengguna tetap dapat memilih foto dari galeri atau mengisi item secara manual.
- Offline & sinkronisasi: tanpa jaringan, pengguna dapat membuka tagihan yang pernah dimuat dan melihat hasil terakhir. Perubahan yang dibuat saat offline disimpan sebagai antrean lokal dan dikirim saat jaringan kembali. Bila terjadi benturan, versi terbaru di perangkat menang dan diberi tanda "belum tersinkron".
- Penyimpanan aman: sesi perangkat disimpan di penyimpanan terenkripsi, yaitu SecureStore di iOS dan Keystore di Android, bukan penyimpanan biasa.
- Pengguna & peran: satu peran pengguna. Setiap sesi hanya dapat membaca dan mengubah tagihan miliknya sendiri melalui aturan akses baris di server.
- Data: tagihan menyimpan nama tempat, tanggal, item, jumlah, harga, diskon, biaya layanan, pajak, total, peserta, penugasan item, dan mode pembulatan. Foto struk disimpan di folder terpisah per pemilik.
- Keamanan & privasi: kunci API (kunci akses layanan) hanya ada di server dan tidak pernah dikirim ke ponsel. Menghapus tagihan juga menghapus fotonya. Tidak ada data contoh pada sesi produksi.
- Performa: hasil bacaan struk tampil dalam 20 detik pada koneksi seluler biasa, dan daftar riwayat terbuka di bawah 2 detik untuk 50 tagihan.
- Batasan bisnis: tanpa registrasi, tanpa pembayaran, hanya rupiah, satu struk per tagihan, maksimal 20 peserta dan 60 item.
- Aksesibilitas: label untuk pembaca layar, target sentuh minimal 44 titik, kontras teks memadai, dan ukuran huruf mengikuti pengaturan sistem.

## 3. Core Features

1. **Unggah Struk** [S1]
   - Ambil foto dengan kamera atau pilih dari galeri, lalu lihat pratinjau.
   - Ganti atau hapus foto sebelum diproses, dengan peringatan bila foto buram atau terpotong.
2. **Ekstraksi Struk AI** [S1]
   - Baca item, jumlah, harga, diskon, biaya layanan, pajak, dan total dari foto.
   - Tandai angka yang meragukan dan sediakan jalan coba lagi bila bacaan gagal.
3. **Koreksi Hasil Struk** [S6]
   - Ubah, tambah, dan hapus item; koreksi diskon, biaya layanan, pajak, dan total.
   - Peringatkan bila jumlah item tidak cocok dengan total struk.
4. **Kelola Peserta** [S1]
   - Tambah dan hapus nama teman tanpa akun, dengan minimal dua peserta.
   - Cegah nama ganda dan minta konfirmasi saat menghapus peserta yang sudah punya item.
5. **Penugasan Item** [S1]
   - Ketuk item untuk memilih satu atau beberapa peserta.
   - Bagi rata item bersama dan tandai item yang belum ditugaskan.
6. **Hitung Pembagian** [S1]
   - Bagi diskon, biaya layanan, dan pajak secara proporsional terhadap nilai pesanan.
   - Tampilkan total per orang beserta rincian, dengan pilihan nominal apa adanya atau dibulatkan ke atas ke kelipatan lima ratus rupiah.
7. **Rekap Siap Bagikan** [S5]
   - Susun teks rekap per orang dengan pemisah ribuan Indonesia.
   - Salin ke papan klip atau bagikan lewat daftar aplikasi termasuk WhatsApp.
8. **Riwayat Tagihan** [S4]
   - Simpan tagihan dan tampilkan daftar terbaru untuk dibuka lagi.
   - Hapus tagihan beserta fotonya, dan tandai tagihan yang belum tersinkron.

## 4. User Flow

1. Pengguna membuka aplikasi; sesi anonim disiapkan tanpa layar pendaftaran.
2. Pengguna menekan tambah tagihan, mengisi nama tempat bila perlu, lalu memilih kamera atau galeri.
3. Setelah foto dikonfirmasi, aplikasi mengirimnya ke layanan pembaca dan menampilkan kemajuan.
4. Hasil bacaan tampil sebagai daftar item dan biaya. Pengguna mengoreksi bila ada yang keliru atau memproses ulang foto.
5. Pengguna menambahkan nama peserta, lalu mengetuk setiap item untuk menentukan pemesannya.
6. Aplikasi menghitung bagian tiap orang, termasuk pajak dan biaya tambahan, serta memberi peringatan bila ada item tanpa peserta.
7. Pengguna memilih nominal apa adanya atau bulat, lalu menyalin atau membagikan teks rekap ke grup.
8. Tagihan tersimpan di riwayat dan dapat dibuka, diubah, atau dihapus kapan saja.

## 5. Architecture

```mermaid
sequenceDiagram
    participant U as Pengguna
    participant A as Aplikasi Expo
    participant S as Supabase
    participant F as Layanan AI
    U->>A: unggah foto struk
    A->>S: buat sesi anonim dan simpan foto
    A->>F: minta bacaan struk
    F->>S: ambil foto milik sesi
    F->>F: baca struk dengan DeepSeek
    F-->>A: item, diskon, layanan, pajak, total
    A->>A: hitung pembagian
    A->>S: simpan tagihan dan penugasan
    A-->>U: teks rekap siap dibagikan
```

## 6. Database Schema

```mermaid
erDiagram
    users ||--o{ bills : "memiliki"
    bills ||--o{ bill_items : "berisi"
    bills ||--o{ participants : "melibatkan"
    bill_items ||--o{ item_assignments : "dibagi ke"
    participants ||--o{ item_assignments : "menerima"
```

| Tabel | Deskripsi |
|-------|-----------|
| users | akun anonim perangkat dari layanan autentikasi |
| bills | tagihan: nama tempat, tanggal, biaya, total, mode pembulatan, pemilik |
| bill_items | item struk: nama, jumlah, harga satuan, nilai baris |
| participants | peserta patungan: nama dan urutan tampil |
| item_assignments | penghubung item dan peserta untuk pembagian rata |

## 7. Design & Technical Constraints

- Stack: Expo dan React Native dengan TypeScript untuk aplikasi; Supabase untuk autentikasi anonim, basis data PostgreSQL, penyimpanan foto, dan layanan server; DeepSeek dipanggil hanya dari layanan server.
- Kunci akses DeepSeek disimpan sebagai rahasia server; aplikasi tidak menyimpan kunci tersebut.
- Semua nominal disimpan sebagai bilangan bulat rupiah. Pembulatan dilakukan di akhir, bukan saat menjumlah item.
- Mode bulat membulatkan total tiap orang ke atas ke kelipatan lima ratus rupiah; selisih terhadap total tagihan ditampilkan sebagai baris pembulatan.
- Sesi anonim disimpan aman dan dipulihkan saat aplikasi dibuka kembali.
- Rilis: Android 8 ke atas dan iOS 15 ke atas, ukuran unduhan di bawah 40 MB.
- Tanpa data contoh di sesi produksi; setiap perubahan bentuk data disertai langkah pembaruan yang tercatat.

# Unggah Struk

Pengguna dapat memotret struk fisik atau memilih foto dari galeri, lalu memeriksa pratinjaunya sebelum diproses.

### Tujuan
Memasukkan struk fisik ke aplikasi dengan cepat dan tanpa kebingungan soal izin.

### Yang dibutuhkan
- Tombol unggah dengan pilihan kamera atau galeri
- Izin diminta saat kamera dipilih; penolakan menampilkan penjelasan dan jalur galeri
- Pratinjau foto dengan opsi ganti atau hapus
- Foto diperkecil agar unggahan cepat namun tetap terbaca
- Peringatan bila foto buram, terpotong, atau bukan struk
- Tanpa jaringan, pengguna diberi tahu bahwa pemrosesan menunggu koneksi

## Task

### 1. Ambil foto struk dengan kamera

Layar unggah meminta izin kamera saat dibutuhkan, menampilkan pratinjau, dan menyediakan jalur galeri bila izin ditolak.

**Prompt:**

```
Konteks proyek
- Fitur: Unggah Struk
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menyediakan tombol unggah yang membuka pilihan kamera atau galeri, meminta izin kamera hanya saat dibutuhkan, dan menampilkan pratinjau foto. Pekerjaan dianggap selesai bila pengguna dapat mengambil foto, membatalkan tanpa galat, dan tetap punya jalur galeri saat izin kamera ditolak.

Ruang lingkup
- Sentuh: layar tambah tagihan, komponen pemilih gambar, penanganan izin kamera, dan pesan galat.
- Jangan sentuh: layar hasil bacaan dan pengelolaan peserta.

Langkah
1. Baca komponen pemilih gambar dan pola izin yang sudah ada di fondasi, lalu pakai ulang tanpa menambah pustaka.
2. Tampilkan dua pilihan: kamera dan galeri. Minta izin kamera hanya setelah pengguna memilih kamera.
3. Bila izin ditolak, tampilkan penjelasan singkat dan tombol menuju galeri atau pengisian manual.
4. Setelah foto diambil atau dipilih, tampilkan pratinjau dan simpan berkas sementara di ruang aplikasi.
5. Tangani pembatalan, kamera tidak tersedia, dan berkas tidak terbaca tanpa membuat aplikasi berhenti.
6. Bila perangkat offline, beri tahu bahwa pemrosesan menunggu koneksi dan izinkan pengguna menyimpan draf foto.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Tombol unggah menampilkan pilihan kamera dan galeri
- [ ] Izin kamera hanya diminta setelah pengguna memilih kamera
- [ ] Penolakan izin menampilkan penjelasan dan jalur galeri
- [ ] Pembatalan kembali ke layar sebelumnya tanpa galat
- [ ] Foto terpilih tampil di pratinjau

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: buka layar tambah tagihan, coba kamera, tolak izin, lalu pilih foto dari galeri.
```

### 2. Pratinjau dan ganti foto struk

Foto struk dapat diganti, dihapus, dan diperkecil sebelum dikirim tanpa membuat tagihan ganda.

**Prompt:**

```
Konteks proyek
- Fitur: Unggah Struk
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Melengkapi pratinjau foto dengan aksi ganti, hapus, dan perbaikan ukuran sebelum dikirim. Pekerjaan dianggap selesai bila foto besar diperkecil tanpa kehilangan keterbacaan dan pengguna dapat mengganti foto tanpa membuat tagihan ganda.

Ruang lingkup
- Sentuh: layar pratinjau, pengolahan ukuran foto, dan penyimpanan berkas sementara.
- Jangan sentuh: pemanggilan layanan bacaan dan penyimpanan tagihan permanen.

Langkah
1. Tampilkan foto dalam bingkai yang dapat diperbesar sederhana, dengan tombol ganti dan hapus.
2. Perkecil sisi terpanjang menjadi maksimal 1600 piksel dan jaga ukuran berkas di bawah 1,5 MB.
3. Hapus data lokasi dan metadata yang tidak diperlukan sebelum unggah.
4. Bila foto terlalu gelap atau buram, tampilkan saran mengambil ulang namun tetap izinkan lanjut.
5. Pastikan mengganti foto menimpa berkas sementara, bukan membuat unggahan baru.
6. Tangani berkas yang hilang saat aplikasi dibuka kembali dari latar belakang.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Foto tampil dan dapat diganti atau dihapus
- [ ] Ukuran foto berkurang dan tetap terbaca
- [ ] Metadata lokasi tidak ikut terkirim
- [ ] Peringatan foto gelap muncul tanpa memblokir
- [ ] Mengganti foto tidak membuat tagihan baru

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: pilih foto besar, ganti dengan foto lain, hapus, lalu ulangi setelah aplikasi dibuka dari latar belakang.
```

# Ekstraksi Struk AI

Foto struk diubah menjadi daftar item dan biaya terstruktur, dengan penanda untuk angka yang meragukan.

### Tujuan
Mengubah foto struk menjadi angka yang siap dibagi tanpa mengetik ulang.

### Yang dibutuhkan
- Proses otomatis setelah foto dikonfirmasi, dengan indikator kemajuan
- Hasil memuat item, jumlah, harga satuan, diskon, biaya layanan, pajak, dan total
- Angka yang meragukan ditandai agar mudah diperiksa
- Gagal baca atau waktu habis menampilkan opsi coba lagi atau isi manual
- Hasil tersimpan pada tagihan sehingga bisa ditinggalkan lalu dibuka lagi
- Foto tidak pernah terlihat oleh sesi lain

## Task

### 1. Buat layanan ekstraksi struk di server

Layanan server memverifikasi sesi, mengambil foto milik sesi, memanggil DeepSeek, dan mengembalikan hasil terstruktur.

**Prompt:**

```
Konteks proyek
- Fitur: Ekstraksi Struk AI
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.
- Layanan server berjalan di lingkungan Supabase dan hanya dipanggil oleh aplikasi Expo dengan sesi anonim yang sah.

Tujuan
Membuat layanan server yang memverifikasi sesi, mengambil foto milik sesi tersebut, memanggil DeepSeek, dan mengembalikan item serta biaya dalam bentuk terstruktur. Pekerjaan dianggap selesai bila permintaan tanpa sesi sah ditolak, foto milik sesi lain tidak dapat dibaca, dan kegagalan layanan AI menghasilkan pesan yang bisa dicoba ulang.

Ruang lingkup
- Sentuh: layanan server ekstraksi struk, validasi masukan, pemanggilan DeepSeek, dan pengujian dengan tiruan layanan AI.
- Jangan sentuh: tampilan aplikasi, unggahan foto, dan penyimpanan tagihan.

Langkah
1. Baca pola layanan server dan aturan akses baris yang sudah ada di fondasi.
2. Terima pengenal tagihan dan lokasi foto, lalu pastikan pemanggil adalah pemilik sesi.
3. Ambil foto dari penyimpanan, batasi ukuran, dan tolak berkas yang bukan gambar.
4. Susun permintaan ke DeepSeek dengan daftar kolom wajib dan minta jawaban terstruktur: item, jumlah, harga satuan, diskon, biaya layanan, pajak, total, serta penanda keraguan.
5. Batasi waktu tunggu 30 detik, ulangi sekali khusus galat sementara, dan petakan kegagalan ke kode pesan yang jelas.
6. Jangan mencatat isi foto atau kunci DeepSeek di log; catat hanya pengenal permintaan dan durasi.
7. Tambahkan pengujian dengan jawaban AI tiruan, termasuk jawaban cacat dan waktu habis.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Permintaan tanpa sesi sah ditolak
- [ ] Foto milik sesi lain tidak dapat diambil
- [ ] Jawaban sukses memuat item dan seluruh biaya
- [ ] Jawaban cacat menghasilkan pesan yang dapat dicoba ulang
- [ ] Kunci DeepSeek dan isi foto tidak muncul di log

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor
- deno check supabase/functions/extract-receipt/index.ts
- deno test
- Coba manual: panggil layanan dengan sesi sah dan tanpa sesi, lalu bandingkan pesan galat yang muncul.
```

### 2. Kirim foto struk ke layanan AI

Aplikasi mengunggah foto, memanggil layanan ekstraksi, menampilkan kemajuan, dan menangani gagal atau offline.

**Prompt:**

```
Konteks proyek
- Fitur: Ekstraksi Struk AI
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menghubungkan layar unggah dengan layanan ekstraksi: unggah foto, panggil layanan, tampilkan kemajuan, dan simpan hasil ke tagihan. Pekerjaan dianggap selesai bila satu kali tekan hanya membuat satu tagihan dan kegagalan jaringan dapat dicoba ulang tanpa mengunggah ulang foto.

Ruang lingkup
- Sentuh: layanan sisi aplikasi untuk unggah dan pemanggilan, status kemajuan, serta penanganan galat dan offline.
- Jangan sentuh: tampilan rinci hasil bacaan dan editor item.

Langkah
1. Buat draf tagihan sebelum unggah, lalu simpan foto ke folder milik sesi.
2. Tampilkan tiga keadaan: mengunggah, membaca struk, dan menyimpan hasil.
3. Cegah tekan ganda dengan mengunci tombol selama proses berjalan.
4. Panggil layanan ekstraksi; bila waktu habis, tawarkan coba lagi dengan foto yang sama.
5. Bila offline, simpan pekerjaan ke antrean lokal dan beri tahu bahwa proses dilanjutkan saat online.
6. Setelah jawaban diterima, simpan item dan biaya ke tagihan dalam satu langkah agar tidak ada data setengah jadi.
7. Tangani kegagalan unggah dan kegagalan simpan secara terpisah dengan pesan yang jelas.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Satu tekan hanya membuat satu tagihan
- [ ] Kemajuan terlihat pada setiap tahap
- [ ] Waktu habis menawarkan coba lagi tanpa memilih foto ulang
- [ ] Offline menyimpan antrean dan memberi tahu pengguna
- [ ] Hasil tersimpan lengkap atau tidak sama sekali

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: aktifkan mode pesawat setelah memilih foto, kembali online, lalu pastikan proses berlanjut sekali saja.
```

### 3. Tampilkan hasil ekstraksi struk

Hasil bacaan tampil sebagai item dan biaya, dengan penanda angka meragukan serta peringatan selisih total.

**Prompt:**

```
Konteks proyek
- Fitur: Ekstraksi Struk AI
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menampilkan hasil ekstraksi sebagai daftar item dan ringkasan biaya yang mudah diperiksa, termasuk penanda angka meragukan dan peringatan bila jumlah tidak cocok. Pekerjaan dianggap selesai bila hasil tetap tampil setelah aplikasi ditutup dan dibuka lagi.

Ruang lingkup
- Sentuh: layar hasil bacaan, daftar item, ringkasan biaya, keadaan kosong, memuat, dan gagal.
- Jangan sentuh: editor item dan pemanggilan layanan ekstraksi.

Langkah
1. Petakan jawaban layanan ke tampilan item dan biaya; jangan menampilkan kolom yang tidak dikenal.
2. Tandai item dengan penanda keraguan memakai ikon dan teks, bukan warna saja.
3. Tampilkan keadaan memuat dengan kerangka baris, keadaan kosong, dan keadaan gagal dengan tombol coba lagi.
4. Tampilkan peringatan bila jumlah item tidak sama dengan total struk, beserta selisihnya.
5. Muat ulang hasil tersimpan saat layar dibuka kembali; jangan memanggil layanan lagi bila hasil sudah ada.
6. Pastikan label pembaca layar menyebut nama item, jumlah, harga, dan penanda keraguan.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Item dan biaya tampil lengkap
- [ ] Angka meragukan ditandai ikon dan teks
- [ ] Selisih total ditampilkan saat tidak cocok
- [ ] Hasil tetap ada setelah aplikasi dibuka ulang
- [ ] Pembaca layar membacakan item dengan benar

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: buka hasil, tutup aplikasi, buka lagi, lalu periksa satu item dengan pembaca layar.
```

# Koreksi Hasil Struk

Pengguna dapat memperbaiki item dan biaya hasil bacaan agar angka yang dipakai benar-benar sesuai struk.

### Tujuan
Memastikan angka yang dipakai tetap benar meski bacaan otomatis keliru.

### Yang dibutuhkan
- Ubah nama, jumlah, dan harga item
- Tambah item yang terlewat dan hapus item yang salah
- Ubah diskon, biaya layanan, pajak, dan total
- Hitungan ulang langsung terlihat setelah setiap perubahan
- Peringatan bila jumlah item tidak cocok dengan total struk
- Opsi memproses ulang foto yang sama atau mengunggah foto lain

## Task

### 1. Edit item hasil ekstraksi

Pengguna dapat mengubah nama, jumlah, dan harga item, serta menambah atau menghapus item yang salah.

**Prompt:**

```
Konteks proyek
- Fitur: Koreksi Hasil Struk
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menyediakan editor item agar pengguna dapat mengubah nama, jumlah, dan harga, serta menambah atau menghapus item. Pekerjaan dianggap selesai bila setiap perubahan langsung memperbarui nilai baris dan tersimpan, termasuk saat offline.

Ruang lingkup
- Sentuh: daftar item yang dapat diedit, validasi masukan, dan penyimpanan perubahan.
- Jangan sentuh: kolom diskon, biaya layanan, pajak, dan total.

Langkah
1. Tampilkan setiap item sebagai baris dengan nama, jumlah, harga satuan, dan nilai baris.
2. Gunakan papan angka untuk harga dan pengatur jumlah dengan batas satu sampai sembilan puluh sembilan.
3. Tolak harga negatif, jumlah nol, dan nama kosong dengan pesan di dekat kolom.
4. Hitung nilai baris setiap perubahan dan perbarui ringkasan sementara.
5. Sediakan tambah item dan hapus item dengan pembatalan singkat.
6. Simpan perubahan ke tagihan; bila offline, masukkan ke antrean dan tandai belum tersinkron.
7. Jaga kolom tetap terlihat saat papan angka muncul di layar kecil.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Nama, jumlah, dan harga dapat diubah
- [ ] Nilai baris berubah mengikuti harga dan jumlah
- [ ] Masukan tidak valid ditolak dengan pesan jelas
- [ ] Item dapat ditambah dan dihapus
- [ ] Perubahan offline tersimpan di antrean

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: ubah satu harga, tambah satu item, hapus satu item, lalu buka kembali tagihan.
```

### 2. Koreksi biaya tambahan dan total

Diskon, biaya layanan, pajak, dan total dapat dikoreksi dengan peringatan bila tidak cocok dengan item.

**Prompt:**

```
Konteks proyek
- Fitur: Koreksi Hasil Struk
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Melengkapi koreksi pada diskon, biaya layanan, pajak, dan total, serta menyediakan jalan memproses ulang foto. Pekerjaan dianggap selesai bila peringatan ketidakcocokan muncul tepat dan total akhir dapat ditetapkan pengguna.

Ruang lingkup
- Sentuh: kolom biaya tambahan, peringatan ketidakcocokan total, dan aksi proses ulang foto.
- Jangan sentuh: editor nama dan jumlah item.

Langkah
1. Tampilkan kolom diskon, biaya layanan, pajak, dan total dengan papan angka.
2. Hitung total usulan dari item dikurangi diskon ditambah biaya layanan dan pajak.
3. Bila total yang diisi berbeda dari usulan, tampilkan selisih dan minta konfirmasi sebelum menyimpan.
4. Izinkan pengguna memakai total usulan dengan satu ketukan.
5. Sediakan aksi proses ulang foto yang sama dan unggah foto lain; pertahankan item lama sampai hasil baru disetujui.
6. Simpan perubahan dan tangani keadaan offline dengan antrean yang sama seperti editor item.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Diskon, biaya layanan, pajak, dan total dapat diubah
- [ ] Total usulan dihitung benar
- [ ] Selisih total meminta konfirmasi
- [ ] Proses ulang tidak menghapus data lama sebelum disetujui
- [ ] Perubahan tersimpan saat offline

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: ubah total menjadi lebih kecil, konfirmasi selisih, lalu proses ulang foto dan bandingkan hasilnya.
```

# Kelola Peserta

Daftar teman yang ikut patungan dikelola tanpa akun, lengkap dengan pencegahan nama ganda.

### Tujuan
Mencatat siapa saja yang ikut patungan tanpa menambah beban pendaftaran.

### Yang dibutuhkan
- Tambah nama peserta satu per satu atau beberapa sekaligus
- Nama ganda dicegah dengan penanda yang jelas
- Minimal dua peserta sebelum pembagian dimulai
- Hapus peserta dengan konfirmasi bila sudah memiliki item
- Daftar peserta tersimpan bersama tagihan

## Task

### 1. Tambah dan ubah daftar peserta

Peserta dapat ditambahkan satu per satu atau sekaligus, diubah namanya, dan dicegah dari duplikasi.

**Prompt:**

```
Konteks proyek
- Fitur: Kelola Peserta
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menyediakan pengelolaan daftar peserta tanpa akun, termasuk menambah beberapa nama sekaligus, mengubah nama, dan mencegah duplikasi. Pekerjaan dianggap selesai bila daftar tersimpan bersama tagihan dan tetap dapat diubah saat offline.

Ruang lingkup
- Sentuh: daftar peserta, formulir tambah massal, pengubahan nama, dan validasi duplikasi.
- Jangan sentuh: penugasan item dan perhitungan pembagian.

Langkah
1. Tampilkan daftar peserta dengan urutan yang dapat diubah bila memungkinkan.
2. Sediakan kolom tambah satu nama dan kolom tempel beberapa nama yang dipisahkan koma atau baris baru.
3. Rapikan spasi, batasi panjang nama, dan tolak nama kosong atau ganda tanpa membedakan huruf besar kecil.
4. Batasi jumlah peserta maksimal dua puluh dan beri pesan saat batas tercapai.
5. Izinkan mengubah nama di tempat; perbarui penugasan yang sudah ada tanpa kehilangan data.
6. Tampilkan petunjuk bahwa minimal dua peserta diperlukan sebelum pembagian.
7. Simpan perubahan dan masukkan ke antrean saat offline.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Peserta dapat ditambah satu per satu dan beberapa sekaligus
- [ ] Nama ganda ditolak dengan pesan jelas
- [ ] Nama dapat diubah tanpa menghilangkan penugasan
- [ ] Batas dua puluh peserta diterapkan
- [ ] Perubahan offline tersimpan di antrean

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: tambah lima nama sekaligus, ubah satu nama, lalu coba tambahkan nama yang sama.
```

### 2. Hapus peserta dan jaga penugasan

Menghapus peserta meminta konfirmasi dan membersihkan penugasan agar tidak ada item yatim.

**Prompt:**

```
Konteks proyek
- Fitur: Kelola Peserta
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menghapus peserta dengan aman: tampilkan jumlah item yang terpengaruh, bersihkan penugasan, dan jaga minimal dua peserta. Pekerjaan dianggap selesai bila tidak ada item yang menunjuk peserta terhapus.

Ruang lingkup
- Sentuh: aksi hapus peserta, konfirmasi, pembersihan penugasan, dan keadaan kosong.
- Jangan sentuh: penambahan peserta dan perhitungan total.

Langkah
1. Sebelum menghapus, hitung item yang ditugaskan ke peserta tersebut.
2. Tampilkan konfirmasi berisi nama peserta dan jumlah item yang akan dilepas.
3. Setelah dikonfirmasi, hapus penugasan peserta itu dan biarkan item kembali tanpa peserta.
4. Tolak penghapusan bila jumlah peserta akan kurang dari dua, dengan penjelasan.
5. Perbarui total sementara dan penanda item belum ditugaskan.
6. Sediakan pembatalan selama proses belum tersimpan, lalu sinkronkan perubahan saat online.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Konfirmasi menyebut jumlah item yang terpengaruh
- [ ] Penugasan peserta terhapus ikut dibersihkan
- [ ] Item kembali ditandai belum ditugaskan
- [ ] Penghapusan ditolak bila peserta tersisa kurang dari dua
- [ ] Perubahan tersinkron setelah online

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: tugaskan dua item ke satu peserta, hapus peserta itu, lalu periksa kedua item kembali tanpa peserta.
```

# Penugasan Item

Setiap item ditugaskan ke satu orang atau dibagi rata ke beberapa orang hanya dengan beberapa ketukan.

### Tujuan
Menentukan siapa memesan apa dengan sentuhan sederhana.

### Yang dibutuhkan
- Ketuk item untuk membuka pilihan peserta
- Satu item bisa ditugaskan ke satu orang atau dibagi rata ke beberapa orang
- Item yang belum ditugaskan ditandai agar tidak terlewat
- Aksi cepat untuk menugaskan semua peserta pada item bersama
- Perubahan penugasan langsung memperbarui total sementara

## Task

### 1. Tugaskan item ke peserta

Ketukan pada item membuka pilihan peserta; satu item dapat ditugaskan ke satu atau beberapa orang.

**Prompt:**

```
Konteks proyek
- Fitur: Penugasan Item
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menghubungkan item dengan peserta: ketuk item, pilih satu atau beberapa nama, dan bagi rata bila lebih dari satu. Pekerjaan dianggap selesai bila pilihan tersimpan, total sementara berubah, dan keadaan tanpa jaringan tidak menghilangkan pilihan.

Ruang lingkup
- Sentuh: lembar pilihan peserta per item, penugasan banyak orang, dan pembagian rata.
- Jangan sentuh: mesin hitung pajak dan tampilan rekap akhir.

Langkah
1. Ketuk baris item untuk membuka lembar pilihan berisi daftar peserta dengan kotak centang.
2. Izinkan memilih satu atau beberapa peserta; tampilkan pembagian rata secara langsung.
3. Sediakan aksi cepat memilih semua peserta untuk item yang dibagi bersama.
4. Simpan penugasan per item dan per peserta tanpa menggandakan baris.
5. Perbarui penanda item belum ditugaskan dan total sementara setiap perubahan.
6. Bila offline, simpan perubahan di antrean dan tampilkan tanda belum tersinkron.
7. Pastikan lembar pilihan dapat ditutup dengan tombol kembali dan tetap terbaca oleh pembaca layar.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Ketukan item membuka pilihan peserta
- [ ] Satu item dapat ditugaskan ke satu atau beberapa peserta
- [ ] Pembagian rata terlihat sebelum disimpan
- [ ] Pilihan tersimpan dan total sementara berubah
- [ ] Perubahan offline tidak hilang

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: tugaskan satu item ke dua peserta, tutup lembar, lalu buka lagi untuk memeriksa pilihan.
```

### 2. Lengkapi item yang belum ditugaskan

Item tanpa peserta ditandai, dapat disaring, dan menghalangi pembagian sampai lengkap.

**Prompt:**

```
Konteks proyek
- Fitur: Penugasan Item
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Membantu pengguna menuntaskan item yang belum ditugaskan lewat penanda, saringan, dan penghalang pembagian. Pekerjaan dianggap selesai bila tombol hitung tidak aktif selama masih ada item tanpa peserta.

Ruang lingkup
- Sentuh: penanda item belum ditugaskan, saringan daftar, dan penghalang pada tombol hitung.
- Jangan sentuh: lembar pemilihan peserta dan mesin hitung.

Langkah
1. Tampilkan jumlah item belum ditugaskan di atas daftar.
2. Tandai baris terkait dengan ikon dan teks, bukan warna saja.
3. Sediakan saringan untuk hanya menampilkan item belum ditugaskan.
4. Nonaktifkan tombol hitung selama masih ada item tanpa peserta, dengan alasan yang terlihat.
5. Sediakan aksi lompat ke item belum ditugaskan berikutnya.
6. Perbarui jumlah dan status tombol setelah setiap penugasan, termasuk saat offline.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Jumlah item belum ditugaskan terlihat
- [ ] Penanda memakai ikon dan teks
- [ ] Saringan hanya menampilkan item belum ditugaskan
- [ ] Tombol hitung nonaktif dengan alasan jelas
- [ ] Status berubah setelah item ditugaskan

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: biarkan satu item tanpa peserta, coba tekan hitung, lalu tugaskan dan coba lagi.
```

# Hitung Pembagian

Diskon, biaya layanan, dan pajak dibagi proporsional, lalu total tiap orang ditampilkan dengan pilihan pembulatan.

### Tujuan
Menghitung bagian tiap orang secara adil, termasuk biaya tambahan dan pilihan pembulatan.

### Yang dibutuhkan
- Total dasar tiap orang dari item yang ditugaskan
- Diskon, biaya layanan, dan pajak dialokasikan proporsional terhadap nilai pesanan
- Jumlah semua bagian sama dengan total tagihan
- Peringatan bila masih ada item tanpa peserta
- Rincian per orang dapat dibuka untuk memeriksa asal angka
- Pilihan nominal apa adanya atau bulat ke atas ke kelipatan lima ratus rupiah, dengan selisih ditampilkan terpisah

## Task

### 1. Hitung pembagian proporsional

Mesin hitung membagi diskon, biaya layanan, dan pajak proporsional terhadap nilai pesanan.

**Prompt:**

```
Konteks proyek
- Fitur: Hitung Pembagian
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Membangun mesin hitung yang membagi nilai dasar, diskon, biaya layanan, dan pajak secara proporsional serta menjamin jumlah seluruh bagian sama dengan total tagihan. Pekerjaan dianggap selesai bila perhitungan terbukti lewat pengujian satuan, termasuk peserta tanpa pesanan.

Ruang lingkup
- Sentuh: fungsi hitung murni dan pengujian satuannya.
- Jangan sentuh: tampilan layar, penyimpanan, dan teks rekap.

Langkah
1. Hitung nilai dasar tiap peserta dari item yang ditugaskan, dibagi rata bila item dimiliki beberapa peserta.
2. Bagi diskon, biaya layanan, dan pajak sesuai porsi nilai dasar masing-masing.
3. Gunakan bilangan bulat rupiah dan bagi sisa pembulatan ke peserta dengan nilai dasar terbesar agar jumlah tetap sama.
4. Tangani peserta tanpa item, tagihan tanpa biaya tambahan, dan diskon yang menghabiskan seluruh nilai dasar.
5. Kembalikan rincian per peserta: dasar, diskon, layanan, pajak, dan total.
6. Tulis pengujian untuk pembagian rata, sisa satu rupiah, dan total nol.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Jumlah total semua peserta sama dengan total tagihan
- [ ] Diskon dan biaya terbagi sesuai porsi pesanan
- [ ] Peserta tanpa item mendapat nilai nol
- [ ] Sisa pembulatan dibagikan tanpa mengubah total
- [ ] Pengujian satuan mencakup kasus batas

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: buat tagihan contoh dengan tiga peserta dan satu item bersama, lalu periksa jumlah rincian sama dengan total.
```

### 2. Tampilkan total per peserta

Layar ringkasan menampilkan total tiap peserta, rincian asal angka, dan peringatan item belum ditugaskan.

**Prompt:**

```
Konteks proyek
- Fitur: Hitung Pembagian
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menampilkan total tiap peserta beserta rincian asal angka dan peringatan bila masih ada item tanpa peserta. Pekerjaan dianggap selesai bila rincian dapat dibuka dan setiap barisnya menjumlah ke total peserta.

Ruang lingkup
- Sentuh: layar ringkasan pembagian, rincian per peserta, dan pemeriksaan total.
- Jangan sentuh: pilihan pembulatan dan penyusunan teks rekap.

Langkah
1. Tampilkan daftar peserta dengan total masing-masing, diurutkan sesuai daftar peserta.
2. Sediakan rincian yang dapat dibuka berisi dasar, diskon, layanan, dan pajak.
3. Tampilkan total keseluruhan dan bandingkan dengan total tagihan.
4. Tampilkan peringatan bila ada item tanpa peserta dan arahkan ke penyelesaian.
5. Tangani keadaan kosong saat belum ada peserta atau item.
6. Format rupiah dengan pemisah ribuan Indonesia dan pastikan label pembaca layar menyebut nama peserta.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Total tiap peserta tampil
- [ ] Rincian menjumlah ke total peserta
- [ ] Total keseluruhan sama dengan total tagihan
- [ ] Peringatan item tanpa peserta muncul
- [ ] Pembaca layar menyebut nama dan total

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: buka rincian dua peserta, jumlahkan manual, lalu bandingkan dengan total yang tampil.
```

### 3. Tambahkan pilihan nominal bulat

Mode nominal bulat membulatkan total tiap peserta ke atas ke kelipatan lima ratus rupiah.

**Prompt:**

```
Konteks proyek
- Fitur: Hitung Pembagian
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menambahkan pilihan nominal apa adanya atau bulat ke atas ke kelipatan lima ratus rupiah per peserta, dengan selisih yang ditampilkan terpisah dan tersimpan pada tagihan. Pekerjaan dianggap selesai bila pilihan tetap berlaku setelah tagihan dibuka kembali.

Ruang lingkup
- Sentuh: tombol pilihan mode nominal, fungsi pembulatan, dan penyimpanan mode pada tagihan.
- Jangan sentuh: teks rekap dan pengiriman ke aplikasi lain.

Langkah
1. Tampilkan pilihan dua mode: apa adanya dan bulat.
2. Bulatkan total tiap peserta ke atas ke kelipatan lima ratus rupiah; jangan membulatkan harga item.
3. Hitung selisih sebagai jumlah total bulat dikurangi total tagihan dan tampilkan sebagai baris tersendiri.
4. Simpan mode pada tagihan dan terapkan lagi saat tagihan dibuka.
5. Pastikan rincian peserta ikut menyesuaikan tanpa mengubah nilai dasar.
6. Tambahkan pengujian untuk angka tepat kelipatan, angka di bawah kelipatan, dan tagihan tanpa biaya tambahan.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Dua mode nominal tersedia
- [ ] Pembulatan selalu ke atas ke kelipatan lima ratus
- [ ] Selisih pembulatan tampil terpisah
- [ ] Mode tersimpan setelah tagihan dibuka ulang
- [ ] Pengujian satuan mencakup kasus batas

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: ubah total peserta menjadi angka seperti 12.300, pilih mode bulat, lalu periksa hasil dan selisihnya.
```

# Rekap Siap Bagikan

Hasil pembagian disusun menjadi teks rapi yang bisa disalin atau dikirim langsung ke grup WhatsApp.

### Tujuan
Membagikan hasil pembagian ke grup tanpa mengetik ulang.

### Yang dibutuhkan
- Ringkasan berisi nama tempat, tanggal, total, dan bagian tiap orang
- Teks memakai pemisah ribuan Indonesia dan menyebut mode pembulatan
- Tombol salin menyalin seluruh teks ke papan klip
- Tombol bagikan membuka daftar aplikasi termasuk WhatsApp
- Bila berbagi gagal, teks tetap dapat disalin manual
- Teks tetap terbaca di layar kecil dan saat ukuran huruf diperbesar

## Task

### 1. Susun teks rekap pembagian

Teks rekap memuat tempat, tanggal, total, mode pembulatan, dan bagian tiap orang.

**Prompt:**

```
Konteks proyek
- Fitur: Rekap Siap Bagikan
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menyusun teks rekap berisi nama tempat, tanggal, total, mode pembulatan, dan bagian tiap orang dengan format rupiah Indonesia. Pekerjaan dianggap selesai bila teks dapat dipratinjau dan isinya sama dengan angka di layar.

Ruang lingkup
- Sentuh: penyusun teks rekap dan pratinjau teks.
- Jangan sentuh: papan klip, lembar berbagi, dan penyimpanan tagihan.

Langkah
1. Buat fungsi penyusun teks yang menerima data tagihan dan hasil pembagian.
2. Tampilkan nama tempat, tanggal dalam format Indonesia, total tagihan, dan mode pembulatan.
3. Tulis satu baris per peserta dengan nama dan nominal, memakai pemisah ribuan Indonesia.
4. Tambahkan baris selisih pembulatan bila mode bulat aktif.
5. Tangani nama panjang dan tagihan tanpa nama tempat tanpa memotong teks secara aneh.
6. Tampilkan pratinjau yang dapat digulir dan pastikan teks tetap terbaca saat ukuran huruf diperbesar.
7. Tambahkan pengujian untuk isi teks, format tanggal, dan mode pembulatan.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Teks memuat tempat, tanggal, total, dan semua peserta
- [ ] Format rupiah dan tanggal Indonesia benar
- [ ] Mode pembulatan disebut
- [ ] Selisih pembulatan muncul saat mode bulat
- [ ] Pratinjau terbaca saat huruf diperbesar

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: susun rekap tiga peserta, periksa teks, lalu bandingkan dengan angka di layar ringkasan.
```

### 2. Salin dan bagikan rekap ke WhatsApp

Tombol salin dan bagikan memakai papan klip serta lembar berbagi bawaan perangkat.

**Prompt:**

```
Konteks proyek
- Fitur: Rekap Siap Bagikan
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menyediakan tombol salin dan bagikan untuk teks rekap, memakai papan klip dan lembar berbagi bawaan perangkat. Pekerjaan dianggap selesai bila teks tersalin, lembar berbagi terbuka, dan kegagalan berbagi tetap menyisakan jalan salin manual.

Ruang lingkup
- Sentuh: tombol salin, tombol bagikan, dan pesan hasil.
- Jangan sentuh: isi teks rekap dan perhitungan pembagian.

Langkah
1. Hubungkan tombol salin ke papan klip perangkat dan tampilkan konfirmasi singkat.
2. Buka lembar berbagi bawaan agar pengguna dapat memilih WhatsApp atau aplikasi lain.
3. Tangani pembatalan lembar berbagi tanpa pesan galat.
4. Bila berbagi gagal, tampilkan pesan dan tawarkan salin manual.
5. Pastikan kedua aksi bekerja tanpa jaringan karena hanya memakai isi perangkat.
6. Tambahkan pengujian dengan tiruan papan klip dan lembar berbagi.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Teks tersalin ke papan klip
- [ ] Lembar berbagi terbuka dari tombol bagikan
- [ ] Pembatalan tidak menampilkan galat
- [ ] Kegagalan berbagi menawarkan salin manual
- [ ] Kedua aksi bekerja saat offline

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: salin teks lalu tempel di aplikasi catatan; buka lembar berbagi dan pilih WhatsApp.
```

# Riwayat Tagihan

Tagihan lama tersimpan dan dapat dibuka, diubah, atau dihapus beserta fotonya kapan saja.

### Tujuan
Membuka kembali tagihan lama untuk dicek atau dibagikan ulang.

### Yang dibutuhkan
- Daftar tagihan terbaru dengan nama tempat, tanggal, dan total
- Buka tagihan untuk melihat item, peserta, dan hasil pembagian
- Ubah tagihan lama lalu simpan perubahan
- Hapus tagihan beserta fotonya dengan konfirmasi
- Tanda jelas untuk tagihan yang belum selesai atau belum tersinkron
- Daftar tetap dapat dibuka saat offline dari salinan lokal

## Task

### 1. Tampilkan dan buka riwayat tagihan

Daftar tagihan terbaru dimuat dari server dengan salinan lokal, lalu dapat dibuka untuk melihat rincian.

**Prompt:**

```
Konteks proyek
- Fitur: Riwayat Tagihan
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menampilkan riwayat tagihan dari server dengan salinan lokal untuk dibuka saat offline, lengkap dengan status draf, siap, atau belum tersinkron. Pekerjaan dianggap selesai bila pengguna hanya melihat tagihannya sendiri dan dapat membuka rincian.

Ruang lingkup
- Sentuh: layar riwayat, pemuatan bertahap, salinan lokal, dan pembukaan rincian.
- Jangan sentuh: penghapusan tagihan dan foto.

Langkah
1. Muat tagihan milik sesi dari server dengan urutan terbaru, dua puluh per halaman.
2. Simpan salinan ringkas di perangkat agar daftar tetap terbuka saat offline.
3. Tampilkan nama tempat, tanggal, total, dan status setiap tagihan.
4. Buka rincian tagihan dari daftar tanpa memuat ulang seluruh data bila salinan lokal masih segar.
5. Sediakan tarik untuk menyegarkan, keadaan kosong, memuat, dan gagal.
6. Tandai tagihan yang belum tersinkron dan coba kirim ulang saat jaringan kembali.
7. Pastikan aturan akses baris mencegah tagihan sesi lain muncul.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Daftar menampilkan tagihan terbaru milik sesi
- [ ] Rincian dapat dibuka dari daftar
- [ ] Daftar tetap terbuka saat offline
- [ ] Status tagihan terlihat jelas
- [ ] Tagihan sesi lain tidak muncul

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: buat dua tagihan, buka riwayat, matikan jaringan, lalu buka kembali salah satu tagihan.
```

### 2. Hapus tagihan beserta foto struk

Penghapusan tagihan meminta konfirmasi, membersihkan data terkait, dan menghapus foto struk.

**Prompt:**

```
Konteks proyek
- Fitur: Riwayat Tagihan
- Stack: Expo (React Native + TypeScript), Supabase (auth anonim, PostgreSQL, penyimpanan foto), dan layanan server DeepSeek (jangan ganti).
- Fondasi sudah ada: proyek Expo, sesi anonim, tabel dengan aturan akses baris, penyimpanan foto, komponen tampilan, dan konfigurasi pengujian. JANGAN membuat ulang fondasi, autentikasi, database, UI kit, atau template.

Konteks platform
- Expo/React Native, target Android dan iOS.
- Sesi disimpan di SecureStore/Keychain, bukan AsyncStorage biasa.
- Tangani izin ditolak dan kondisi offline sebagai jalur normal.

Tujuan
Menghapus tagihan beserta item, peserta, penugasan, dan foto struk setelah konfirmasi. Pekerjaan dianggap selesai bila tidak ada data tersisa, tagihan lain tidak terpengaruh, dan kegagalan sebagian dapat dicoba ulang.

Ruang lingkup
- Sentuh: aksi hapus tagihan, konfirmasi, pembersihan data terkait, dan penghapusan foto.
- Jangan sentuh: pembuatan tagihan dan tampilan rincian.

Langkah
1. Tampilkan konfirmasi berisi nama dan total tagihan yang akan dihapus.
2. Hapus item, peserta, dan penugasan terkait dalam satu urutan yang aman.
3. Hapus foto struk dari folder penyimpanan pemilik setelah data tagihan terhapus.
4. Bila penghapusan foto gagal, tandai sisa berkas dan sediakan percobaan ulang tanpa menggagalkan seluruh aksi.
5. Hapus salinan lokal dan perbarui daftar riwayat segera.
6. Saat offline, masukkan penghapusan ke antrean dan tampilkan status menunggu.
7. Pastikan sesi lain tidak dapat menghapus tagihan yang bukan miliknya.

Batasan
- Tanpa dependency baru kecuali yang sudah tersedia di fondasi.
- Tanpa mengubah bentuk data yang dipakai fitur lain.
- Tanpa menulis kunci rahasia atau isi berkas lingkungan.

Kriteria penerimaan
- [ ] Konfirmasi menyebut nama dan total tagihan
- [ ] Item, peserta, dan penugasan ikut terhapus
- [ ] Foto struk terhapus dari penyimpanan
- [ ] Tagihan lain tidak terpengaruh
- [ ] Penghapusan saat offline masuk antrean

Verifikasi
- npx tsc --noEmit
- npm test
- npx expo-doctor

- Coba manual: hapus satu tagihan, periksa daftar, lalu pastikan foto tidak dapat dibuka lagi.
```

