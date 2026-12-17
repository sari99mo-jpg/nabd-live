alter table public.rooms add column if not exists mic_requests jsonb not null default '[]'::jsonb;

create or replace function public.handle_follow_counts()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT') then
    update public.users set following_count = following_count + 1 where id = new.follower_id;
    update public.users set followers_count = followers_count + 1 where id = new.following_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.users set following_count = greatest(0, following_count - 1) where id = old.follower_id;
    update public.users set followers_count = greatest(0, followers_count - 1) where id = old.following_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_follows_counts on public.follows;
create trigger trg_follows_counts after insert or delete on public.follows for each row execute function public.handle_follow_counts();
