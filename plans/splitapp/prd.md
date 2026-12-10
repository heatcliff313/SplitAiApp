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
