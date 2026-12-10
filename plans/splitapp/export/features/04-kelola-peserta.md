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
