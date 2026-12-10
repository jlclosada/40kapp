-- Listas de ejército guardadas y equipos permanentes (fuera de torneos).

-- ── Listas ──
create table public.army_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  faction text not null,
  detachments text[] not null default '{}',
  points integer,
  raw text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.army_lists (user_id);
alter table public.army_lists enable row level security;
-- Legibles por cualquier usuario registrado (el capitán las ve al inscribir el equipo en un torneo).
create policy "lists readable" on public.army_lists for select to authenticated using (true);
create policy "lists insert own" on public.army_lists for insert to authenticated with check (user_id = auth.uid());
create policy "lists update own" on public.army_lists for update to authenticated
  using (user_id = auth.uid() or public.is_app_admin());
create policy "lists delete own" on public.army_lists for delete to authenticated
  using (user_id = auth.uid() or public.is_app_admin());

-- ── Equipos ──
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  captain_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create unique index teams_unique_name on public.teams (lower(trim(name)));

-- Miembros: el capitán invita (status 'invited') y el jugador acepta ('active').
create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'active')),
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
-- Un jugador solo puede estar en un equipo.
create unique index team_members_one_team on public.team_members (user_id) where status = 'active';
create index on public.team_members (user_id);

create function public.is_club_captain(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_app_admin() or exists (select 1 from teams where id = t and captain_id = auth.uid());
$$;

-- Al crear un equipo, el capitán entra como miembro activo.
create function public.add_captain_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into team_members (team_id, user_id, status) values (new.id, new.captain_id, 'active');
  return new;
end;
$$;
create trigger teams_add_captain after insert on public.teams
  for each row execute function public.add_captain_member();

alter table public.teams enable row level security;
alter table public.team_members enable row level security;

create policy "teams readable all" on public.teams for select to authenticated using (true);
create policy "teams create" on public.teams for insert to authenticated
  with check (captain_id = auth.uid() or public.is_app_admin());
create policy "teams edit" on public.teams for update to authenticated using (public.is_club_captain(id));
create policy "teams remove" on public.teams for delete to authenticated using (public.is_club_captain(id));

create policy "members readable" on public.team_members for select to authenticated using (true);
-- El capitán invita; nadie entra como activo directamente salvo el trigger o un admin.
create policy "members invite" on public.team_members for insert to authenticated
  with check (public.is_club_captain(team_id) and (status = 'invited' or public.is_app_admin()));
-- El invitado acepta su invitación (o el admin edita).
create policy "members accept" on public.team_members for update to authenticated
  using (user_id = auth.uid() or public.is_app_admin())
  with check (user_id = auth.uid() or public.is_app_admin());
-- El jugador sale o rechaza; el capitán expulsa.
create policy "members leave" on public.team_members for delete to authenticated
  using (user_id = auth.uid() or public.is_club_captain(team_id));

-- Equipos de torneo que vienen de un equipo permanente.
alter table public.tournament_teams add column club_team_id uuid references public.teams (id) on delete set null;
create unique index tournament_teams_one_club on public.tournament_teams (tournament_id, club_team_id)
  where club_team_id is not null;
-- Lista guardada usada en la inscripción.
alter table public.tournament_entries add column army_list_id uuid references public.army_lists (id) on delete set null;
