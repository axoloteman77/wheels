-- Categorías, marca, venta final y estadísticas del dashboard.
-- 1) posts.channel pasa a ser la CATEGORÍA (autos | lego | figuras | gunpla | cartas | otros) y posts.scale la SUBCATEGORÍA
--    (1:64, Technic, Anime…). Lo ya publicado se convierte solo (r/HotWheels, r/JDM, r/Customs → autos; r/LEGO → lego).
-- 2) posts.brand: marca opcional (Hot Wheels, Matchbox…).
-- 3) Al marcar como vendida se guarda la fecha y el precio final (la oferta aceptada o, si no hubo, el precio pedido),
--    y las ofertas pendientes se rechazan.
-- 4) admin_stats(): números para el dashboard (ventas, mercado, ofertas, lo más buscado, etiquetas, registros, top).
-- Se puede correr más de una vez.

-- ───────── categorías ─────────
alter table public.posts
  add column if not exists brand text,
  add column if not exists sold_at timestamptz,
  add column if not exists sold_price numeric(10, 2);

-- Etiquetas que antes eran "canales"
update public.posts set tags = array_append(tags, 'JDM') where channel = 'r/JDM' and not ('JDM' = any(tags));
update public.posts set tags = array_append(tags, 'Custom') where channel = 'r/Customs' and not ('Custom' = any(tags));
update public.posts set brand = 'Hot Wheels' where (channel = 'r/HotWheels' or 'Hot Wheels' = any(tags)) and brand is null;
update public.posts set brand = 'Matchbox' where 'Matchbox' = any(tags) and brand is null;

update public.posts set
  scale = case
    when scale ~ '1:64' then '1:64'
    when scale ~ '1:43' then '1:43'
    when scale ~ '1:24' then '1:24'
    when scale ~ '1:18' then '1:18'
    when scale ~* 'technic' then 'Technic'
    when scale ~* 'icons' then 'Icons'
    when scale ~* 'star ?wars' then 'Star Wars'
    when channel ~* 'lego' then 'Otro'
    else coalesce(nullif(scale, ''), 'Otra') end,
  channel = case when channel ~* 'lego' then 'lego' else 'autos' end
where channel not in ('autos', 'lego', 'figuras', 'gunpla', 'cartas', 'otros');

-- Una pieza de LEGO con escala de auto (1:16 de Icons ya quedó como Icons): nada más que ajustar
update public.posts set scale = 'Otra' where channel = 'autos' and scale = 'Otro';

alter table public.posts drop constraint if exists posts_category_check;
alter table public.posts add constraint posts_category_check check (channel in ('autos', 'lego', 'figuras', 'gunpla', 'cartas', 'otros'));
alter table public.posts drop constraint if exists posts_subcat_check;
alter table public.posts add constraint posts_subcat_check check (char_length(scale) between 1 and 40);
alter table public.posts drop constraint if exists posts_brand_check;
alter table public.posts add constraint posts_brand_check check (brand is null or char_length(brand) between 1 and 40);
alter table public.posts drop constraint if exists posts_tags_check;
alter table public.posts add constraint posts_tags_check check (cardinality(tags) <= 6);

create index if not exists posts_channel_idx on public.posts (channel);

-- ───────── venta final ─────────
create or replace function public.posts_on_sold()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.sold and not coalesce(old.sold, false) then
    new.sold_at := now();
    new.sold_price := coalesce(
      (select o.amount from public.offers o where o.post_id = new.id and o.status = 'accepted' order by o.updated_at desc limit 1),
      new.price);
    -- Las ofertas que quedaban pendientes ya no tienen sentido
    update public.offers set status = 'rejected', updated_at = now() where post_id = new.id and status = 'pending';
  elsif not new.sold then
    new.sold_at := null;
    new.sold_price := null;
  end if;
  return new;
end $$;

drop trigger if exists posts_sold on public.posts;
create trigger posts_sold before update of sold on public.posts
  for each row execute function public.posts_on_sold();

-- El trigger de estados de ofertas deja pasar el rechazo automático (lo hace la función de arriba, no una persona)
create or replace function public.offers_check_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = old.status then return new; end if;
  if pg_trigger_depth() > 1 then new.updated_at := now(); return new; end if; -- cambio automático (pieza vendida)
  if new.status in ('accepted', 'rejected') and (select auth.uid()) is distinct from old.seller_id then
    raise exception 'Solo el vendedor puede aceptar o rechazar';
  end if;
  if new.status = 'withdrawn' and (select auth.uid()) is distinct from old.buyer_id then
    raise exception 'Solo el comprador puede retirar su oferta';
  end if;
  if old.status in ('rejected', 'withdrawn') then
    raise exception 'La oferta ya está cerrada';
  end if;
  new.updated_at := now();
  return new;
end $$;

-- ───────── estadísticas del dashboard (solo admin) ─────────
create or replace function public.admin_stats(tz text default 'UTC')
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date;
  month0 timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Solo el admin puede ver las estadísticas' using errcode = '42501';
  end if;
  begin
    today := (now() at time zone tz)::date;
  exception when others then
    tz := 'UTC'; today := (now() at time zone tz)::date;
  end;
  month0 := date_trunc('month', now() at time zone tz) at time zone tz;

  return json_build_object(
    -- 1) lo más vendido por categoría y subcategoría
    'sold_by_cat', (select coalesce(json_agg(x order by x.n desc), '[]') from (
      select channel as cat, scale as sub, count(*) as n, round(avg(sold_price), 2) as avg
      from public.posts where sold group by channel, scale order by count(*) desc limit 10) x),
    -- 2) mercado
    'on_sale', (select count(*) from public.posts where for_sale and not sold),
    'sold_month', (select count(*) from public.posts where sold and sold_at >= month0),
    'sold_total', (select coalesce(sum(sold_price), 0) from public.posts where sold),
    'sold_month_total', (select coalesce(sum(sold_price), 0) from public.posts where sold and sold_at >= month0),
    'avg_price', (select coalesce(json_agg(x order by x.n desc), '[]') from (
      select channel as cat, scale as sub, round(avg(price), 2) as avg, count(*) as n
      from public.posts where for_sale and price is not null group by channel, scale order by count(*) desc limit 8) x),
    -- 3) ofertas
    'offers', (select json_build_object(
      'pending', count(*) filter (where status = 'pending'),
      'accepted', count(*) filter (where status = 'accepted'),
      'rejected', count(*) filter (where status = 'rejected'),
      'withdrawn', count(*) filter (where status = 'withdrawn'),
      'posts_with_offers', count(distinct post_id),
      'posts_sold', (select count(*) from public.posts p where p.sold and exists (select 1 from public.offers o where o.post_id = p.id)))
      from public.offers),
    -- 4) lo más buscado (marcado como "Busco") y si alguien lo vende
    'wanted', (select coalesce(json_agg(x order by x.n desc), '[]') from (
      select p.id, p.title, p.channel as cat, p.scale as sub, count(*) as n, (p.for_sale and not p.sold) as on_sale
      from public.collection_items i join public.posts p on p.id = i.post_id
      where i.kind = 'wishlist' group by p.id order by count(*) desc limit 8) x),
    'wanted_by_cat', (select coalesce(json_agg(x order by x.n desc), '[]') from (
      select p.channel as cat, count(*) as n
      from public.collection_items i join public.posts p on p.id = i.post_id
      where i.kind = 'wishlist' group by p.channel) x),
    -- 5) etiquetas: esta semana vs la anterior
    'tags', (select coalesce(json_agg(x order by x.now desc, x.prev), '[]') from (
      select tag, count(*) filter (where created_at >= now() - interval '7 days') as now,
                  count(*) filter (where created_at < now() - interval '7 days') as prev
      from public.posts, unnest(tags) as tag
      where created_at >= now() - interval '14 days'
      group by tag order by 2 desc limit 10) x),
    -- 6) registros por día (14 días) y cuentas sin confirmar
    'signups', (select json_agg(json_build_object('day', d::date, 'n',
        (select count(*) from auth.users u where (u.created_at at time zone tz)::date = d::date)) order by d)
      from generate_series(today - 13, today, interval '1 day') d),
    'unconfirmed', (select count(*) from auth.users where email_confirmed_at is null),
    -- 7) coleccionistas más activos (publicaciones + comentarios + ventas)
    'top_users', (select coalesce(json_agg(x order by x.score desc), '[]') from (
      select pr.id, pr.name, pr.handle,
        (select count(*) from public.posts p where p.user_id = pr.id) as posts,
        (select count(*) from public.comments c where c.user_id = pr.id) as comments,
        (select count(*) from public.posts p where p.user_id = pr.id and p.sold) as sold,
        (select count(*) from public.posts p where p.user_id = pr.id) * 3
          + (select count(*) from public.comments c where c.user_id = pr.id)
          + (select count(*) from public.posts p where p.user_id = pr.id and p.sold) * 5 as score
      from public.profiles pr order by score desc limit 5) x)
  );
end $$;

revoke execute on function public.admin_stats(text) from public, anon;
grant execute on function public.admin_stats(text) to authenticated;
