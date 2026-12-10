-- Secundarias tácticas (11ª): se roban 2 cartas en cada ronda, sin límite de mano.
-- drawn_round: ronda en que se robó la carta (round sigue siendo la ronda en que se puntúa/descarta).
-- discard_reason: 'normal' (descarte al final del turno), 'swap' (cambio gratuito permitido por la carta)
-- o 'cp_swap' (cambio por 1 PM, una vez por partida).
alter table public.secondary_scores add column drawn_round smallint check (drawn_round between 1 and 5);
alter table public.secondary_scores add column discard_reason text
  check (discard_reason in ('normal', 'swap', 'cp_swap'));
update public.secondary_scores set drawn_round = round where outcome = 'active';
