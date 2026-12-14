-- Calificación de la página (1 a 5 estrellas) sin necesidad de cuenta: nombre + estrellas + comentario opcional.
-- Una por persona: la base guarda la IP cifrada (sha256, nadie la ve) y si vuelve a calificar se actualiza la suya.
-- Nadie lee la tabla directamente: se anota con rate_site() y el admin ve el resumen con admin_ratings().
-- Se puede correr más de una vez.

create table if not exists public.ratings (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null check (char_length(name) between 2 and 40),
  stars smallint not null check (stars between 1 and 5),
  comment text check (char_length(comment) <= 280),
  ip_hash text not null unique
);

alter table public.ratings enable row level security;
revoke all on public.ratings from anon, authenticated;

-- IP de quien llama (Supabase la pasa en las cabeceras de la petición)
create or replace function public.client_ip()
returns text language sql stable set search_path = '' as $$
  select nullif(trim(split_part(coalesce(
    current_setting('request.headers', true)::json->>'cf-connecting-ip',
    current_setting('request.headers', true)::json->>'x-real-ip',
    current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1)), '');
$$;
revoke execute on function public.client_ip() from public, anon, authenticated;

-- Devuelve 'new' o 'updated'
create or replace function public.rate_site(p_name text, p_stars int, p_comment text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare ip text := public.client_ip(); h text; n text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  c text := nullif(btrim(coalesce(p_comment, '')), ''); fresh boolean;
begin
  if ip is null then raise exception 'No se pudo enviar. Intenta de nuevo.' using errcode = '22023'; end if;
  if char_length(n) < 2 or char_length(n) > 40 then raise exception 'Escribe tu nombre (2 a 40 letras).' using errcode = '22023'; end if;
  if p_stars is null or p_stars < 1 or p_stars > 5 then raise exception 'Elige de 1 a 5 estrellas.' using errcode = '22023'; end if;
  if char_length(c) > 280 then raise exception 'El comentario puede tener hasta 280 letras.' using errcode = '22023'; end if;
  if c ~* '(https?://|www\.|\.(com|net|xyz|ru|io)\y)' then raise exception 'El comentario no puede tener enlaces.' using errcode = '22023'; end if;
  h := encode(sha256(convert_to('collectorhub-rating:' || ip, 'UTF8')), 'hex');
  insert into public.ratings (name, stars, comment, ip_hash) values (n, p_stars, c, h)
  on conflict (ip_hash) do update set name = excluded.name, stars = excluded.stars, comment = excluded.comment, updated_at = now()
  returning (xmax = 0) into fresh;
  return case when fresh then 'new' else 'updated' end;
end $$;
revoke execute on function public.rate_site(text, int, text) from public;
grant execute on function public.rate_site(text, int, text) to anon, authenticated;

-- Resumen para el dashboard: promedio, total, reparto por estrellas y las últimas 100
create or replace function public.admin_ratings()
returns json language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Solo el admin' using errcode = '42501'; end if;
  return json_build_object(
    'avg', (select round(avg(stars)::numeric, 2) from public.ratings),
    'n', (select count(*) from public.ratings),
    'dist', (select json_agg(json_build_object('stars', s, 'n', (select count(*) from public.ratings r where r.stars = s)) order by s desc) from generate_series(1, 5) s),
    'latest', (select coalesce(json_agg(x), '[]') from (
      select id, name, stars, comment, updated_at as at from public.ratings order by updated_at desc limit 100) x));
end $$;
revoke execute on function public.admin_ratings() from public, anon;
grant execute on function public.admin_ratings() to authenticated;

create or replace function public.admin_delete_rating(target bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Solo el admin' using errcode = '42501'; end if;
  delete from public.ratings where id = target;
end $$;
revoke execute on function public.admin_delete_rating(bigint) from public, anon;
grant execute on function public.admin_delete_rating(bigint) to authenticated;
