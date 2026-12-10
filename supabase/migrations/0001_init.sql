-- SplitApp MVP — skema awal, aturan akses baris, dan penyimpanan foto.
-- Jalankan seluruh berkas ini di SQL Editor Supabase sebelum memakai aplikasi.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text check (title is null or char_length(title) between 1 and 80),
  bill_date date not null default current_date,
  subtotal integer not null default 0 check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  service_charge integer not null default 0 check (service_charge >= 0),
  tax integer not null default 0 check (tax >= 0),
  total integer not null default 0 check (total >= 0),
  rounding_mode text not null default 'raw' check (rounding_mode in ('raw', 'round')),
  status text not null default 'draft' check (status in ('draft', 'ready', 'shared')),
  receipt_path text,
  ai_meta jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bill_items (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  qty integer not null default 1 check (qty between 1 and 99),
  unit_price integer not null default 0 check (unit_price >= 0),
  line_total integer generated always as (qty * unit_price) stored,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (bill_id, name)
);

create table if not exists public.item_assignments (
  item_id uuid not null references public.bill_items(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, participant_id)
);

create index if not exists bills_owner_created_idx
  on public.bills (owner_id, created_at desc);
create index if not exists bill_items_bill_position_idx
  on public.bill_items (bill_id, position);
create index if not exists participants_bill_position_idx
  on public.participants (bill_id, position);
create index if not exists item_assignments_participant_idx
  on public.item_assignments (participant_id);

drop trigger if exists bills_set_updated_at on public.bills;
create trigger bills_set_updated_at
before update on public.bills
for each row execute function public.set_updated_at();

alter table public.bills enable row level security;
alter table public.bill_items enable row level security;
alter table public.participants enable row level security;
alter table public.item_assignments enable row level security;

drop policy if exists "bills_select_own" on public.bills;
create policy "bills_select_own"
  on public.bills for select
  using (owner_id = auth.uid());

drop policy if exists "bills_insert_own" on public.bills;
create policy "bills_insert_own"
  on public.bills for insert
  with check (owner_id = auth.uid());

drop policy if exists "bills_update_own" on public.bills;
create policy "bills_update_own"
  on public.bills for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "bills_delete_own" on public.bills;
create policy "bills_delete_own"
  on public.bills for delete
  using (owner_id = auth.uid());

drop policy if exists "bill_items_all_own" on public.bill_items;
create policy "bill_items_all_own"
  on public.bill_items for all
  using (
    exists (
      select 1 from public.bills b
      where b.id = bill_items.bill_id and b.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.bills b
      where b.id = bill_items.bill_id and b.owner_id = auth.uid()
    )
  );

drop policy if exists "participants_all_own" on public.participants;
create policy "participants_all_own"
  on public.participants for all
  using (
    exists (
      select 1 from public.bills b
      where b.id = participants.bill_id and b.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.bills b
      where b.id = participants.bill_id and b.owner_id = auth.uid()
    )
  );

drop policy if exists "item_assignments_all_own" on public.item_assignments;
create policy "item_assignments_all_own"
  on public.item_assignments for all
  using (
    exists (
      select 1
      from public.bill_items i
      join public.bills b on b.id = i.bill_id
      where i.id = item_assignments.item_id and b.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.bill_items i
      join public.bills b on b.id = i.bill_id
      where i.id = item_assignments.item_id and b.owner_id = auth.uid()
    )
  );

-- Foto struk: privat, satu folder per pemilik sesi.
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

drop policy if exists "receipts_select_own" on storage.objects;
create policy "receipts_select_own"
  on storage.objects for select
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "receipts_insert_own" on storage.objects;
create policy "receipts_insert_own"
  on storage.objects for insert
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "receipts_update_own" on storage.objects;
create policy "receipts_update_own"
  on storage.objects for update
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "receipts_delete_own" on storage.objects;
create policy "receipts_delete_own"
  on storage.objects for delete
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

-- Peran authenticated (sesi anonim) perlu izin tabel; RLS tetap membatasi baris.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.bills to authenticated;
grant select, insert, update, delete on public.bill_items to authenticated;
grant select, insert, update, delete on public.participants to authenticated;
grant select, insert, update, delete on public.item_assignments to authenticated;
