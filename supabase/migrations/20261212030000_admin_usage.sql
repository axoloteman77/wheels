-- Uso del plan gratis, solo para el admin: tamaño de la base, fotos, usuarios activos del mes
-- y correos de autenticación enviados (hoy y en la última hora). Los correos se estiman con las
-- marcas de tiempo que Supabase guarda al enviar confirmaciones, recuperaciones y cambios de correo.
-- tz: zona horaria del navegador, para que "hoy" sea el día del admin.

create or replace function public.admin_usage(tz text default 'UTC')
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  day0 timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Solo el admin puede ver el uso' using errcode = '42501';
  end if;
  begin
    day0 := date_trunc('day', now() at time zone tz) at time zone tz;
  exception when others then
    day0 := date_trunc('day', now());
  end;

  return json_build_object(
    'db_bytes', pg_database_size(current_database()),
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'storage_files', (select count(*) from storage.objects),
    'users', (select count(*) from auth.users),
    'mau', (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
    'emails_today', (
      (select count(*) from auth.users where confirmation_sent_at >= day0)
      + (select count(*) from auth.users where recovery_sent_at >= day0)
      + (select count(*) from auth.users where email_change_sent_at >= day0)),
    'emails_hour', (
      (select count(*) from auth.users where confirmation_sent_at >= now() - interval '1 hour')
      + (select count(*) from auth.users where recovery_sent_at >= now() - interval '1 hour')
      + (select count(*) from auth.users where email_change_sent_at >= now() - interval '1 hour'))
  );
end $$;

revoke execute on function public.admin_usage(text) from public, anon;
grant execute on function public.admin_usage(text) to authenticated;
