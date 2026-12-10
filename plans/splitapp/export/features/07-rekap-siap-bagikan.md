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
