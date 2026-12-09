-- Flujo de partida: quién despliega primero y secundarias tácticas robadas en mano.

alter table public.match_players add column deploys_first boolean not null default false;

-- 'active' = carta robada en la mano del jugador, todavía sin puntuar ni descartar.
alter table public.secondary_scores drop constraint secondary_scores_outcome_check;
alter table public.secondary_scores
  add constraint secondary_scores_outcome_check check (outcome in ('active', 'scored', 'discarded'));
