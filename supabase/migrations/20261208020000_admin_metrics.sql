-- Métricas del dashboard calculadas en la base, solo para el admin.
-- Devuelve un único JSON con totales, novedades de la semana, actividad diaria,
-- top de publicaciones, publicaciones por canal y usuarios activos.
-- tz: zona horaria del navegador, para que "hoy" y los días del gráfico coincidan con los del admin.

create or replace function public.admin_metrics(tz text default 'UTC')
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  week  timestamptz := now() - interval '7 days';
  today date;
  res   json;
begin
  if not public.is_admin() then
    raise exception 'Solo el admin puede ver las métricas' using errcode = '42501';
  end if;

  -- Una zona horaria desconocida no rompe el dashboard: se usa UTC
  begin
    today := (now() at time zone tz)::date;
  exception when others then
    tz := 'UTC';
    today := (now() at time zone tz)::date;
  end;

  select json_build_object(
    'users',      (select count(*) from public.profiles),
    'posts',      (select count(*) from public.posts),
    'respects',   (select count(*) from public.respects),
    'comments',   (select count(*) from public.comments),
    'new_users',  (select count(*) from public.profiles where created_at > week),
    'new_posts',  (select count(*) from public.posts where created_at > week),

    -- Usuarios distintos que publicaron, dieron respect o comentaron en los últimos 7 días
    'active_week', (
      select count(distinct uid) from (
        select user_id as uid from public.posts    where created_at > week and user_id is not null
        union
        select user_id        from public.respects where created_at > week
        union
        select user_id        from public.comments where created_at > week
      ) a
    ),

    -- Últimos 14 días (el último es hoy), con ceros en los días sin actividad
    'activity', (
      select json_agg(json_build_object('day', d.day, 'posts', coalesce(p.n, 0), 'users', coalesce(u.n, 0)) order by d.day)
      from (select today - 13 + i as day from generate_series(0, 13) as g(i)) d
      left join (
        select (created_at at time zone tz)::date as day, count(*) as n
        from public.posts group by 1
      ) p on p.day = d.day
      left join (
        select (created_at at time zone tz)::date as day, count(*) as n
        from public.profiles group by 1
      ) u on u.day = d.day
    ),

    -- Top 5 por respects + comentarios
    'top', coalesce((
      select json_agg(t order by t.score desc, t.created_at desc)
      from (
        select p.id, p.title, p.channel, p.created_at,
               coalesce(pr.name, p.author_name, 'Coleccionista') as author,
               (select count(*) from public.respects r where r.post_id = p.id)
             + (select count(*) from public.comments c where c.post_id = p.id) as score
        from public.posts p
        left join public.profiles pr on pr.id = p.user_id
        order by score desc, p.created_at desc
        limit 5
      ) t
    ), '[]'::json),

    -- Publicaciones por canal, de más a menos
    'channels', coalesce((
      select json_agg(json_build_object('channel', channel, 'n', n) order by n desc, channel)
      from (select channel, count(*) as n from public.posts group by channel) c
    ), '[]'::json)
  ) into res;

  return res;
end;
$$;

revoke execute on function public.admin_metrics(text) from public, anon;
grant execute on function public.admin_metrics(text) to authenticated;
