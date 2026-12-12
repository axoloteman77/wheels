-- Denuncias de publicaciones y usuarios.
-- Cualquiera con sesión denuncia (una vez por cosa mientras siga abierta); solo el admin las ve y las resuelve.
-- Si se borra la publicación o el usuario denunciado, sus denuncias se borran con él.
-- Se puede correr más de una vez.

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  post_id     uuid references public.posts (id) on delete cascade,
  user_id     uuid references public.profiles (id) on delete cascade,
  reason      text not null check (reason in ('spam', 'estafa', 'ofensivo', 'falso', 'enganoso', 'otro')),
  details     text not null default '' check (char_length(details) <= 500),
  status      text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  check ((post_id is null) <> (user_id is null)),          -- o una publicación o un usuario
  check (user_id is null or user_id <> reporter_id)        -- nadie se denuncia a sí mismo
);
create index if not exists reports_status_idx on public.reports (status, created_at desc);
create unique index if not exists reports_one_open on public.reports (reporter_id, coalesce(post_id, user_id)) where status = 'open';

alter table public.reports enable row level security;

drop policy if exists "reports: denunciar" on public.reports;
create policy "reports: denunciar" on public.reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open');

drop policy if exists "reports: solo admin lee" on public.reports;
create policy "reports: solo admin lee" on public.reports
  for select to authenticated using ((select public.is_admin()));

drop policy if exists "reports: admin resuelve" on public.reports;
create policy "reports: admin resuelve" on public.reports
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "reports: admin borra" on public.reports;
create policy "reports: admin borra" on public.reports
  for delete to authenticated using ((select public.is_admin()));

-- Al denunciar no se pueden elegir el estado ni la fecha de resolución; el admin solo cambia estado
revoke insert, update on public.reports from anon, authenticated;
grant insert (reporter_id, post_id, user_id, reason, details) on public.reports to authenticated;
grant update (status, resolved_at) on public.reports to authenticated;
