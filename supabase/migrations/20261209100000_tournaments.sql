-- Torneos: resultados en los emparejamientos, partidas por mesa en equipos y permisos de escritura.

alter table public.pairings
  add column parent_pairing_id uuid references public.pairings (id) on delete cascade,
  add column vp_a smallint check (vp_a between 0 and 100),
  add column vp_b smallint check (vp_b between 0 and 100);

comment on column public.pairings.parent_pairing_id is
  'En torneos por equipos: la partida individual (mesa) pertenece a este emparejamiento entre equipos.';
comment on column public.pairings.entry_b is 'null en un emparejamiento individual = bye';

create index on public.pairings (round_id);
create index on public.pairings (parent_pairing_id);
create index on public.tournament_entries (tournament_id);
create index on public.tournament_teams (tournament_id);

create function public.is_tournament_organizer(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tournaments where id = t and organizer_id = auth.uid());
$$;

create function public.pairing_tournament(p uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select r.tournament_id from pairings pr join tournament_rounds r on r.id = pr.round_id where pr.id = p;
$$;

-- ¿Juega el usuario actual en este emparejamiento (o es capitán de uno de los equipos)?
create function public.is_pairing_participant(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from pairings pr
    left join tournament_entries ea on ea.id = pr.entry_a
    left join tournament_entries eb on eb.id = pr.entry_b
    left join tournament_teams ta on ta.id = pr.team_a
    left join tournament_teams tb on tb.id = pr.team_b
    where pr.id = p
      and auth.uid() in (ea.user_id, eb.user_id, ta.captain_id, tb.captain_id)
  );
$$;

create function public.is_team_captain(team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tournament_teams where id = team and captain_id = auth.uid());
$$;

create policy "tournaments delete" on public.tournaments
  for delete to authenticated using (organizer_id = auth.uid());

-- Equipos: cualquiera crea uno (queda como capitán) mientras el torneo está en inscripción.
create policy "teams insert" on public.tournament_teams for insert to authenticated
  with check (
    captain_id = auth.uid()
    and exists (select 1 from tournaments t where t.id = tournament_id and t.status = 'registration' and t.format = 'team')
  );
create policy "teams update" on public.tournament_teams for update to authenticated
  using (captain_id = auth.uid() or public.is_tournament_organizer(tournament_id));
create policy "teams delete" on public.tournament_teams for delete to authenticated
  using (captain_id = auth.uid() or public.is_tournament_organizer(tournament_id));

-- Inscripciones: el jugador edita o borra la suya; el organizador gestiona todas.
drop policy "entries self-register" on public.tournament_entries;
create policy "entries insert" on public.tournament_entries for insert to authenticated
  with check (
    (user_id = auth.uid()
      and exists (select 1 from tournaments t where t.id = tournament_id and t.status = 'registration'))
    or public.is_tournament_organizer(tournament_id)
  );
create policy "entries update" on public.tournament_entries for update to authenticated
  using (user_id = auth.uid() or public.is_tournament_organizer(tournament_id));
create policy "entries delete" on public.tournament_entries for delete to authenticated
  using (user_id = auth.uid() or public.is_tournament_organizer(tournament_id));

-- Rondas: solo el organizador.
create policy "rounds write t" on public.tournament_rounds for all to authenticated
  using (public.is_tournament_organizer(tournament_id))
  with check (public.is_tournament_organizer(tournament_id));

-- Emparejamientos: el organizador crea y borra. Los capitanes crean las mesas de su
-- emparejamiento de equipos. Organizador y participantes reportan resultados.
create policy "pairings insert" on public.pairings for insert to authenticated
  with check (
    public.is_tournament_organizer((select tournament_id from tournament_rounds where id = round_id))
    or (parent_pairing_id is not null and public.is_pairing_participant(parent_pairing_id))
  );
create policy "pairings update" on public.pairings for update to authenticated
  using (
    public.is_tournament_organizer(public.pairing_tournament(id))
    or public.is_pairing_participant(id)
    or (parent_pairing_id is not null and public.is_pairing_participant(parent_pairing_id))
  );
create policy "pairings delete" on public.pairings for delete to authenticated
  using (
    public.is_tournament_organizer(public.pairing_tournament(id))
    or (parent_pairing_id is not null and public.is_pairing_participant(parent_pairing_id))
  );
