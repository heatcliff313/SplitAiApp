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
