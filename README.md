# PatunganAI

Aplikasi mobile pembagi tagihan berbasis AI. Foto struk, tentukan pemesan tiap item, lalu bagikan rekap ke WhatsApp. Tanpa layar registrasi: setiap perangkat memakai sesi anonim Supabase yang terisolasi dengan aturan akses baris.

Tampilan memakai design system fintech modern: permukaan putih bersih, aksen emerald, tipografi angka tabular, bottom navigation, sticky action bar, avatar inisial, segmented control pembulatan, serta animasi transisi ringan.

## Stack

- Expo SDK 58 + React Native + TypeScript
- Supabase: Anonymous Auth, PostgreSQL, Storage, Edge Function
- DeepSeek dipanggil dari Edge Function, bukan dari aplikasi
- Jest + jest-expo untuk pengujian

## Menyiapkan

1. Pasang dependency:

   ```bash
   npm install
   ```

2. Buat proyek Supabase, lalu jalankan `supabase/migrations/0001_init.sql` di SQL Editor. Berkas ini membuat tabel, aturan akses baris, folder foto privat `receipts`, dan izin tabel untuk peran `authenticated`.

   Bila `0001_init.sql` sudah pernah dijalankan sebelum izin tabel ditambahkan, jalankan juga `supabase/migrations/0002_grants.sql`. Jalankan `supabase/migrations/0003_save_extraction.sql` agar hasil bacaan struk tersimpan secara atomik, `supabase/migrations/0004_sync_participants.sql` untuk sinkronisasi daftar peserta, lalu `supabase/migrations/0005_sync_assignments.sql` untuk penugasan item.

3. Salin `.env.example` menjadi `.env`, lalu isi:

   ```text
   EXPO_PUBLIC_SUPABASE_URL=...
   EXPO_PUBLIC_SUPABASE_ANON_KEY=...
   ```

   Jangan commit `.env`.

4. Jalankan aplikasi:

   ```bash
   npm start
   ```

   Tanpa `.env`, aplikasi tetap menyala dan menampilkan panduan konfigurasi.

5. Deploy layanan bacaan struk dan simpan kunci DeepSeek sebagai rahasia Edge Function:

   ```bash
   npx supabase link --project-ref <project-ref>
   npx supabase functions deploy extract-receipt
   npx supabase secrets set DEEPSEEK_API_KEY=...
   ```

   Kunci tidak boleh masuk ke aplikasi, `.env`, atau log. Edge Function memakai model `deepseek-flash` dengan input gambar dan mengembalikan JSON terstruktur.

## Perintah

```bash
npm run typecheck   # tsc --noEmit
npm test            # jest
npm run check:edge  # deno check Edge Function
npm run test:edge   # deno test Edge Function
npx expo-doctor     # pemeriksaan konfigurasi Expo
```

## Struktur

```text
App.tsx                 navigasi akar
src/components/         komponen tampilan dasar
src/lib/                env, sesi aman, Supabase, tipe domain
src/screens/            layar aplikasi
supabase/migrations/    skema database + RLS + storage
plans/splitapp/         PRD, fitur, roadmap, dan task
```

## Alur kerja

Rencana ada di `plans/splitapp/`. Kerjakan satu task per giliran sesuai urutan `tasks/index.json`, jalankan semua perintah verifikasi, lalu ubah status task menjadi `done` setelah lulus.
