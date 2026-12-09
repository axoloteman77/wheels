-- Fotos de las publicaciones en Storage: bucket público "posts".
-- Ruta de cada foto: {user_id}/{post_id}.jpg

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posts', 'posts', true, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Leer por la API (list/download) solo dentro de mi carpeta {user_id}/.
-- Las fotos se muestran igual a todos con la URL pública: el bucket es público y esa URL no pasa por RLS.
create policy "posts storage: listar mi carpeta" on storage.objects
  for select to authenticated
  using (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Cada usuario sube, cambia o borra solo dentro de su carpeta {user_id}/
create policy "posts storage: subir en mi carpeta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "posts storage: cambiar en mi carpeta" on storage.objects
  for update to authenticated
  using (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "posts storage: borrar en mi carpeta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- El admin puede borrar publicaciones ajenas: también tiene que poder borrar su foto
create policy "posts storage: admin borra" on storage.objects
  for delete to authenticated
  using (bucket_id = 'posts' and (select public.is_admin()));
