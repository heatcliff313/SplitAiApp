-- Jalankan berkas ini bila 0001_init.sql sudah pernah dijalankan sebelum
-- izin tabel untuk peran authenticated ditambahkan.
-- RLS tetap membatasi setiap baris ke pemilik sesi.

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.bills to authenticated;
grant select, insert, update, delete on public.bill_items to authenticated;
grant select, insert, update, delete on public.participants to authenticated;
grant select, insert, update, delete on public.item_assignments to authenticated;
