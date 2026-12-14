-- Menyimpan hasil bacaan struk secara atomik: item diganti seluruhnya,
-- lalu biaya dan total tagihan diperbarui dalam transaksi yang sama.
-- Jalankan setelah 0001 dan 0002.

create or replace function public.save_receipt_extraction(
  p_bill_id uuid,
  p_payload jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid;
  v_item jsonb;
  v_position integer := 0;
  v_subtotal integer := 0;
  v_date date;
begin
  select owner_id into v_owner
  from public.bills
  where id = p_bill_id;

  if v_owner is null or v_owner <> auth.uid() then
    raise exception 'Tagihan bukan milik sesi ini' using errcode = '42501';
  end if;

  if p_payload is null or jsonb_typeof(p_payload->'items') <> 'array' then
    raise exception 'Payload item tidak valid' using errcode = '22023';
  end if;

  if jsonb_array_length(p_payload->'items') = 0 then
    raise exception 'Tidak ada item untuk disimpan' using errcode = '22023';
  end if;

  if jsonb_array_length(p_payload->'items') > 60 then
    raise exception 'Jumlah item melebihi batas' using errcode = '22023';
  end if;

  begin
    v_date := nullif(p_payload->>'billDate', '')::date;
  exception when others then
    v_date := null;
  end;

  delete from public.bill_items where bill_id = p_bill_id;

  for v_item in
    select * from jsonb_array_elements(p_payload->'items')
  loop
    insert into public.bill_items (bill_id, name, qty, unit_price, position)
    values (
      p_bill_id,
      left(coalesce(nullif(v_item->>'name', ''), 'Item'), 80),
      greatest(1, least(99, coalesce((v_item->>'qty')::integer, 1))),
      greatest(0, coalesce((v_item->>'unitPrice')::integer, 0)),
      v_position
    );
    v_position := v_position + 1;
  end loop;

  select coalesce(sum(line_total), 0)
  into v_subtotal
  from public.bill_items
  where bill_id = p_bill_id;

  update public.bills set
    title = nullif(left(coalesce(p_payload->>'title', ''), 80), ''),
    bill_date = coalesce(v_date, bill_date),
    subtotal = v_subtotal,
    discount = greatest(0, coalesce((p_payload->>'discount')::integer, 0)),
    service_charge = greatest(0, coalesce((p_payload->>'serviceCharge')::integer, 0)),
    tax = greatest(0, coalesce((p_payload->>'tax')::integer, 0)),
    total = greatest(0, coalesce((p_payload->>'total')::integer, 0)),
    ai_meta = coalesce(p_payload->'aiMeta', '{}'::jsonb)
  where id = p_bill_id;
end;
$$;

grant execute on function public.save_receipt_extraction(uuid, jsonb) to authenticated;
