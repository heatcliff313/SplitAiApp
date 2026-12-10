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
