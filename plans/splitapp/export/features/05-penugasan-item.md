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
