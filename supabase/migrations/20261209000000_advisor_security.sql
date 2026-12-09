-- Avisos del Advisor de Supabase (funciones SECURITY DEFINER expuestas por /rest/v1/rpc).

-- 1) handle_new_user() solo la dispara el trigger de auth.users: nadie tiene que llamarla por la API.
--    El permiso EXECUTE de una función de trigger se comprueba al crear el trigger, no al dispararse,
--    así que el registro sigue funcionando.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 2) is_admin() no necesita SECURITY DEFINER: la RLS de profiles deja leer a todos ("profiles: todos leen"),
--    así que como SECURITY INVOKER da el mismo resultado sin saltarse la RLS.
--    Sigue ejecutable por anon y authenticated porque la usan las políticas
--    (p. ej. "collection: pública, propia o admin" también se evalúa para anon).
alter function public.is_admin() security invoker;

-- 3) admin_delete_user(uuid) y admin_metrics(text) se quedan como SECURITY DEFINER a propósito:
--    tienen que tocar auth.users y datos de todos, y lo primero que hacen es comprobar is_admin().
--    Ya están revocadas para public y anon; el aviso para authenticated es esperado.
