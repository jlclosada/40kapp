-- Administradores de la app: los únicos que crean torneos.
-- Tabla aparte (sin políticas de escritura) para que nadie pueda hacerse admin desde la app.
-- Alta de un admin (SQL Editor de Supabase):
--   insert into public.app_admins (user_id) select id from public.profiles where username = '<usuario>';
create table public.app_admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
create policy "admins readable" on public.app_admins for select to authenticated using (true);

create function public.is_app_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_admins where user_id = auth.uid());
$$;

drop policy "tournaments insert" on public.tournaments;
create policy "tournaments insert" on public.tournaments for insert to authenticated
  with check (organizer_id = auth.uid() and public.is_app_admin());

-- Sin equipos repetidos con el mismo nombre en un torneo (los ya repetidos se renombran "Nombre (2)").
with d as (
  select id, row_number() over (partition by tournament_id, lower(trim(name)) order by id) as n
  from public.tournament_teams
)
update public.tournament_teams t set name = trim(t.name) || ' (' || d.n || ')' from d where d.id = t.id and d.n > 1;
create unique index tournament_teams_unique_name on public.tournament_teams (tournament_id, lower(trim(name)));
