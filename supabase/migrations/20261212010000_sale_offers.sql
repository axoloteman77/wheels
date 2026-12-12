-- Venta de piezas y ofertas.
-- posts: en venta (con precio en Bs opcional) y vendido.
-- contacts: número de WhatsApp de cada usuario. PRIVADO: solo lo ve su dueño.
-- offers: ofertas de compra. Las ven el comprador y el vendedor. El vendedor acepta o rechaza;
--   el número del comprador solo se le entrega al vendedor cuando aceptó (función offer_phone).
-- Se puede correr más de una vez.

-- ───────── posts: venta ─────────
alter table public.posts
  add column if not exists for_sale boolean not null default false,
  add column if not exists price numeric(10, 2),
  add column if not exists sold boolean not null default false;

alter table public.posts drop constraint if exists posts_price_check;
alter table public.posts add constraint posts_price_check check (price is null or (price >= 0 and price < 100000000));

create index if not exists posts_sale_idx on public.posts (for_sale) where for_sale and not sold;

-- ───────── contacts: número privado ─────────
create table if not exists public.contacts (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  phone      text not null check (phone ~ '^\+[0-9]{8,15}$'),
  updated_at timestamptz not null default now()
);
alter table public.contacts enable row level security;

drop policy if exists "contacts: solo el dueño" on public.contacts;
create policy "contacts: solo el dueño" on public.contacts
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ───────── offers ─────────
create table if not exists public.offers (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  buyer_id   uuid not null references public.profiles (id) on delete cascade,
  seller_id  uuid not null references public.profiles (id) on delete cascade,
  amount     numeric(10, 2) not null check (amount > 0 and amount < 100000000),
  message    text not null default '' check (char_length(message) <= 300),
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (buyer_id <> seller_id)
);
create index if not exists offers_post_idx on public.offers (post_id);
create index if not exists offers_seller_idx on public.offers (seller_id, created_at desc);
create index if not exists offers_buyer_idx on public.offers (buyer_id, created_at desc);
-- Una sola oferta activa por comprador y publicación
create unique index if not exists offers_one_open on public.offers (post_id, buyer_id) where status in ('pending', 'accepted');

alter table public.offers enable row level security;

drop policy if exists "offers: comprador y vendedor leen" on public.offers;
create policy "offers: comprador y vendedor leen" on public.offers
  for select to authenticated
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));

-- Ofertar: como uno mismo, a una publicación en venta (no vendida) cuyo dueño sea seller_id, y con número guardado
drop policy if exists "offers: ofertar" on public.offers;
create policy "offers: ofertar" on public.offers
  for insert to authenticated
  with check (
    buyer_id = (select auth.uid())
    and status = 'pending'
    and exists (select 1 from public.posts p where p.id = post_id and p.user_id = seller_id and p.for_sale and not p.sold)
    and exists (select 1 from public.contacts c where c.user_id = (select auth.uid()))
  );

drop policy if exists "offers: responder o retirar" on public.offers;
create policy "offers: responder o retirar" on public.offers
  for update to authenticated
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()))
  with check (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));

-- Solo se puede cambiar el estado (y no los montos ni las personas)
revoke update on public.offers from anon, authenticated;
grant update (status) on public.offers to authenticated;

-- Quién puede pasar a qué estado: el vendedor acepta/rechaza, el comprador retira
create or replace function public.offers_check_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = old.status then return new; end if;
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

drop trigger if exists offers_status on public.offers;
create trigger offers_status before update on public.offers
  for each row execute function public.offers_check_status();

-- Número del comprador para el vendedor, solo si aceptó la oferta
create or replace function public.offer_phone(offer uuid)
returns text language sql stable security definer set search_path = '' as $$
  select c.phone
  from public.offers o
  join public.contacts c on c.user_id = o.buyer_id
  where o.id = offer and o.status = 'accepted' and o.seller_id = (select auth.uid());
$$;
revoke execute on function public.offer_phone(uuid) from public, anon;
grant execute on function public.offer_phone(uuid) to authenticated;
