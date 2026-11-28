create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user','admin')),
  coins integer not null default 0 check (coins >= 0),
  vip_until timestamptz,
  created_at timestamptz not null default now()
);
create or replace function public.create_profile_for_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles(id) values (new.id) on conflict (id) do nothing; return new; end; $$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users for each row execute procedure public.create_profile_for_user();

create table if not exists public.series (
  id uuid primary key default gen_random_uuid(), tmdb_id integer unique,
  title text not null, original_title text, synopsis text, synopsis_pt text,
  poster_url text, backdrop_url text, trailer_url text, original_language text,
  origin_country text[] not null default '{}', genres text[] not null default '{}',
  rating numeric(3,1), category text not null default 'asian' check (category in ('asian','western','other')),
  is_published boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.seasons (
  id uuid primary key default gen_random_uuid(), series_id uuid not null references public.series(id) on delete cascade,
  season_number integer not null, title text, unique(series_id, season_number)
);
create table if not exists public.episodes (
  id uuid primary key default gen_random_uuid(), season_id uuid not null references public.seasons(id) on delete cascade,
  episode_number integer not null, title text not null, synopsis text, duration_seconds integer not null default 120 check (duration_seconds > 0),
  video_url text, subtitles jsonb not null default '[]'::jsonb, is_published boolean not null default false,
  created_at timestamptz not null default now(), unique(season_id, episode_number)
);
create table if not exists public.watch_progress (
  user_id uuid not null references public.profiles(id) on delete cascade, episode_id uuid not null references public.episodes(id) on delete cascade,
  position_seconds integer not null default 0, completed boolean not null default false, updated_at timestamptz not null default now(),
  primary key(user_id, episode_id)
);
create table if not exists public.coin_transactions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null, reason text not null, episode_id uuid references public.episodes(id), created_at timestamptz not null default now()
);
create index if not exists idx_series_published on public.series(is_published, rating desc);
create index if not exists idx_episodes_season on public.episodes(season_id, episode_number);
create index if not exists idx_progress_user_updated on public.watch_progress(user_id, updated_at desc);

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

alter table public.profiles enable row level security;
alter table public.series enable row level security;
alter table public.seasons enable row level security;
alter table public.episodes enable row level security;
alter table public.watch_progress enable row level security;
alter table public.coin_transactions enable row level security;
drop policy if exists "profiles own read" on public.profiles;
create policy "profiles own read" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "published series read" on public.series;
create policy "published series read" on public.series for select using (is_published or public.is_admin());
drop policy if exists "published seasons read" on public.seasons;
create policy "published seasons read" on public.seasons for select using (public.is_admin() or exists (select 1 from public.series s where s.id = series_id and s.is_published));
drop policy if exists "published episodes read" on public.episodes;
create policy "published episodes read" on public.episodes for select using (public.is_admin() or (is_published and exists (select 1 from public.seasons se join public.series s on s.id = se.series_id where se.id = season_id and s.is_published)));
drop policy if exists "own progress" on public.watch_progress;
create policy "own progress" on public.watch_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own transactions read" on public.coin_transactions;
create policy "own transactions read" on public.coin_transactions for select using (user_id = auth.uid() or public.is_admin());

-- Called only by the server's service-role client after it verifies the user's auth token.
create or replace function public.unlock_episode(p_user_id uuid, p_episode_id uuid, p_cost integer default 10) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_number integer; v_vip timestamptz; v_balance integer;
begin
  select e.episode_number into v_number from public.episodes e where e.id = p_episode_id and e.is_published;
  if v_number is null then raise exception 'Episode unavailable'; end if;
  if v_number <= 3 then return true; end if;
  select p.vip_until, p.coins into v_vip, v_balance from public.profiles p where p.id = p_user_id for update;
  if v_vip > now() then return true; end if;
  if v_balance < p_cost then return false; end if;
  update public.profiles set coins = coins - p_cost where id = p_user_id;
  insert into public.coin_transactions(user_id, amount, reason, episode_id) values (p_user_id, -p_cost, 'episode_unlock', p_episode_id);
  return true;
end; $$;
revoke all on function public.unlock_episode(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.unlock_episode(uuid, uuid, integer) to service_role;
