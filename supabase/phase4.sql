create or replace function public.admin_adjust_balance_atomic(
  p_admin_id uuid, p_target_user_id uuid, p_coins_delta bigint, p_diamonds_delta bigint, p_reason text
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_admin public.users%rowtype;
  v_target public.users%rowtype;
  v_new_coins bigint;
  v_new_diamonds bigint;
begin
  select * into v_admin from public.users where id = p_admin_id;
  if not found or v_admin.role <> 'admin' or v_admin.is_banned then raise exception 'غير مصرح بتنفيذ هذا الإجراء الإداري'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'يجب كتابة سبب واضح لتعديل الرصيد'; end if;
  if p_coins_delta = 0 and p_diamonds_delta = 0 then raise exception 'يجب تحديد قيمة تعديل للعملات أو الألماس'; end if;
  select * into v_target from public.users where id = p_target_user_id for update;
  if not found then raise exception 'المستخدم المستهدف غير موجود'; end if;

  v_new_coins := v_target.coins_balance + p_coins_delta;
  v_new_diamonds := v_target.diamonds_balance + p_diamonds_delta;
  if v_new_coins < 0 or v_new_diamonds < 0 then raise exception 'لا يمكن أن يصبح رصيد المستخدم أقل من الصفر'; end if;

  update public.users set coins_balance = v_new_coins, diamonds_balance = v_new_diamonds where id = p_target_user_id;
  insert into public.transactions (user_id, related_user_id, tx_type, coins_delta, diamonds_delta, description, status)
  values (p_target_user_id, p_admin_id, 'admin_adjustment', p_coins_delta, p_diamonds_delta, 'تعديل إداري: ' || trim(p_reason), 'completed');
  return jsonb_build_object('coins_balance', v_new_coins, 'diamonds_balance', v_new_diamonds);
end;
$$;
