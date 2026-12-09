-- Equipos completos: el capitán inscribe a todos sus jugadores (con cuenta o solo con nombre),
-- cada uno con su facción, y en un equipo no se repite facción.
alter table public.tournament_entries alter column user_id drop not null;
alter table public.tournament_entries add column guest_name text;
alter table public.tournament_entries add constraint tournament_entries_player
  check (user_id is not null or nullif(trim(guest_name), '') is not null);

create unique index tournament_entries_team_faction
  on public.tournament_entries (team_id, faction)
  where team_id is not null and faction is not null;

drop policy "entries insert" on public.tournament_entries;
create policy "entries insert" on public.tournament_entries for insert to authenticated
  with check (
    ((user_id = auth.uid() or (team_id is not null and public.is_team_captain(team_id)))
      and exists (select 1 from tournaments t where t.id = tournament_id and t.status = 'registration'))
    or public.is_tournament_organizer(tournament_id)
  );

drop policy "entries update" on public.tournament_entries;
create policy "entries update" on public.tournament_entries for update to authenticated
  using (
    user_id = auth.uid()
    or (team_id is not null and public.is_team_captain(team_id))
    or public.is_tournament_organizer(tournament_id)
  );

drop policy "entries delete" on public.tournament_entries;
create policy "entries delete" on public.tournament_entries for delete to authenticated
  using (
    user_id = auth.uid()
    or (team_id is not null and public.is_team_captain(team_id))
    or public.is_tournament_organizer(tournament_id)
  );
