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
