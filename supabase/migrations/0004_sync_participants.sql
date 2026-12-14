-- Sinkronisasi daftar peserta secara atomik: menambah peserta baru,
-- memperbarui nama/urutan, dan menghapus peserta yang tidak ada di daftar.
-- Jalankan setelah 0001, 0002, dan 0003.

create or replace function public.sync_bill_participants(
  p_bill_id uuid,
  p_participants jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid;
  v_item jsonb;
  v_name text;
  v_id uuid;
  v_ids uuid[] := array[]::uuid[];
  v_position integer := 0;
  v_result jsonb := '[]'::jsonb;
begin
  select owner_id into v_owner
  from public.bills
  where id = p_bill_id;

  if v_owner is null or v_owner <> auth.uid() then
    raise exception 'Tagihan bukan milik sesi ini' using errcode = '42501';
  end if;

  if p_participants is null or jsonb_typeof(p_participants) <> 'array' then
    raise exception 'Payload peserta tidak valid' using errcode = '22023';
  end if;

  if jsonb_array_length(p_participants) > 20 then
    raise exception 'Jumlah peserta melebihi batas 20' using errcode = '22023';
  end if;

  for v_item in
    select * from jsonb_array_elements(p_participants)
  loop
    v_name := left(coalesce(nullif(trim(v_item->>'name'), ''), ''), 40);
    if v_name = '' then
      raise exception 'Nama peserta kosong' using errcode = '22023';
    end if;

    v_id := nullif(v_item->>'id', '')::uuid;

    if v_id is not null then
      update public.participants
      set name = v_name, position = v_position
      where id = v_id and bill_id = p_bill_id;

      if not found then
        raise exception 'Peserta tidak ditemukan pada tagihan ini' using errcode = 'P0002';
      end if;
    else
      insert into public.participants (bill_id, name, position)
      values (p_bill_id, v_name, v_position)
      returning id into v_id;
    end if;

    v_ids := array_append(v_ids, v_id);
    v_result := v_result || jsonb_build_array(
      jsonb_build_object('id', v_id, 'name', v_name, 'position', v_position)
    );
    v_position := v_position + 1;
  end loop;

  delete from public.participants
  where bill_id = p_bill_id and not (id = any(v_ids));

  return v_result;
end;
$$;

grant execute on function public.sync_bill_participants(uuid, jsonb) to authenticated;
