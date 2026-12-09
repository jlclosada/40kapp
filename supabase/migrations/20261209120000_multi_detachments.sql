-- 11ª edición: un ejército puede llevar varios destacamentos (según Detachment Points).

alter table public.match_players add column detachments text[] not null default '{}';
alter table public.tournament_entries add column detachments text[] not null default '{}';

update public.match_players set detachments = array[detachment] where detachment is not null and detachments = '{}';
update public.tournament_entries set detachments = array[detachment] where detachment is not null and detachments = '{}';

-- Estadísticas por destacamento: cada destacamento del ejército cuenta la partida.
create or replace view public.detachment_stats with (security_invoker = true) as
select mp.faction, d.detachment,
       count(*) as games,
       count(*) filter (where mp.result = 'win') as wins,
       round(100.0 * count(*) filter (where mp.result = 'win') / nullif(count(*), 0), 1) as win_rate
from public.match_players mp
join public.matches m on m.id = mp.match_id and m.status = 'finished'
cross join lateral unnest(
  case when cardinality(mp.detachments) > 0 then mp.detachments else array[mp.detachment] end
) as d(detachment)
where d.detachment is not null
group by mp.faction, d.detachment;

-- Estadísticas por force disposition (qué "color" gana más).
create view public.disposition_stats with (security_invoker = true) as
select mp.force_disposition,
       count(*) as games,
       count(*) filter (where mp.result = 'win') as wins,
       round(100.0 * count(*) filter (where mp.result = 'win') / nullif(count(*), 0), 1) as win_rate,
       round(avg(mp.total_vp), 1) as avg_vp
from public.match_players mp
join public.matches m on m.id = mp.match_id and m.status = 'finished'
where mp.force_disposition is not null
group by mp.force_disposition;
