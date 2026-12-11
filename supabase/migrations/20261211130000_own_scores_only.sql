-- Con los dos jugadores en la app, cada uno solo escribe sus propios puntos.
-- Puede escribir los puntos de un jugador: él mismo; quien puede editar la partida si ese jugador es invitado
-- (sin cuenta) o si quien edita no juega en ella (creador/organizador); y los admins.
create function public.can_edit_player(mp uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from match_players p
     where p.id = mp
       and (
         p.user_id = auth.uid()
         or public.is_app_admin()
         or (public.can_edit_match(p.match_id)
             and (p.user_id is null
                  or not exists (select 1 from match_players q where q.match_id = p.match_id and q.user_id = auth.uid())))
       )
  );
$$;

drop policy "rounds write" on public.round_scores;
create policy "rounds write" on public.round_scores for all to authenticated
  using (public.can_edit_player(match_player_id)) with check (public.can_edit_player(match_player_id));

drop policy "secondaries write" on public.secondary_scores;
create policy "secondaries write" on public.secondary_scores for all to authenticated
  using (public.can_edit_player(match_player_id)) with check (public.can_edit_player(match_player_id));
