# PatunganAI

![Expo SDK](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth%20%2B%20Storage-3FCF8E?logo=supabase&logoColor=white)
![DeepSeek](https://img.shields.io/badge/AI-DeepSeek%20deepseek--flash-4D6BFE)
![Tests](https://img.shields.io/badge/tests-169%20passing-brightgreen)

Aplikasi mobile pembagi tagihan berbasis AI. Cukup foto struk, tentukan pemesan tiap item, lalu bagikan rekap ke WhatsApp — tanpa perlu daftar akun.

> **Tanpa registrasi:** setiap perangkat otomatis memakai sesi anonim Supabase yang terisolasi lewat Row Level Security (RLS).

---

## Fitur

- **Scan struk dengan AI** — foto dari kamera atau galeri, gambar dikompresi (maks. 2200 px, kualitas 0,9) lalu dibaca DeepSeek `deepseek-flash` melalui Edge Function.
- **Koreksi hasil bacaan** — edit item, tambah/hapus item, koreksi pajak, servis, diskon, dan biaya lain sebelum dibagi.
- **Peserta fleksibel** — quick-add dari teman rutin atau riwayat peserta, avatar inisial warna otomatis.
- **Bagi pesanan cepat** — pilih peserta di bar sticky lalu ketuk item; dukung item dibagi rata beberapa orang, tombol **Bagi Rata Semua**, filter item belum ditugaskan.
- **Pembulatan transparan** — mode **Eksak**, **Rp 100**, **Rp 500**, **Rp 1.000** dengan banner selisih pembulatan.
- **Rekap siap kirim** — accordion per peserta, salin teks atau bagikan via share sheet, info rekening/e-wallet ikut masuk ke pesan.
- **Riwayat & hapus massal** — pencarian, total patungan bulan ini, mode pilih dengan long-press, hapus beberapa tagihan sekaligus beserta foto di storage.
- **Offline-friendly** — antrean unggah ulang, draft perubahan, dan pending deletion diproses otomatis saat aplikasi aktif kembali.
- **Pengaturan lokal** — pembulatan default, teman rutin, dan info pembayaran tersimpan di perangkat.

## Alur aplikasi

```text
Home ──► Scan Struk ──► Review Struk ──► Peserta ──► Bagi Pesanan ──► Ringkasan
 │            ▲              │              │             │              │
 │            └─ Proses ulang foto         │             │              ▼
 │                    Edit item / biaya ────┘             └──► Bagikan ke WhatsApp
 └──► Riwayat / Pengaturan
```

## Stack

| Lapisan | Teknologi |
| --- | --- |
| Mobile | Expo SDK 58, React Native 0.88, React 19, TypeScript 6 |
| Navigasi | React Navigation 7 (`native-stack`) |
| Desain | Design system sendiri di `src/theme.ts` + `src/components/ui/` (tanpa UI kit) |
| Backend | Supabase: PostgreSQL + RLS, Anonymous Auth, Storage privat |
| AI | Supabase Edge Function (Deno) → DeepSeek `deepseek-flash` |
| Lokal | AsyncStorage, Expo SecureStore (Keychain/Keystore) |
| Testing | Jest 30 + jest-expo + React Native Testing Library |

## Struktur proyek

```text
App.tsx                       navigasi akar + pemroses antrean offline
src/
  theme.ts                    palet, tipografi, radius, shadow
  components/                 komponen dasar (Card, Button, Badge, Notice, Screen)
  components/ui/              Avatar, Money, SegmentedControl, BottomNav, dll.
  screens/                    layar aplikasi
  lib/
    split.ts                  mesin hitung pembagian (murni, tanpa dependensi UI)
    rounding.ts               pembulatan tampilan tanpa mengubah mesin hitung
    bills.ts / participants.ts / assignments.ts
    receipt*.ts               pilih, kompresi, pipeline, dan baca foto struk
    *Drafts.ts, pending*.ts   antrean offline dan sinkronisasi
    settings.ts, shareText.ts, format.ts
  navigation/types.ts         tipe rute
supabase/
  migrations/                 0001–0005 skema, RLS, storage, RPC
  functions/extract-receipt/  Edge Function + unit test Deno
plans/splitapp/               PRD, roadmap, fitur, dan task
```

## Prasyarat

- Node.js 20+ dan npm
- Proyek Supabase (cloud atau lokal via Supabase CLI)
- Akun DeepSeek + API key untuk Edge Function
- Opsional: Supabase CLI, Deno 2.x (`npm run check:edge` / `test:edge`)

## Menyiapkan

### 1. Instal dependency

```bash
npm install
```

### 2. Siapkan database Supabase

Jalankan migrasi berurutan di SQL Editor Supabase atau lewat CLI (`supabase db push`):

| Berkas | Isi |
| --- | --- |
| `0001_init.sql` | Tabel, RLS, bucket privat `receipts`, izin `authenticated` |
| `0002_grants.sql` | Izin tabel tambahan untuk instalasi lama |
| `0003_save_extraction.sql` | Simpan hasil ekstraksi struk secara atomik |
| `0004_sync_participants.sql` | Sinkronisasi daftar peserta |
| `0005_sync_assignments.sql` | Sinkronisasi penugasan item |

### 3. Konfigurasi environment

Salin `.env.example` menjadi `.env` lalu isi:

```text
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable/anon key>
```

> Jangan commit `.env`. Kunci DeepSeek **tidak** disimpan di aplikasi maupun `.env`; simpan sebagai secret Edge Function.

### 4. Deploy Edge Function

```bash
npx supabase link --project-ref <project-ref>
npx supabase functions deploy extract-receipt
npx supabase secrets set DEEPSEEK_API_KEY=<api-key>
```

Edge Function mengirim gambar struk ke DeepSeek dan mengembalikan JSON terstruktur; kunci API hanya tersedia di server Supabase.

### 5. Jalankan aplikasi

```bash
npm start
```

Tanpa `.env`, aplikasi tetap terbuka dan menampilkan panduan konfigurasi.

Buka di perangkat dengan **Expo Go** (Android/iOS):

- Wi-Fi sama: `npm start` lalu scan QR.
- Jaringan terisolasi / beda subnet:
  ```bash
  npm run start:tunnel
  ```
  lalu buka URL `exp://...` yang muncul (QR di terminal).

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm start` | Dev server Expo (LAN) |
| `npm run start:clear` | Dev server dengan cache bersih |
| `npm run start:tunnel` | Dev server via tunnel ngrok (Expo Go) |
| `npm run typecheck` | Pemeriksaan TypeScript |
| `npm test` | Unit & component test (Jest) |
| `npm run check:edge` | Type-check Edge Function (Deno) |
| `npm run test:edge` | Unit test Edge Function (Deno) |
| `npx expo-doctor` | Pemeriksaan konfigurasi Expo |
| `npx expo export --platform android` | Uji bundel produksi Android |

## Pengujian

```text
TypeScript             PASS
Jest                   169 tes / 32 suite PASS
expo-doctor            20/20 PASS
Edge Function (Deno)   PASS
Android export         PASS (~3,1 MB Hermes bytecode)
```

## Keamanan data

- Setiap perangkat memakai **sesi anonim Supabase**; tidak ada halaman login.
- Semua tabel dilindungi **RLS** berdasarkan `auth.uid()`, sehingga data antar perangkat tidak saling terlihat.
- Bucket foto `receipts` bersifat **privat** dan diakses lewat signed URL.
- Hanya **publishable/anon key** yang ada di sisi client; `DEEPSEEK_API_KEY` hanya di secret Edge Function.
- Sesi disimpan di SecureStore/Keychain (dipecah per 1800 karakter agar aman di semua perangkat).

## Build aplikasi

Untuk distribusi (APK/AAB/IPA) gunakan **EAS Build**:

```bash
npx eas-cli build --platform android
npx eas-cli build --platform ios   # butuh akun Apple Developer
```

`app.json` sudah memuat `bundleIdentifier`/`package` `com.splitapp.mobile`, izin kamera/galeri, dan plugin Expo yang dibutuhkan.

## Rencana & dokumentasi

- `plans/splitapp/prd.md` — PRD lengkap
- `plans/splitapp/roadmap.md` — roadmap MVP
- `plans/splitapp/export/features/` — spesifikasi tiap fitur
- `plans/splitapp/tasks/index.json` — daftar task (18/18 selesai)
