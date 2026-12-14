-- Sinkronisasi penugasan item secara atomik untuk satu tagihan.
-- Jalankan setelah 0001 sampai 0004.

create or replace function public.sync_item_assignments(
  p_bill_id uuid,
  p_assignments jsonb
)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid;
  v_item jsonb;
  v_item_id uuid;
  v_participant_id uuid;
  v_count integer := 0;
begin
  select owner_id into v_owner
  from public.bills
  where id = p_bill_id;

  if v_owner is null or v_owner <> auth.uid() then
    raise exception 'Tagihan bukan milik sesi ini' using errcode = '42501';
  end if;

  if p_assignments is null or jsonb_typeof(p_assignments) <> 'array' then
    raise exception 'Payload penugasan tidak valid' using errcode = '22023';
  end if;

  delete from public.item_assignments
  where item_id in (
    select id from public.bill_items where bill_id = p_bill_id
  );

  for v_item in
    select * from jsonb_array_elements(p_assignments)
  loop
    v_item_id := nullif(v_item->>'item_id', '')::uuid;

    if v_item_id is null or not exists (
      select 1 from public.bill_items
      where id = v_item_id and bill_id = p_bill_id
    ) then
      raise exception 'Item tidak ditemukan pada tagihan ini' using errcode = 'P0002';
    end if;

    if jsonb_typeof(v_item->'participant_ids') <> 'array' then
      raise exception 'Daftar peserta penugasan tidak valid' using errcode = '22023';
    end if;

    for v_participant_id in
      select value::uuid from jsonb_array_elements_text(v_item->'participant_ids')
    loop
      if not exists (
        select 1 from public.participants
        where id = v_participant_id and bill_id = p_bill_id
      ) then
        raise exception 'Peserta tidak ditemukan pada tagihan ini' using errcode = 'P0002';
      end if;

      insert into public.item_assignments (item_id, participant_id)
      values (v_item_id, v_participant_id)
      on conflict do nothing;

      if found then
        v_count := v_count + 1;
      end if;
    end loop;
  end loop;

  return v_count;
end;
$$;

grant execute on function public.sync_item_assignments(uuid, jsonb) to authenticated;
