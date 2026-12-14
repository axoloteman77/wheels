-- Velocidad real (Core Web Vitals) medida en el navegador de cada visita.
-- Cualquiera puede ANOTAR una medición (valores validados); nadie puede leerlas.
-- Solo el admin ve el resumen con admin_vitals(), que además borra lo de más de 30 días.
-- Se puede correr más de una vez.

create table if not exists public.vitals (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  name text not null check (name in ('LCP', 'INP', 'CLS')),
  value real not null check (value >= 0 and value <= 60000),
  page text not null check (page ~ '^/[a-z0-9/\[\]_-]{0,40}$'),
  device text not null check (device in ('mobile', 'desktop'))
);
create index if not exists vitals_at on public.vitals (at);

alter table public.vitals enable row level security;
revoke all on public.vitals from anon, authenticated;
grant insert (name, value, page, device) on public.vitals to anon, authenticated;

drop policy if exists "vitals: cualquiera anota" on public.vitals;
create policy "vitals: cualquiera anota" on public.vitals for insert to anon, authenticated with check (true);

-- p75 = el valor que cumple el 75 % de las visitas (lo que usa Google)
create or replace function public.admin_vitals(days int default 7)
returns json language plpgsql security definer set search_path = '' as $$
declare since timestamptz := now() - make_interval(days => least(greatest(days, 1), 30));
begin
  if not public.is_admin() then raise exception 'Solo el admin' using errcode = '42501'; end if;
  delete from public.vitals where at < now() - interval '30 days';
  return json_build_object(
    'all', (select coalesce(json_agg(x), '[]') from (
      select name, round(percentile_cont(0.75) within group (order by value)::numeric, 3) as p75, count(*) as n
      from public.vitals where at >= since group by name) x),
    'device', (select coalesce(json_agg(x), '[]') from (
      select name, device, round(percentile_cont(0.75) within group (order by value)::numeric, 3) as p75, count(*) as n
      from public.vitals where at >= since group by name, device) x),
    'pages', (select coalesce(json_agg(x), '[]') from (
      select page, name, round(percentile_cont(0.75) within group (order by value)::numeric, 3) as p75, count(*) as n
      from public.vitals where at >= since group by page, name) x));
end $$;
revoke execute on function public.admin_vitals(int) from public, anon;
grant execute on function public.admin_vitals(int) to authenticated;
