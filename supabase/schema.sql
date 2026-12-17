create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text not null default 'مستخدم جديد',
  avatar_url text,
  bio text not null default '',
  email text,
  phone text,
  level integer not null default 1 check (level >= 1),
  xp bigint not null default 0 check (xp >= 0),
  vip_level integer not null default 0 check (vip_level >= 0 and vip_level <= 10),
  coins_balance bigint not null default 0 check (coins_balance >= 0),
  diamonds_balance bigint not null default 0 check (diamonds_balance >= 0),
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  is_verified boolean not null default false,
  is_banned boolean not null default false,
  ban_reason text,
  banned_until timestamptz,
  agency_id uuid,
  followers_count integer not null default 0 check (followers_count >= 0),
  following_count integer not null default 0 check (following_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text not null unique,
  owner_id uuid references public.users(id) on delete set null,
  commission_rate numeric(5, 2) not null default 15.00 check (commission_rate >= 0 and commission_rate <= 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users drop constraint if exists users_agency_id_fkey;
alter table public.users add constraint users_agency_id_fkey foreign key (agency_id) references public.agencies(id) on delete set null;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  cover_url text,
  room_type text not null check (room_type in ('video', 'audio', 'pk')),
  status text not null default 'live' check (status in ('live', 'ended', 'terminated')),
  livekit_room_name text not null unique,
  viewer_count integer not null default 0 check (viewer_count >= 0),
  mic_count integer not null default 8 check (mic_count in (8, 12)),
  mic_slots jsonb not null default '[]'::jsonb,
  pk_opponent_id uuid references public.users(id) on delete set null,
  pk_host_score bigint not null default 0 check (pk_host_score >= 0),
  pk_opponent_score bigint not null default 0 check (pk_opponent_score >= 0),
  pk_ends_at timestamptz,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists idx_rooms_status_created on public.rooms(status, created_at desc);
create index if not exists idx_rooms_type_status on public.rooms(room_type, status);

create table if not exists public.follows (
  follower_id uuid not null references public.users(id) on delete cascade,
  following_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  content text not null,
  message_type text not null default 'chat' check (message_type in ('chat', 'system', 'gift', 'join')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_room_created on public.messages(room_id, created_at desc);

create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon_url text not null,
  animation_type text not null default 'pulse' check (animation_type in ('pulse', 'burst', 'luxury', 'rocket')),
  coins_price integer not null check (coins_price > 0),
  diamonds_value integer not null check (diamonds_value >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  related_user_id uuid references public.users(id) on delete set null,
  room_id uuid references public.rooms(id) on delete set null,
  gift_id uuid references public.gifts(id) on delete set null,
  tx_type text not null check (tx_type in ('topup', 'gift_sent', 'gift_received', 'withdrawal', 'admin_adjustment', 'agency_commission')),
  coins_delta bigint not null default 0,
  diamonds_delta bigint not null default 0,
  description text not null,
  status text not null default 'completed' check (status in ('pending', 'completed', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_user_created on public.transactions(user_id, created_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(id) on delete cascade,
  reported_user_id uuid references public.users(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete cascade,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  reviewed_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reports_status on public.reports(status, created_at desc);

create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  app_name text not null default 'نبض لايف',
  logo_url text not null default '/icons/icon-192.svg',
  commission_rate numeric(5, 2) not null default 20.00 check (commission_rate >= 0 and commission_rate <= 100),
  min_withdrawal_diamonds integer not null default 1000 check (min_withdrawal_diamonds >= 1),
  maintenance_mode boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id, app_name, logo_url, commission_rate)
values (1, 'نبض لايف', '/icons/icon-192.svg', 20.00)
on conflict (id) do nothing;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users where id = auth.uid() and role = 'admin' and is_banned = false);
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at before update on public.users for each row execute function public.set_updated_at();
drop trigger if exists trg_agencies_updated_at on public.agencies;
create trigger trg_agencies_updated_at before update on public.agencies for each row execute function public.set_updated_at();
drop trigger if exists trg_reports_updated_at on public.reports;
create trigger trg_reports_updated_at before update on public.reports for each row execute function public.set_updated_at();
drop trigger if exists trg_app_settings_updated_at on public.app_settings;
create trigger trg_app_settings_updated_at before update on public.app_settings for each row execute function public.set_updated_at();

create or replace function public.protect_user_sensitive_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.role() = 'service_role' or public.is_admin() then
    return new;
  end if;
  if new.role is distinct from old.role or new.coins_balance is distinct from old.coins_balance
     or new.diamonds_balance is distinct from old.diamonds_balance or new.level is distinct from old.level
     or new.xp is distinct from old.xp or new.vip_level is distinct from old.vip_level
     or new.is_verified is distinct from old.is_verified or new.is_banned is distinct from old.is_banned
     or new.ban_reason is distinct from old.ban_reason or new.banned_until is distinct from old.banned_until
     or new.agency_id is distinct from old.agency_id or new.followers_count is distinct from old.followers_count
     or new.following_count is distinct from old.following_count then
    raise exception 'غير مصرح لك بتعديل الحقول المالية أو الإدارية مباشرة';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_user_sensitive_columns on public.users;
create trigger trg_protect_user_sensitive_columns before update on public.users for each row execute function public.protect_user_sensitive_columns();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  generated_username text;
  initial_display_name text;
begin
  generated_username := 'user_' || replace(substr(new.id::text, 1, 8), '-', '');
  initial_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    nullif(new.phone, ''),
    'مستخدم ' || substr(new.id::text, 1, 4)
  );
  insert into public.users (id, username, display_name, avatar_url, email, phone, level, vip_level, coins_balance, diamonds_balance, role)
  values (new.id, generated_username, initial_display_name, nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''), new.email, new.phone, 1, 0, 0, 0, 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

alter table public.users enable row level security;
alter table public.agencies enable row level security;
alter table public.rooms enable row level security;
alter table public.follows enable row level security;
alter table public.messages enable row level security;
alter table public.gifts enable row level security;
alter table public.transactions enable row level security;
alter table public.reports enable row level security;
alter table public.app_settings enable row level security;

create policy "users_select_all" on public.users for select using (true);
create policy "users_update_own" on public.users for update to authenticated using (auth.uid() = id or public.is_admin()) with check (auth.uid() = id or public.is_admin());
create policy "agencies_select_active" on public.agencies for select using (is_active = true or public.is_admin());
create policy "agencies_admin_all" on public.agencies for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "rooms_select_all" on public.rooms for select using (true);
create policy "rooms_insert_host" on public.rooms for insert to authenticated with check (auth.uid() = host_id and exists (select 1 from public.users u where u.id = auth.uid() and u.is_banned = false));
create policy "rooms_update_host_or_admin" on public.rooms for update to authenticated using (auth.uid() = host_id or public.is_admin()) with check (auth.uid() = host_id or public.is_admin());
create policy "follows_select_all" on public.follows for select using (true);
create policy "follows_insert_own" on public.follows for insert to authenticated with check (auth.uid() = follower_id);
create policy "follows_delete_own" on public.follows for delete to authenticated using (auth.uid() = follower_id);
create policy "messages_select_all" on public.messages for select using (true);
create policy "messages_insert_auth" on public.messages for insert to authenticated with check (auth.uid() = user_id and exists (select 1 from public.users u where u.id = auth.uid() and u.is_banned = false));
create policy "gifts_select_active" on public.gifts for select using (is_active = true or public.is_admin());
create policy "gifts_admin_all" on public.gifts for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "transactions_select_own_or_admin" on public.transactions for select to authenticated using (auth.uid() = user_id or public.is_admin());
create policy "reports_select_own_or_admin" on public.reports for select to authenticated using (auth.uid() = reporter_id or public.is_admin());
create policy "reports_insert_auth" on public.reports for insert to authenticated with check (auth.uid() = reporter_id);
create policy "reports_update_admin" on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "app_settings_select_all" on public.app_settings for select using (true);
create policy "app_settings_update_admin" on public.app_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.messages;

insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;
create policy "avatars_select_all" on storage.objects for select using (bucket_id = 'avatars');
create policy "avatars_insert_own" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars_update_own" on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
