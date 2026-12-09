-- Los administradores de la app pueden editar cualquier dato: torneos, equipos, inscripciones,
-- rondas, emparejamientos, partidas y perfiles. También registran equipos (con o sin capitán).

create or replace function public.is_tournament_organizer(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_app_admin() or exists (select 1 from tournaments where id = t and organizer_id = auth.uid());
$$;

create or replace function public.is_team_captain(team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_app_admin() or exists (select 1 from tournament_teams where id = team and captain_id = auth.uid());
$$;

create or replace function public.can_edit_match(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_app_admin()
      or exists (select 1 from matches where id = m and created_by = auth.uid())
      or exists (select 1 from match_players where match_id = m and user_id = auth.uid());
$$;

drop policy "tournaments update" on public.tournaments;
create policy "tournaments update" on public.tournaments for update to authenticated
  using (public.is_tournament_organizer(id));
drop policy "tournaments delete" on public.tournaments;
create policy "tournaments delete" on public.tournaments for delete to authenticated
  using (public.is_tournament_organizer(id));

drop policy "teams insert" on public.tournament_teams;
create policy "teams insert" on public.tournament_teams for insert to authenticated
  with check (
    (captain_id = auth.uid()
      and exists (select 1 from tournaments t where t.id = tournament_id and t.status = 'registration' and t.format = 'team'))
    or public.is_app_admin()
  );

drop policy "matches delete" on public.matches;
create policy "matches delete" on public.matches for delete to authenticated
  using (created_by = auth.uid() or public.is_app_admin());

create policy "admins update profiles" on public.profiles for update to authenticated
  using (public.is_app_admin());
