-- Supabase cloud memasang pgcrypto di schema `extensions`.
-- Sertakan `extensions` di search_path agar `gen_random_bytes` ditemukan.
-- Jalankan setelah 0006.

alter function public.configure_bill_share(uuid, boolean, boolean, boolean, boolean)
  set search_path = public, extensions;
