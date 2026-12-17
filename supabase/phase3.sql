create table if not exists public.room_supporters (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  total_coins bigint not null default 0 check (total_coins >= 0),
  updated_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.room_supporters enable row level security;
create policy "supporters_select_all" on public.room_supporters for select using (true);
alter publication supabase_realtime add table public.room_supporters;

insert into public.gifts (name, icon_url, animation_type, coins_price, diamonds_value, sort_order)
select * from (
  values
    ('وردة حمراء', '🌹', 'pulse', 10, 8, 1),
    ('قلب ذهبي', '💛', 'pulse', 50, 40, 2),
    ('تاج ملكي', '👑', 'burst', 200, 160, 3),
    ('سيارة رياضية', '🏎️', 'luxury', 1000, 800, 4),
    ('صاروخ فضائي', '🚀', 'rocket', 2500, 2000, 5),
    ('قصر الأحلام', '🏰', 'luxury', 5000, 4000, 6)
) as seed(name, icon_url, animation_type, coins_price, diamonds_value, sort_order)
where not exists (select 1 from public.gifts limit 1);

create or replace function public.send_gift_atomic(
  p_sender_id uuid, p_receiver_id uuid, p_room_id uuid, p_gift_id uuid, p_quantity integer default 1
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_sender public.users%rowtype;
  v_receiver public.users%rowtype;
  v_room public.rooms%rowtype;
  v_gift public.gifts%rowtype;
  v_total_coins bigint;
  v_total_diamonds bigint;
  v_new_xp bigint;
  v_new_level integer;
  v_first_id uuid;
  v_second_id uuid;
begin
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 then raise exception 'كمية الهدية يجب أن تكون بين 1 و 100'; end if;
  if p_sender_id = p_receiver_id then raise exception 'لا يمكنك إرسال هدية لنفسك'; end if;
  select * into v_gift from public.gifts where id = p_gift_id and is_active = true;
  if not found then raise exception 'الهدية غير متاحة حالياً'; end if;
  select * into v_room from public.rooms where id = p_room_id and status = 'live' for update;
  if not found then raise exception 'الغرفة غير نشطة أو انتهى البث'; end if;

  v_first_id := least(p_sender_id, p_receiver_id);
  v_second_id := greatest(p_sender_id, p_receiver_id);
  perform 1 from public.users where id = v_first_id for update;
  perform 1 from public.users where id = v_second_id for update;
  select * into v_sender from public.users where id = p_sender_id;
  select * into v_receiver from public.users where id = p_receiver_id;

  if v_sender.id is null or v_receiver.id is null then raise exception 'بيانات المرسل أو المستلم غير مكتملة'; end if;
  if v_sender.is_banned then raise exception 'حسابك محظور من إرسال الهدايا'; end if;

  v_total_coins := v_gift.coins_price::bigint * p_quantity::bigint;
  v_total_diamonds := v_gift.diamonds_value::bigint * p_quantity::bigint;
  if v_sender.coins_balance < v_total_coins then raise exception 'رصيد العملات غير كافٍ لإرسال هذه الهدية'; end if;

  v_new_xp := v_sender.xp + v_total_coins;
  v_new_level := greatest(1, 1 + floor(v_new_xp / 1000)::integer);

  update public.users set coins_balance = coins_balance - v_total_coins, xp = v_new_xp, level = v_new_level where id = p_sender_id;
  update public.users set diamonds_balance = diamonds_balance + v_total_diamonds where id = p_receiver_id;

  insert into public.room_supporters (room_id, user_id, total_coins, updated_at)
  values (p_room_id, p_sender_id, v_total_coins, now())
  on conflict (room_id, user_id) do update set total_coins = public.room_supporters.total_coins + excluded.total_coins, updated_at = now();

  if v_room.room_type = 'pk' then
    if p_receiver_id = v_room.host_id then update public.rooms set pk_host_score = pk_host_score + v_total_coins where id = p_room_id;
    elsif v_room.pk_opponent_id is not null and p_receiver_id = v_room.pk_opponent_id then update public.rooms set pk_opponent_score = pk_opponent_score + v_total_coins where id = p_room_id;
    end if;
  end if;

  insert into public.transactions (user_id, related_user_id, room_id, gift_id, tx_type, coins_delta, diamonds_delta, description, status)
  values (p_sender_id, p_receiver_id, p_room_id, p_gift_id, 'gift_sent', -v_total_coins, 0, 'إرسال ' || v_gift.name || ' ×' || p_quantity || ' إلى ' || v_receiver.display_name, 'completed');

  insert into public.transactions (user_id, related_user_id, room_id, gift_id, tx_type, coins_delta, diamonds_delta, description, status)
  values (p_receiver_id, p_sender_id, p_room_id, p_gift_id, 'gift_received', 0, v_total_diamonds, 'استلام ' || v_gift.name || ' ×' || p_quantity || ' من ' || v_sender.display_name, 'completed');

  insert into public.messages (room_id, user_id, content, message_type, metadata)
  values (p_room_id, p_sender_id, 'أرسل ' || v_gift.name || ' ×' || p_quantity || ' إلى ' || v_receiver.display_name, 'gift',
    jsonb_build_object('gift_id', v_gift.id, 'gift_name', v_gift.name, 'icon_url', v_gift.icon_url, 'animation_type', v_gift.animation_type, 'quantity', p_quantity, 'total_coins', v_total_coins, 'receiver_id', p_receiver_id, 'receiver_name', v_receiver.display_name));

  return jsonb_build_object('new_coins_balance', v_sender.coins_balance - v_total_coins, 'new_level', v_new_level, 'total_coins', v_total_coins, 'total_diamonds', v_total_diamonds, 'gift_name', v_gift.name, 'icon_url', v_gift.icon_url, 'animation_type', v_gift.animation_type, 'receiver_name', v_receiver.display_name);
end;
$$;

create or replace function public.wallet_topup_atomic(p_user_id uuid, p_coins integer)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_new_balance bigint;
begin
  if p_coins is null or p_coins <= 0 or p_coins > 1000000 then raise exception 'قيمة الشحن غير صالحة'; end if;
  update public.users set coins_balance = coins_balance + p_coins where id = p_user_id and is_banned = false returning coins_balance into v_new_balance;
  if v_new_balance is null then raise exception 'الحساب غير موجود أو محظور'; end if;
  insert into public.transactions (user_id, tx_type, coins_delta, diamonds_delta, description, status)
  values (p_user_id, 'topup', p_coins, 0, 'شحن عملات تجريبي (' || p_coins || ' عملة)', 'completed');
  return v_new_balance;
end;
$$;

create or replace function public.wallet_withdraw_atomic(p_user_id uuid, p_diamonds integer, p_mode text, p_payout_details text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user public.users%rowtype;
  v_min_diamonds integer;
  v_coins_added bigint := 0;
begin
  if p_diamonds is null or p_diamonds <= 0 then raise exception 'كمية الألماس غير صالحة'; end if;
  select * into v_user from public.users where id = p_user_id for update;
  if not found or v_user.is_banned then raise exception 'الحساب غير متاح أو محظور'; end if;
  if v_user.diamonds_balance < p_diamonds then raise exception 'رصيد الألماس غير كافٍ'; end if;

  if p_mode = 'convert_to_coins' then
    v_coins_added := p_diamonds::bigint;
    update public.users set diamonds_balance = diamonds_balance - p_diamonds, coins_balance = coins_balance + v_coins_added where id = p_user_id;
    insert into public.transactions (user_id, tx_type, coins_delta, diamonds_delta, description, status)
    values (p_user_id, 'withdrawal', v_coins_added, -p_diamonds, 'تحويل ' || p_diamonds || ' ألماسة إلى عملات', 'completed');
    return jsonb_build_object('diamonds_balance', v_user.diamonds_balance - p_diamonds, 'coins_balance', v_user.coins_balance + v_coins_added, 'status', 'completed');
  elsif p_mode = 'cash_withdrawal' then
    select min_withdrawal_diamonds into v_min_diamonds from public.app_settings where id = 1;
    v_min_diamonds := coalesce(v_min_diamonds, 1000);
    if p_diamonds < v_min_diamonds then raise exception 'الحد الأدنى لطلب السحب هو % ألماسة', v_min_diamonds; end if;
    update public.users set diamonds_balance = diamonds_balance - p_diamonds where id = p_user_id;
    insert into public.transactions (user_id, tx_type, coins_delta, diamonds_delta, description, status)
    values (p_user_id, 'withdrawal', 0, -p_diamonds, 'طلب سحب ' || p_diamonds || ' ألماسة' || case when length(trim(p_payout_details)) > 0 then ' - ' || trim(p_payout_details) else '' end, 'pending');
    return jsonb_build_object('diamonds_balance', v_user.diamonds_balance - p_diamonds, 'coins_balance', v_user.coins_balance, 'status', 'pending');
  else
    raise exception 'نوع العملية غير مدعوم';
  end if;
end;
$$;
