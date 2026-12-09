# CollectorHub

Red social para coleccionistas de die-cast (Hot Wheels, Matchbox) y LEGO: un feed de hallazgos ("Collector Vault"), la colección personal ("Mi Garage") y un panel de admin ("Dashboard").

Responde siempre en **español**. La interfaz y los textos del código también van en español.

## Stack y comandos

- Next.js 16 (App Router, Turbopack), React 19, TypeScript estricto. El alias `@/*` apunta a `src/*`.
- Estilos: **CSS propio con variables**, no clases utilitarias de Tailwind (Tailwind está instalado pero no se usa en los componentes).
- `npm run dev`: servidor en localhost:3000
- `npm run build`: compilar y revisar tipos
- `npm run lint`: ESLint

La ruta del proyecto tiene espacios (`.../js dia antes del examen /proyecto/proyecto`), así que va siempre entre comillas en la shell.

## Estructura

```
src/app/            rutas: / (Vault), /garage, /dashboard, /login, /p/[id], /u/[handle]
  globals.css       variables (--bg, --s1..s3, --line, --pur, --lav, --grn, --org, --tx, --mu) y base
  animations.css    odómetro, loader, etc.
  pages.css         login, formularios, dashboard
  extras.css        menús/popovers, notificaciones, filtros, detalle, perfil, skeleton
src/components/     Vault (feed y Post), Garage, Dashboard, Header (+Bell, BottomNav), AppFrame,
                    PostModal, ShareModal, Menu (usePopover), PostDetail, Profile, Shell (Loader, Toast, Skeleton),
                    ui (Icon, Wheel, Avatar, Photo), Sprite (íconos SVG), Odometer, SplitText, Magnetic
src/context/        AuthContext (sesión, perfiles, posts, respects, follows, colección), AppContext (toast, shareOpen)
src/lib/store.ts    ÚNICA capa de datos (Supabase)
src/lib/supabase/   clientes de navegador y servidor
src/proxy.ts        sesión y protección de rutas
supabase/migrations esquema SQL, RLS, triggers y RPC
src/data/data.ts    datos de ejemplo (FINDS, PIECES, PEOPLE, CHIPS, POSTS semilla)
```

## Convenciones

- Componentes de cliente (`"use client"`), estilo compacto, con nombres cortos en los datos (`ti` título, `d` descripción, `c` canal, `sc` serie/escala, `r` respect, `m` comentarios, `h` matiz de color, `u` @handle, `a` autor).
- Los íconos se añaden como `<symbol id="i-nombre">` en `Sprite.tsx` y se usan con `<Icon n="nombre" />`. Los íconos disponibles son search, filter, plus, check, bookmark, msg, bell, x, link, down, left, right, home, share, users, image, spark, dots, trash, user y sliders.
- `Photo` muestra un gradiente según `h`, o `public/img/<slug>.jpg` si existe, o `src` (la foto subida).
- Los componentes no llaman a Supabase directamente: todo pasa por `store.ts` o `AuthContext`.
- Hay que respetar `prefers-reduced-motion` y la accesibilidad (aria-*, foco visible).
- Next 16: en las rutas dinámicas `params` es una Promise (`const { id } = await params`), y el middleware ahora se llama **`proxy.ts`**.
- Lint: no hay que meter errores nuevos.

## Estado actual

- **Supabase** (`src/lib/supabase/client.ts` y `server.ts`, esquema en `supabase/migrations/`, ya aplicadas las 4 migraciones). `store.ts` sigue siendo la única capa de datos; ya no usa localStorage salvo `ch_seen_<uid>` (notificaciones leídas).
- **Auth**: Supabase Auth con email y contraseña. La tabla `profiles` se crea con un trigger al registrarse. El admin se asigna por SQL (`role = 'admin'`) y borra usuarios con la RPC `admin_delete_user`.
- **`src/proxy.ts`** refresca la sesión y protege en el servidor `/garage` (pide sesión) y `/dashboard` (pide admin).
- **Tablas con RLS**: `posts`, `respects`, `comments`, `follows` y `collection_items`. Respect, comentarios (en `/p/[id]`), seguir y la colección persisten (con update optimista).
- Los posts se leen con `author:profiles!posts_user_id_fkey(name, handle)`: la relación tiene que ser explícita.
- **Tengo / Busco**: en cada post, "¿Lo tienes?" (`owned`) y "¿Lo buscas?" (`wishlist`) guardan en `collection_items`; Garage, perfil y la card de `ShareModal` muestran los contadores "Tengo" y "Busco".
- **Privacidad de la colección**: `profiles.collection_public` (por defecto `true`), se cambia con `setCollectionPublic`. Si es privada, la RLS de `collection_items` solo deja verla al dueño y al admin.
- **Storage**: bucket público `posts`, rutas `{user_id}/{post_id}.jpg`. `resizeImage` devuelve un Blob JPEG, `createPost` lo sube y guarda la URL pública en `posts.photo`; `removePost` borra también la foto. Las fotos viejas en base64 se siguen mostrando. La lectura de Storage es solo "listar mi carpeta" (la URL pública no pasa por RLS); por eso el admin no puede borrar fotos ajenas y quedan huérfanas al borrar posts de otros.
- **Métricas del dashboard en SQL**: RPC `admin_metrics(tz)` (solo admin, `security definer`) devuelve un JSON con totales, novedades de la semana, activos en 7 días, actividad de 14 días, top 5 y posts por canal. `adminMetrics()` en `store.ts` le pasa la zona horaria del navegador. `Dashboard.tsx` muestra 5 KPIs (incluido "Activos esta semana"), gráfico, top y canales, con skeleton mientras carga y error con "Reintentar"; se recalcula al borrar posts o usuarios. Las tablas de usuarios y publicaciones siguen saliendo de `AuthContext`.
- **Quitado**: la bitácora y el reto ya no existen en la interfaz.
- Hecho en lo visual: menú "···" en posts, filtros, campana, `/p/[id]`, `/u/[handle]`, skeleton de carga, accesibilidad y textos en español.

## Hacia dónde vamos

1. **Métricas**: falta "top coleccionistas" en `admin_metrics`.
2. **Interfaz**:
   - Notificaciones reales (respect, comentarios, seguidores).
   - Editar el perfil.
   - Descargar la card en PNG en `ShareModal` con `html-to-image` (falta `npm i html-to-image`).

La `service_role` key nunca va al cliente ni al repositorio. Mantén la forma de `PostRec` y `UserRec`. Antes de dar algo por terminado, corre `npm run build`.
