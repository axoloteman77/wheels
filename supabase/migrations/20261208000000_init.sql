-- CollectorHub · esquema inicial
-- profiles, posts, respects, comments, follows y collection_items, todas con RLS.
-- Reglas: todos leen, cada uno escribe o borra lo suyo y el admin puede borrar todo.

-- ───────────────────────── profiles ─────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 60),
  handle      text not null unique check (handle ~ '^[a-z0-9._]{3,20}$'),
  avatar_url  text,
  role        text not null default 'user' check (role in ('user', 'admin')),
  created_at  timestamptz not null default now()
);

-- ¿El usuario actual es admin? (security definer para no chocar con la RLS de profiles)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Crea el perfil al registrarse, con el name y el handle que manda signUp (options.data)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, handle)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
    lower(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'handle'), ''),
      'u' || substr(replace(new.id::text, '-', ''), 1, 10)
    ))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;

create policy "profiles: todos leen" on public.profiles
  for select using (true);
create policy "profiles: cada uno edita el suyo" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Nadie puede cambiarse el rol desde el cliente: solo estas columnas se pueden editar
revoke update on public.profiles from anon, authenticated;
grant update (name, handle, avatar_url) on public.profiles to authenticated;

-- El admin borra cuentas completas (auth.users → cascada a profiles y a todo lo demás)
create or replace function public.admin_delete_user(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo el admin puede eliminar usuarios' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = target and role = 'admin') then
    raise exception 'No se puede eliminar a un admin' using errcode = '42501';
  end if;
  delete from auth.users where id = target;
end;
$$;
revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;

-- ───────────────────────── posts ─────────────────────────
create table public.posts (
  id            uuid primary key default gen_random_uuid(),
  -- null solo en las publicaciones semilla (sin cuenta): usan author_name / author_handle
  user_id       uuid references public.profiles (id) on delete cascade,
  author_name   text,
  author_handle text,
  channel       text not null,
  scale         text not null,
  tags          text[] not null default '{}',
  title         text not null check (char_length(title) between 1 and 120),
  body          text not null default '' check (char_length(body) <= 2000),
  hue           int not null default 0,
  img           text not null default '',
  photo         text, -- URL pública en Storage (bucket posts); las fotos viejas son base64
  created_at    timestamptz not null default now()
);
create index posts_created_idx on public.posts (created_at desc);
create index posts_user_idx on public.posts (user_id);

alter table public.posts enable row level security;

create policy "posts: todos leen" on public.posts
  for select using (true);
create policy "posts: publicar como uno mismo" on public.posts
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "posts: editar lo propio" on public.posts
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "posts: borrar lo propio o admin" on public.posts
  for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ───────────────────────── respects ─────────────────────────
create table public.respects (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index respects_post_idx on public.respects (post_id);

alter table public.respects enable row level security;

create policy "respects: todos leen" on public.respects
  for select using (true);
create policy "respects: dar como uno mismo" on public.respects
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "respects: quitar lo propio o admin" on public.respects
  for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ───────────────────────── comments ─────────────────────────
create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);

alter table public.comments enable row level security;

create policy "comments: todos leen" on public.comments
  for select using (true);
create policy "comments: comentar como uno mismo" on public.comments
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "comments: editar lo propio" on public.comments
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "comments: borrar lo propio o admin" on public.comments
  for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ───────────────────────── follows ─────────────────────────
create table public.follows (
  follower_id  uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);

alter table public.follows enable row level security;

create policy "follows: todos leen" on public.follows
  for select using (true);
create policy "follows: seguir como uno mismo" on public.follows
  for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "follows: dejar de seguir o admin" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()) or (select public.is_admin()));

-- ───────────────────────── collection_items ─────────────────────────
-- "Lo tengo" (owned) y wishlist. Si sale de un post guarda post_id; la pieza sobrevive si el post se borra.
create table public.collection_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('owned', 'wishlist')),
  post_id    uuid references public.posts (id) on delete set null,
  name       text not null check (char_length(name) between 1 and 120),
  meta       text not null default '',
  state      text not null default '',
  hue        int not null default 0,
  img        text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, post_id, kind)
);
create index collection_user_idx on public.collection_items (user_id, kind);

alter table public.collection_items enable row level security;

create policy "collection: todos leen" on public.collection_items
  for select using (true);
create policy "collection: agregar lo propio" on public.collection_items
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "collection: editar lo propio" on public.collection_items
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "collection: borrar lo propio o admin" on public.collection_items
  for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ───────────────────────── semilla ─────────────────────────
-- Las tres publicaciones de ejemplo (antes en data.ts). Sin cuenta: sus perfiles se resuelven por handle.
insert into public.posts (id, author_name, author_handle, channel, scale, tags, title, body, hue, img, created_at) values
  ('00000000-0000-4000-8000-000000000001', 'Diego Vega', 'dvega', 'r/JDM', 'Diecast / 1:64',
   array['Custom', 'JDM', 'Hot Wheels'], 'Midnight Purple. Ahora en 1:64.',
   'Repintado a mano en púrpura perla, ruedas de goma y un acabado satinado que cambia con la luz. Tres fines de semana de trabajo.',
   270, 'Nissan Skyline GT-R R34', now() - interval '12 minutes'),
  ('00000000-0000-4000-8000-000000000002', 'Lucía Montes', 'brickbylu', 'r/LEGO', 'LEGO Icons / 1:16',
   array['MOC', 'LEGO', '1.458 piezas'], 'Un clásico, ladrillo a ladrillo.',
   'Montaje del Porsche 911 en naranja con interior completo. Lo más difícil fue alinear el alerón trasero.',
   28, 'Porsche 911 Turbo', now() - interval '42 minutes'),
  ('00000000-0000-4000-8000-000000000003', 'Sofía Reyes', 'sofi.customs', 'r/Customs', 'Diecast / 1:64',
   array['Custom', 'Datsun'], 'Bluebird 510 con franjas rojas.',
   'Calcas hechas en casa y un lavado oscuro para resaltar las líneas de la carrocería.',
   350, 'Datsun Bluebird 510', now() - interval '2 hours');
