-- Condiciones de misión marcadas por ronda: índice de la condición en la ficha → veces/unidades.
-- Los PV (primary_vp / vp) se siguen guardando ya calculados para las estadísticas.
alter table public.round_scores add column primary_detail jsonb;
alter table public.secondary_scores add column detail jsonb;
