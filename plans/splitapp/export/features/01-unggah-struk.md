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
