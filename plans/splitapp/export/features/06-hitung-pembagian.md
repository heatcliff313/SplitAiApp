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
