-- Colección pública o privada.
-- Por defecto pública (como hasta ahora). Si es privada, solo el dueño (y el admin) ve sus collection_items.

alter table public.profiles
  add column if not exists collection_public boolean not null default true;

-- El dueño puede cambiar este campo desde la app (sigue sin poder tocar role)
grant update (collection_public) on public.profiles to authenticated;

drop policy if exists "collection: todos leen" on public.collection_items;
create policy "collection: pública, propia o admin" on public.collection_items
  for select using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or exists (select 1 from public.profiles p where p.id = user_id and p.collection_public)
  );
