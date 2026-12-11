-- Unirse a una partida con un QR/código, y partidas en vivo (Realtime).

-- Códigos de invitación: solo los ven y crean quienes ya pueden editar la partida.
create table public.match_join_codes (
  match_id uuid primary key references public.matches (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  expires_at timestamptz not null default now() + interval '24 hours'
);
alter table public.match_join_codes enable row level security;
create policy "join codes read" on public.match_join_codes for select to authenticated
  using (public.can_edit_match(match_id));
create policy "join codes write" on public.match_join_codes for all to authenticated
  using (public.can_edit_match(match_id)) with check (public.can_edit_match(match_id));

-- Une al usuario actual a la partida del código: ocupa el asiento sin cuenta (el invitado).
create function public.join_match(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_match uuid;
  v_seat smallint;
begin
  if auth.uid() is null then
    raise exception 'Necesitas iniciar sesión';
  end if;
  select c.match_id into v_match
    from match_join_codes c join matches m on m.id = c.match_id
   where c.code = upper(trim(p_code)) and c.expires_at > now() and m.status <> 'finished';
  if v_match is null then
    raise exception 'Código no válido o caducado';
  end if;
  if exists (select 1 from match_players where match_id = v_match and user_id = auth.uid()) then
    return v_match;
  end if;
  select seat into v_seat from match_players
   where match_id = v_match and user_id is null
   order by seat desc limit 1;
  if v_seat is null then
    raise exception 'La partida ya tiene dos jugadores con cuenta';
  end if;
  update match_players set user_id = auth.uid(), guest_name = null
   where match_id = v_match and seat = v_seat;
  return v_match;
end;
$$;
grant execute on function public.join_match(text) to authenticated;

-- Realtime: cambios de puntos y de la partida llegan al otro móvil al momento.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.matches, public.match_players, public.round_scores, public.secondary_scores;
  end if;
end $$;
