-- 40k Tracker: esquema inicial (MVP: perfiles, partidas 1v1, estadísticas; tablas base de torneos)

-- ───────────── Perfiles ─────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null check (char_length(username) between 3 and 30),
  display_name text,
  favourite_faction text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "profiles readable by signed-in users" on public.profiles
  for select to authenticated using (true);
create policy "users insert own profile" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "users update own profile" on public.profiles
  for update to authenticated using (id = auth.uid());

-- Crea el perfil automáticamente al registrarse (username en raw_user_meta_data).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', 'user_' || substr(new.id::text, 1, 8)),
    new.raw_user_meta_data ->> 'username'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── Torneos (fase 2: tablas listas, UI pendiente) ─────────────
create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles (id),
  name text not null,
  format text not null check (format in ('individual', 'team')),
  team_size smallint check (team_size between 3 and 8),
  points_limit int not null default 2000,
  rounds smallint not null default 3,
  status text not null default 'registration'
    check (status in ('registration', 'in_progress', 'finished')),
  starts_on date,
  location text,
  created_at timestamptz not null default now()
);

create table public.tournament_teams (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  name text not null,
  captain_id uuid references public.profiles (id)
);

create table public.tournament_entries (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  user_id uuid not null references public.profiles (id),
  team_id uuid references public.tournament_teams (id) on delete set null,
  faction text,
  detachment text,
  army_list text,
  dropped boolean not null default false,
  unique (tournament_id, user_id)
);

create table public.tournament_rounds (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  number smallint not null,
  deployment text,
  status text not null default 'pending' check (status in ('pending', 'paired', 'finished')),
  unique (tournament_id, number)
);

-- Emparejamiento: entre jugadores (individual) o entre equipos (team).
create table public.pairings (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.tournament_rounds (id) on delete cascade,
  table_number smallint,
  entry_a uuid references public.tournament_entries (id),
  entry_b uuid references public.tournament_entries (id),
  team_a uuid references public.tournament_teams (id),
  team_b uuid references public.tournament_teams (id)
);

-- ───────────── Partidas 1v1 ─────────────
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles (id) default auth.uid(),
  status text not null default 'in_progress'
    check (status in ('setup', 'in_progress', 'finished', 'abandoned')),
  points_limit int not null default 2000,
  deployment text,
  twist text,
  terrain_layout text,
  current_round smallint not null default 1 check (current_round between 1 and 5),
  pairing_id uuid references public.pairings (id) on delete set null,
  played_at timestamptz not null default now(),
  finished_at timestamptz,
  notes text
);

create table public.match_players (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  seat smallint not null check (seat in (1, 2)),
  user_id uuid references public.profiles (id),
  guest_name text,
  faction text not null,
  detachment text,
  army_list text,
  force_disposition text,
  primary_mission text,
  role text check (role in ('attacker', 'defender')),
  secondary_mode text check (secondary_mode in ('fixed', 'tactical')),
  fixed_secondaries text[] not null default '{}',
  battle_ready boolean not null default false,
  first_turn boolean not null default false,
  total_vp smallint,
  result text check (result in ('win', 'loss', 'draw')),
  unique (match_id, seat),
  check (user_id is not null or guest_name is not null)
);

create table public.round_scores (
  id uuid primary key default gen_random_uuid(),
  match_player_id uuid not null references public.match_players (id) on delete cascade,
  round smallint not null check (round between 1 and 5),
  primary_vp smallint not null default 0 check (primary_vp between 0 and 15),
  cp_spent smallint not null default 0,
  unique (match_player_id, round)
);

create table public.secondary_scores (
  id uuid primary key default gen_random_uuid(),
  match_player_id uuid not null references public.match_players (id) on delete cascade,
  round smallint not null check (round between 1 and 5),
  card text not null,
  vp smallint not null default 0 check (vp >= 0),
  -- Tácticas: 'scored' o 'discarded' (descartada sin puntuar).
  outcome text not null default 'scored' check (outcome in ('scored', 'discarded'))
);

create index on public.match_players (user_id);
create index on public.match_players (match_id);
create index on public.round_scores (match_player_id);
create index on public.secondary_scores (match_player_id);

-- ¿El usuario actual creó la partida o juega en ella?
create function public.can_edit_match(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches where id = m and created_by = auth.uid())
      or exists (select 1 from match_players where match_id = m and user_id = auth.uid());
$$;

alter table public.matches enable row level security;
alter table public.match_players enable row level security;
alter table public.round_scores enable row level security;
alter table public.secondary_scores enable row level security;

-- Las partidas son legibles por cualquier usuario registrado (alimentan las estadísticas globales).
create policy "matches readable" on public.matches for select to authenticated using (true);
create policy "matches insert" on public.matches for insert to authenticated with check (created_by = auth.uid());
create policy "matches update" on public.matches for update to authenticated using (public.can_edit_match(id));
create policy "matches delete" on public.matches for delete to authenticated using (created_by = auth.uid());

create policy "players readable" on public.match_players for select to authenticated using (true);
create policy "players write" on public.match_players for all to authenticated
  using (public.can_edit_match(match_id)) with check (public.can_edit_match(match_id));

create policy "rounds readable" on public.round_scores for select to authenticated using (true);
create policy "rounds write" on public.round_scores for all to authenticated
  using (public.can_edit_match((select match_id from public.match_players where id = match_player_id)))
  with check (public.can_edit_match((select match_id from public.match_players where id = match_player_id)));

create policy "secondaries readable" on public.secondary_scores for select to authenticated using (true);
create policy "secondaries write" on public.secondary_scores for all to authenticated
  using (public.can_edit_match((select match_id from public.match_players where id = match_player_id)))
  with check (public.can_edit_match((select match_id from public.match_players where id = match_player_id)));

alter table public.tournaments enable row level security;
alter table public.tournament_teams enable row level security;
alter table public.tournament_entries enable row level security;
alter table public.tournament_rounds enable row level security;
alter table public.pairings enable row level security;

create policy "tournaments readable" on public.tournaments for select to authenticated using (true);
create policy "tournaments insert" on public.tournaments for insert to authenticated with check (organizer_id = auth.uid());
create policy "tournaments update" on public.tournaments for update to authenticated using (organizer_id = auth.uid());
create policy "teams readable" on public.tournament_teams for select to authenticated using (true);
create policy "entries readable" on public.tournament_entries for select to authenticated using (true);
create policy "entries self-register" on public.tournament_entries for insert to authenticated with check (user_id = auth.uid());
create policy "rounds readable t" on public.tournament_rounds for select to authenticated using (true);
create policy "pairings readable" on public.pairings for select to authenticated using (true);

-- ───────────── Estadísticas ─────────────
-- Solo partidas terminadas. security_invoker para respetar RLS.

create view public.faction_stats with (security_invoker = true) as
select mp.faction,
       count(*)                                        as games,
       count(*) filter (where mp.result = 'win')       as wins,
       count(*) filter (where mp.result = 'draw')      as draws,
       round(100.0 * count(*) filter (where mp.result = 'win') / nullif(count(*), 0), 1) as win_rate,
       round(avg(mp.total_vp), 1)                      as avg_vp
from public.match_players mp
join public.matches m on m.id = mp.match_id and m.status = 'finished'
group by mp.faction;

create view public.detachment_stats with (security_invoker = true) as
select mp.faction, mp.detachment,
       count(*) as games,
       count(*) filter (where mp.result = 'win') as wins,
       round(100.0 * count(*) filter (where mp.result = 'win') / nullif(count(*), 0), 1) as win_rate
from public.match_players mp
join public.matches m on m.id = mp.match_id and m.status = 'finished'
where mp.detachment is not null
group by mp.faction, mp.detachment;

create view public.secondary_stats with (security_invoker = true) as
select s.card,
       count(*) filter (where s.outcome = 'scored')   as times_scored,
       count(*) filter (where s.outcome = 'discarded') as times_discarded,
       round(avg(s.vp) filter (where s.outcome = 'scored'), 1) as avg_vp,
       sum(s.vp) as total_vp
from public.secondary_scores s
join public.match_players mp on mp.id = s.match_player_id
join public.matches m on m.id = mp.match_id and m.status = 'finished'
group by s.card;

create view public.primary_stats with (security_invoker = true) as
select mp.primary_mission,
       count(*) as games,
       round(avg(r.total_primary), 1) as avg_primary_vp,
       round(100.0 * count(*) filter (where mp.result = 'win') / nullif(count(*), 0), 1) as win_rate
from public.match_players mp
join public.matches m on m.id = mp.match_id and m.status = 'finished'
left join lateral (
  select coalesce(sum(primary_vp), 0) as total_primary from public.round_scores where match_player_id = mp.id
) r on true
where mp.primary_mission is not null
group by mp.primary_mission;

create view public.player_stats with (security_invoker = true) as
select mp.user_id,
       count(*) as games,
       count(*) filter (where mp.result = 'win')  as wins,
       count(*) filter (where mp.result = 'loss') as losses,
       count(*) filter (where mp.result = 'draw') as draws,
       round(100.0 * count(*) filter (where mp.result = 'win') / nullif(count(*), 0), 1) as win_rate,
       round(avg(mp.total_vp), 1) as avg_vp
from public.match_players mp
join public.matches m on m.id = mp.match_id and m.status = 'finished'
where mp.user_id is not null
group by mp.user_id;

create view public.player_faction_stats with (security_invoker = true) as
select mp.user_id, mp.faction,
       count(*) as games,
       count(*) filter (where mp.result = 'win') as wins,
       round(100.0 * count(*) filter (where mp.result = 'win') / nullif(count(*), 0), 1) as win_rate
from public.match_players mp
join public.matches m on m.id = mp.match_id and m.status = 'finished'
where mp.user_id is not null
group by mp.user_id, mp.faction;
