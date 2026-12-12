-- Papelera de 30 días.
-- Publicaciones: al borrarlas quedan ocultas (deleted_at). Si la borró su dueño (trashed_by = 'owner'),
--   él mismo la restaura desde su perfil; si la borró el admin, solo el admin la restaura.
-- Usuarios: quedan SUSPENDIDOS (deleted_at): su perfil, publicaciones y comentarios se ocultan
--   y la base no les deja hacer nada (políticas restrictivas). Se pueden restaurar.
-- Pasados 30 días, admin_purge() borra para siempre (el dashboard la llama al abrir la papelera
--   y borra también las fotos de Storage).
-- Se puede correr más de una vez.

alter table public.posts add column if not exists deleted_at timestamptz;
alter table public.posts add column if not exists trashed_by text check (trashed_by in ('owner', 'admin'));
alter table public.profiles add column if not exists deleted_at timestamptz;

-- ¿La cuenta está activa? (null = publicaciones semilla sin cuenta: activas)
create or replace function public.is_active(uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where id = uid and deleted_at is not null);
$$;
grant execute on function public.is_active(uuid) to anon, authenticated;

-- ───────── lo que se ve ─────────
drop policy if exists "papelera: posts visibles" on public.posts;
create policy "papelera: posts visibles" on public.posts as restrictive for select
  using ((deleted_at is null and public.is_active(user_id)) or user_id = (select auth.uid()) or (select public.is_admin()));

-- deleted_at y trashed_by solo cambian por las funciones de abajo (nadie se restaura algo que borró el admin)
create or replace function public.posts_guard_trash()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.deleted_at is distinct from old.deleted_at or new.trashed_by is distinct from old.trashed_by)
     and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'Usa la papelera para borrar o restaurar' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists posts_guard_trash on public.posts;
create trigger posts_guard_trash before update on public.posts
  for each row execute function public.posts_guard_trash();

-- (sin is_admin para no entrar en bucle: is_admin lee profiles)
drop policy if exists "papelera: perfiles visibles" on public.profiles;
create policy "papelera: perfiles visibles" on public.profiles as restrictive for select
  using (deleted_at is null or id = (select auth.uid()));

drop policy if exists "papelera: comentarios visibles" on public.comments;
create policy "papelera: comentarios visibles" on public.comments as restrictive for select
  using (public.is_active(user_id));

-- ───────── una cuenta suspendida no puede hacer nada ─────────
do $$
declare t text; op text;
begin
  foreach t in array array['posts', 'respects', 'comments', 'follows', 'collection_items', 'contacts', 'offers', 'reports', 'profiles'] loop
    foreach op in array array['insert', 'update'] loop
      execute format('drop policy if exists %I on public.%I', 'activo: ' || op, t);
      if op = 'insert' then
        execute format('create policy %I on public.%I as restrictive for insert to authenticated with check (public.is_active((select auth.uid())))', 'activo: ' || op, t);
      else
        execute format('create policy %I on public.%I as restrictive for update to authenticated using (public.is_active((select auth.uid())))', 'activo: ' || op, t);
      end if;
    end loop;
  end loop;
end $$;

drop policy if exists "activo: subir fotos" on storage.objects;
create policy "activo: subir fotos" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'posts' or public.is_active((select auth.uid())));

-- ───────── acciones del admin ─────────
create or replace function public.admin_trash_post(target uuid, restore boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Solo el admin' using errcode = '42501'; end if;
  update public.posts set deleted_at = case when restore then null else now() end,
    trashed_by = case when restore then null else 'admin' end where id = target;
end $$;

-- El dueño manda su publicación a la papelera o la restaura (solo si la borró él)
create or replace function public.trash_my_post(target uuid, restore boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if restore then
    update public.posts set deleted_at = null, trashed_by = null
    where id = target and user_id = (select auth.uid()) and trashed_by = 'owner';
  else
    update public.posts set deleted_at = now(), trashed_by = 'owner'
    where id = target and user_id = (select auth.uid()) and deleted_at is null;
  end if;
  if not found then raise exception 'No se pudo: no es tuya o la quitó el equipo' using errcode = '42501'; end if;
end $$;

create or replace function public.admin_suspend_user(target uuid, restore boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Solo el admin' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = target and role = 'admin') then
    raise exception 'No se puede suspender a un admin' using errcode = '42501';
  end if;
  update public.profiles set deleted_at = case when restore then null else now() end where id = target;
end $$;

-- Lo que está en la papelera
create or replace function public.admin_trash()
returns json language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Solo el admin' using errcode = '42501'; end if;
  return json_build_object(
    'posts', (select coalesce(json_agg(x order by x.deleted_at desc), '[]') from (
      select p.id, p.title, p.photo, p.deleted_at, p.trashed_by, coalesce(pr.name, p.author_name) as author, coalesce(pr.handle, p.author_handle) as handle
      from public.posts p left join public.profiles pr on pr.id = p.user_id
      where p.deleted_at is not null) x),
    'users', (select coalesce(json_agg(x order by x.deleted_at desc), '[]') from (
      select pr.id, pr.name, pr.handle, pr.avatar_url, pr.deleted_at,
        (select count(*) from public.posts p where p.user_id = pr.id) as posts
      from public.profiles pr where pr.deleted_at is not null) x));
end $$;

-- Borra para siempre lo que lleva más de 30 días en la papelera.
-- Devuelve las URLs de las fotos para que el dashboard las borre de Storage.
create or replace function public.admin_purge(days int default 30)
returns json language plpgsql security definer set search_path = '' as $$
declare limit_at timestamptz := now() - make_interval(days => days); photos json; orphans json; np int; nu int;
begin
  if not public.is_admin() then raise exception 'Solo el admin' using errcode = '42501'; end if;
  select coalesce(json_agg(u), '[]') into photos from (
    select photo as u from public.posts where deleted_at < limit_at and photo like 'https://%'
    union all
    select p.photo from public.posts p join public.profiles pr on pr.id = p.user_id
      where pr.deleted_at < limit_at and p.photo like 'https://%'
    union all
    select avatar_url from public.profiles where deleted_at < limit_at and avatar_url like 'https://%'
    union all
    select banner_url from public.profiles where deleted_at < limit_at and banner_url like 'https://%') s;
  delete from public.posts where deleted_at < limit_at;
  get diagnostics np = row_count;
  delete from auth.users where id in (select id from public.profiles where deleted_at < limit_at and role <> 'admin');
  get diagnostics nu = row_count;
  -- Fotos huérfanas: archivos del bucket que ya no usa ninguna publicación (ni en la papelera) ni perfil.
  -- Solo las de más de 1 día, para no tocar una foto que se está subiendo ahora.
  select coalesce(json_agg(o.name), '[]') into orphans
  from storage.objects o
  where o.bucket_id = 'posts' and o.created_at < now() - interval '1 day'
    and not exists (select 1 from public.posts p where p.photo like '%/posts/' || o.name || '%')
    and not exists (select 1 from public.profiles pr where pr.avatar_url like '%/posts/' || o.name || '%' or pr.banner_url like '%/posts/' || o.name || '%');
  return json_build_object('photos', photos, 'orphans', orphans, 'posts', np, 'users', nu);
end $$;

revoke execute on function public.admin_trash_post(uuid, boolean) from public, anon;
revoke execute on function public.admin_suspend_user(uuid, boolean) from public, anon;
revoke execute on function public.admin_trash() from public, anon;
revoke execute on function public.admin_purge(int) from public, anon;
revoke execute on function public.trash_my_post(uuid, boolean) from public, anon;
grant execute on function public.trash_my_post(uuid, boolean) to authenticated;
grant execute on function public.admin_trash_post(uuid, boolean) to authenticated;
grant execute on function public.admin_suspend_user(uuid, boolean) to authenticated;
grant execute on function public.admin_trash() to authenticated;
grant execute on function public.admin_purge(int) to authenticated;
