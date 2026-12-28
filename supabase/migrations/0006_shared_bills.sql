-- Mode sharing interaktif lewat token acak (tanpa membuka RLS langsung ke anon).
-- Jalankan setelah 0001 sampai 0005.

alter table public.bills
  add column if not exists share_token text unique,
  add column if not exists share_enabled boolean not null default false,
  add column if not exists share_locked boolean not null default false,
  add column if not exists share_allow_add_items boolean not null default false,
  add column if not exists share_expires_at timestamptz;

alter table public.bill_items
  add column if not exists added_by_guest boolean not null default false,
  add column if not exists added_by_name text
    check (added_by_name is null or char_length(added_by_name) between 1 and 40);

create index if not exists bills_share_token_active_idx
  on public.bills (share_token)
  where share_enabled = true and share_token is not null;

-- Ambil konfigurasi sharing milik sesi owner.
create or replace function public.get_bill_share_config(p_bill_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_bill public.bills%rowtype;
begin
  select * into v_bill
  from public.bills
  where id = p_bill_id and owner_id = auth.uid();

  if not found then
    raise exception 'Tagihan bukan milik sesi ini' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'shareToken', v_bill.share_token,
    'shareEnabled', v_bill.share_enabled,
    'shareLocked', v_bill.share_locked,
    'shareAllowAddItems', v_bill.share_allow_add_items,
    'shareExpiresAt', v_bill.share_expires_at
  );
end;
$$;

-- Owner mengatur toggle mode sharing, kunci, izin tambah item, dan reset token.
create or replace function public.configure_bill_share(
  p_bill_id uuid,
  p_enabled boolean default null,
  p_locked boolean default null,
  p_allow_add_items boolean default null,
  p_regenerate_token boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  v_bill public.bills%rowtype;
  v_token text;
  v_enabled boolean;
  v_locked boolean;
  v_allow_add boolean;
  v_expires_at timestamptz;
  v_status text;
begin
  select * into v_bill
  from public.bills
  where id = p_bill_id and owner_id = auth.uid();

  if not found then
    raise exception 'Tagihan bukan milik sesi ini' using errcode = '42501';
  end if;

  v_enabled := coalesce(p_enabled, v_bill.share_enabled);
  v_locked := coalesce(p_locked, v_bill.share_locked);
  v_allow_add := coalesce(p_allow_add_items, v_bill.share_allow_add_items);
  v_token := v_bill.share_token;
  v_expires_at := v_bill.share_expires_at;
  v_status := v_bill.status;

  if (v_enabled and v_token is null) or coalesce(p_regenerate_token, false) then
    v_token := encode(gen_random_bytes(16), 'hex');
    v_expires_at := now() + interval '7 days';
  elsif v_enabled and (v_expires_at is null or v_expires_at <= now()) then
    v_expires_at := now() + interval '7 days';
  end if;

  if v_enabled then
    v_status := 'shared';
  end if;

  update public.bills set
    share_token = v_token,
    share_enabled = v_enabled,
    share_locked = v_locked,
    share_allow_add_items = v_allow_add,
    share_expires_at = v_expires_at,
    status = v_status
  where id = p_bill_id
  returning * into v_bill;

  return jsonb_build_object(
    'shareToken', v_bill.share_token,
    'shareEnabled', v_bill.share_enabled,
    'shareLocked', v_bill.share_locked,
    'shareAllowAddItems', v_bill.share_allow_add_items,
    'shareExpiresAt', v_bill.share_expires_at
  );
end;
$$;

-- Baca tagihan publik via share_token tanpa mengekspos owner_id/receipt_path/ai_meta penuh.
create or replace function public.get_shared_bill(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text := trim(coalesce(p_token, ''));
  v_bill public.bills%rowtype;
  v_round_increment integer := 0;
  v_raw_increment text;
  v_items jsonb;
  v_participants jsonb;
  v_assignments jsonb;
begin
  if char_length(v_token) < 16 then
    raise exception 'Link sharing tidak valid' using errcode = '22023';
  end if;

  select * into v_bill
  from public.bills
  where share_token = v_token
    and share_enabled = true
    and (share_expires_at is null or share_expires_at > now());

  if not found then
    raise exception 'Link sharing tidak ditemukan atau sudah tidak aktif' using errcode = 'P0002';
  end if;

  if v_bill.ai_meta is not null and jsonb_typeof(v_bill.ai_meta) = 'object' then
    v_raw_increment := v_bill.ai_meta->>'roundIncrement';
    if v_raw_increment in ('100', '500', '1000') then
      v_round_increment := v_raw_increment::integer;
    end if;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', i.id,
      'billId', i.bill_id,
      'name', i.name,
      'qty', i.qty,
      'unitPrice', i.unit_price,
      'lineTotal', i.line_total,
      'position', i.position,
      'addedByGuest', i.added_by_guest,
      'addedByName', i.added_by_name
    ) order by i.position asc, i.created_at asc
  ), '[]'::jsonb)
  into v_items
  from public.bill_items i
  where i.bill_id = v_bill.id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'billId', p.bill_id,
      'name', p.name,
      'position', p.position
    ) order by p.position asc, p.created_at asc
  ), '[]'::jsonb)
  into v_participants
  from public.participants p
  where p.bill_id = v_bill.id;

  select coalesce(jsonb_object_agg(sub.item_id::text, sub.participant_ids), '{}'::jsonb)
  into v_assignments
  from (
    select
      a.item_id,
      jsonb_agg(a.participant_id::text order by a.created_at asc) as participant_ids
    from public.item_assignments a
    join public.bill_items i on i.id = a.item_id
    where i.bill_id = v_bill.id
    group by a.item_id
  ) sub;

  return jsonb_build_object(
    'bill', jsonb_build_object(
      'title', v_bill.title,
      'billDate', v_bill.bill_date,
      'subtotal', v_bill.subtotal,
      'discount', v_bill.discount,
      'serviceCharge', v_bill.service_charge,
      'tax', v_bill.tax,
      'total', v_bill.total,
      'roundingMode', v_bill.rounding_mode,
      'roundIncrement', v_round_increment,
      'status', v_bill.status,
      'shareLocked', v_bill.share_locked,
      'shareAllowAddItems', v_bill.share_allow_add_items,
      'shareExpiresAt', v_bill.share_expires_at,
      'hasReceipt', (v_bill.receipt_path is not null and char_length(trim(v_bill.receipt_path)) > 0)
    ),
    'items', v_items,
    'participants', v_participants,
    'assignments', v_assignments
  );
end;
$$;

-- Tambah peserta baru dari halaman share (atau kembalikan peserta existing jika duplikat).
create or replace function public.add_shared_participant(
  p_token text,
  p_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text := trim(coalesce(p_token, ''));
  v_name text := left(trim(coalesce(p_name, '')), 40);
  v_bill public.bills%rowtype;
  v_existing public.participants%rowtype;
  v_count integer;
  v_next_pos integer;
  v_created public.participants%rowtype;
begin
  if char_length(v_token) < 16 then
    raise exception 'Link sharing tidak valid' using errcode = '22023';
  end if;
  if v_name = '' then
    raise exception 'Nama peserta wajib diisi' using errcode = '22023';
  end if;

  select * into v_bill
  from public.bills
  where share_token = v_token
    and share_enabled = true
    and (share_expires_at is null or share_expires_at > now());

  if not found then
    raise exception 'Link sharing tidak ditemukan atau sudah tidak aktif' using errcode = 'P0002';
  end if;
  if v_bill.share_locked then
    raise exception 'Pembagian sudah dikunci oleh pembuat tagihan' using errcode = '42501';
  end if;

  select * into v_existing
  from public.participants
  where bill_id = v_bill.id and lower(name) = lower(v_name)
  limit 1;

  if found then
    return jsonb_build_object(
      'id', v_existing.id,
      'billId', v_existing.bill_id,
      'name', v_existing.name,
      'position', v_existing.position
    );
  end if;

  select count(*), coalesce(max(position) + 1, 0)
  into v_count, v_next_pos
  from public.participants
  where bill_id = v_bill.id;

  if v_count >= 20 then
    raise exception 'Maksimal 20 peserta per tagihan' using errcode = '22023';
  end if;

  insert into public.participants (bill_id, name, position)
  values (v_bill.id, v_name, v_next_pos)
  returning * into v_created;

  return jsonb_build_object(
    'id', v_created.id,
    'billId', v_created.bill_id,
    'name', v_created.name,
    'position', v_created.position
  );
end;
$$;

-- Klaim/lepas klaim per pasangan (item_id, participant_id) agar aman saat dibuka bersamaan.
create or replace function public.toggle_shared_assignment(
  p_token text,
  p_item_id uuid,
  p_participant_id uuid,
  p_checked boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text := trim(coalesce(p_token, ''));
  v_bill public.bills%rowtype;
begin
  if char_length(v_token) < 16 then
    raise exception 'Link sharing tidak valid' using errcode = '22023';
  end if;

  select * into v_bill
  from public.bills
  where share_token = v_token
    and share_enabled = true
    and (share_expires_at is null or share_expires_at > now());

  if not found then
    raise exception 'Link sharing tidak ditemukan atau sudah tidak aktif' using errcode = 'P0002';
  end if;
  if v_bill.share_locked then
    raise exception 'Pembagian sudah dikunci oleh pembuat tagihan' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.bill_items
    where id = p_item_id and bill_id = v_bill.id
  ) then
    raise exception 'Item tidak ditemukan pada tagihan ini' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.participants
    where id = p_participant_id and bill_id = v_bill.id
  ) then
    raise exception 'Peserta tidak ditemukan pada tagihan ini' using errcode = 'P0002';
  end if;

  if coalesce(p_checked, false) then
    insert into public.item_assignments (item_id, participant_id)
    values (p_item_id, p_participant_id)
    on conflict do nothing;
  else
    delete from public.item_assignments
    where item_id = p_item_id and participant_id = p_participant_id;
  end if;

  return jsonb_build_object(
    'itemId', p_item_id,
    'participantId', p_participant_id,
    'checked', coalesce(p_checked, false)
  );
end;
$$;

-- Tamu menambah item baru (jika diizinkan owner). Subtotal & total dihitung ulang server-side.
create or replace function public.add_shared_item(
  p_token text,
  p_name text,
  p_qty integer,
  p_unit_price integer,
  p_added_by text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text := trim(coalesce(p_token, ''));
  v_name text := left(trim(coalesce(p_name, '')), 80);
  v_added_by text := nullif(left(trim(coalesce(p_added_by, '')), 40), '');
  v_bill public.bills%rowtype;
  v_count integer;
  v_next_pos integer;
  v_created public.bill_items%rowtype;
  v_subtotal integer;
  v_total integer;
begin
  if char_length(v_token) < 16 then
    raise exception 'Link sharing tidak valid' using errcode = '22023';
  end if;
  if v_name = '' then
    raise exception 'Nama item wajib diisi' using errcode = '22023';
  end if;
  if p_qty is null or p_qty < 1 or p_qty > 99 then
    raise exception 'Jumlah harus 1 sampai 99' using errcode = '22023';
  end if;
  if p_unit_price is null or p_unit_price < 0 or p_unit_price > 100000000 then
    raise exception 'Harga satuan tidak valid' using errcode = '22023';
  end if;

  select * into v_bill
  from public.bills
  where share_token = v_token
    and share_enabled = true
    and (share_expires_at is null or share_expires_at > now());

  if not found then
    raise exception 'Link sharing tidak ditemukan atau sudah tidak aktif' using errcode = 'P0002';
  end if;
  if v_bill.share_locked then
    raise exception 'Pembagian sudah dikunci oleh pembuat tagihan' using errcode = '42501';
  end if;
  if not v_bill.share_allow_add_items then
    raise exception 'Pembuat tagihan tidak mengizinkan penambahan item baru' using errcode = '42501';
  end if;

  select count(*), coalesce(max(position) + 1, 0)
  into v_count, v_next_pos
  from public.bill_items
  where bill_id = v_bill.id;

  if v_count >= 60 then
    raise exception 'Maksimal 60 item per tagihan' using errcode = '22023';
  end if;

  insert into public.bill_items (
    bill_id, name, qty, unit_price, position, added_by_guest, added_by_name
  )
  values (
    v_bill.id, v_name, p_qty, p_unit_price, v_next_pos, true, v_added_by
  )
  returning * into v_created;

  select coalesce(sum(line_total), 0)
  into v_subtotal
  from public.bill_items
  where bill_id = v_bill.id;

  v_total := greatest(0, v_subtotal - v_bill.discount + v_bill.service_charge + v_bill.tax);

  update public.bills set
    subtotal = v_subtotal,
    total = v_total
  where id = v_bill.id;

  return jsonb_build_object(
    'item', jsonb_build_object(
      'id', v_created.id,
      'billId', v_created.bill_id,
      'name', v_created.name,
      'qty', v_created.qty,
      'unitPrice', v_created.unit_price,
      'lineTotal', v_created.line_total,
      'position', v_created.position,
      'addedByGuest', v_created.added_by_guest,
      'addedByName', v_created.added_by_name
    ),
    'subtotal', v_subtotal,
    'total', v_total
  );
end;
$$;

revoke all on function public.get_bill_share_config(uuid) from public;
revoke all on function public.configure_bill_share(uuid, boolean, boolean, boolean, boolean) from public;
revoke all on function public.get_shared_bill(text) from public;
revoke all on function public.add_shared_participant(text, text) from public;
revoke all on function public.toggle_shared_assignment(text, uuid, uuid, boolean) from public;
revoke all on function public.add_shared_item(text, text, integer, integer, text) from public;

grant execute on function public.get_bill_share_config(uuid) to authenticated;
grant execute on function public.configure_bill_share(uuid, boolean, boolean, boolean, boolean) to authenticated;
grant execute on function public.get_shared_bill(text) to anon, authenticated;
grant execute on function public.add_shared_participant(text, text) to anon, authenticated;
grant execute on function public.toggle_shared_assignment(text, uuid, uuid, boolean) to anon, authenticated;
grant execute on function public.add_shared_item(text, text, integer, integer, text) to anon, authenticated;
