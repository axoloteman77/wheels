-- Fotos: el bucket "posts" acepta también GIF (animados) además de JPEG.
-- La app convierte JPG/PNG/WebP/AVIF a JPEG antes de subir; los GIF se suben tal cual.
-- Se puede correr aunque la migración de Storage anterior no se haya aplicado (o haya quedado a medias):
-- crea el bucket y las políticas que falten, sin duplicar las que ya existen.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posts', 'posts', true, 5242880, array['image/jpeg', 'image/gif'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'posts storage: listar mi carpeta') then
    create policy "posts storage: listar mi carpeta" on storage.objects
      for select to authenticated
      using (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'posts storage: subir en mi carpeta') then
    create policy "posts storage: subir en mi carpeta" on storage.objects
      for insert to authenticated
      with check (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'posts storage: cambiar en mi carpeta') then
    create policy "posts storage: cambiar en mi carpeta" on storage.objects
      for update to authenticated
      using (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text)
      with check (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'posts storage: borrar en mi carpeta') then
    create policy "posts storage: borrar en mi carpeta" on storage.objects
      for delete to authenticated
      using (bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'posts storage: admin borra') then
    create policy "posts storage: admin borra" on storage.objects
      for delete to authenticated
      using (bucket_id = 'posts' and (select public.is_admin()));
  end if;
end $$;
