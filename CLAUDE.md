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
src/context/        AuthContext (usuarios, sesión, posts), AppContext (owned/wish, toast, shareOpen)
src/lib/store.ts    ÚNICA capa de datos (localStorage) → es lo que se reemplaza por Supabase
src/data/data.ts    datos de ejemplo (FINDS, PIECES, PEOPLE, CHIPS, POSTS semilla)
```

## Convenciones

- Componentes de cliente (`"use client"`), estilo compacto, con nombres cortos en los datos (`ti` título, `d` descripción, `c` canal, `sc` serie/escala, `r` respect, `m` comentarios, `h` matiz de color, `u` @handle, `a` autor).
- Los íconos se añaden como `<symbol id="i-nombre">` en `Sprite.tsx` y se usan con `<Icon n="nombre" />`. Los íconos disponibles son search, filter, plus, check, bookmark, msg, bell, x, link, down, left, right, home, share, users, image, spark, dots, trash, user y sliders.
- `Photo` muestra un gradiente según `h`, o `public/img/<slug>.jpg` si existe, o `src` (la foto subida).
- Los componentes no tocan localStorage directamente: todo pasa por `store.ts` o `AuthContext`. Así la migración a Supabase solo cambia esa capa.
- Hay que respetar `prefers-reduced-motion` y la accesibilidad (aria-*, foco visible).
- Next 16: en las rutas dinámicas `params` es una Promise (`const { id } = await params`), y el middleware ahora se llama **`proxy.ts`**.
- Lint: `AuthContext.tsx` tiene un error que ya existía (`react-hooks/set-state-in-effect`, por leer localStorage en un efecto). Se arregla al migrar a Supabase. No hay que meter errores nuevos.

## Estado actual

- Todo vive en **localStorage** (`ch_users`, `ch_posts`, `ch_session`, `ch_seen_<uid>`). Las contraseñas están en texto plano y el admin está fijo (`admin / 1234`, en `store.ts`). La protección de rutas (`AppFrame`) se hace solo en el cliente.
- Las publicaciones semilla tienen `uid: "seed"`, y sus perfiles se resuelven por handle (`/u/dvega`, `/u/brickbylu`, `/u/sofi.customs`).
- Respect, "lo tengo", wishlist y seguir son `useState` locales (se pierden al recargar). En `AppContext`, Owned 124 y Wishlist 15 son números fijos.
- Las fotos se guardan como base64 reducido (`lib/image.ts`) dentro de localStorage.

### Cambios de diseño ya hechos (sesión del 8 dic 2026)

- Dashboard: se arregló el tamaño de los KPIs (el bug era que `.kpi span` también achicaba el odómetro; ahora se usan `.kl` y `.kd`). Se añadieron íconos y el "+N esta semana" en los KPIs, el gráfico de actividad de 14 días (publicaciones y registros), el top 5 de publicaciones y avatares con enlaces en las tablas.
- Menú "···" en cada post (`Menu.tsx`): ver publicación, ver perfil, copiar enlace y eliminar con confirmación (solo el dueño o el admin).
- Panel de filtros en el buscador (por canal y por serie). Los canales de la barra lateral cuentan publicaciones reales.
- La campana de notificaciones (`Bell` en `Header.tsx`) muestra posts nuevos de otros usuarios, con contador de no leídos.
- Páginas nuevas: `/p/[id]` (`PostDetail`) y `/u/[handle]` (`Profile`). El nombre de usuario del header enlaza al perfil propio.
- En Garage, la pestaña "Publicaciones" muestra los posts propios y el Respect es la suma real.
- `Skeleton` de carga en `AppFrame`, en lugar de dejar la pantalla en blanco.

## Hacia dónde vamos

1. **Supabase (lo siguiente)**
   - Instalar `@supabase/supabase-js` y `@supabase/ssr`, con `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
   - Crear un cliente de navegador y uno de servidor, y un `proxy.ts` que refresque la sesión y proteja `/dashboard` y `/garage` en el servidor.
   - La `service_role` key nunca va al cliente ni al repositorio.
2. **Auth**
   - Supabase Auth con email y contraseña.
   - Tabla `profiles` (id = auth.users.id, name, handle único, avatar_url, role 'user'|'admin', created_at), creada con un trigger al registrarse.
   - El admin se asigna por SQL. Se elimina el admin fijo de `store.ts`.
3. **Tablas con RLS**
   - `posts`, `respects` (PK user_id+post_id), `comments`, `follows` (follower, following) y `collection_items` (owned/wishlist), que reemplaza a PIECES y a los contadores fijos.
   - Reglas: todos leen, cada uno escribe o borra lo suyo, y el admin puede borrar todo.
4. **Storage**
   - Bucket `posts` con rutas `{user_id}/{post_id}.jpg`. Se mantiene `resizeImage` antes de subir.
5. **Métricas del dashboard en SQL**
   - Vistas o funciones RPC que solo puede usar el admin: registros y posts por día, usuarios activos por día y por semana, engagement, top posts, top coleccionistas y posts por canal.
   - Los gráficos con Recharts (o mantener los de CSS actuales).
6. **Pendientes de interfaz**
   - Descargar la card en PNG en `ShareModal` con `html-to-image` (falta instalarlo: `npm i html-to-image`).
   - Comentarios reales en `/p/[id]`.
   - Persistir respect, "lo tengo", wishlist y follow.
   - Notificaciones reales (respect, comentarios, seguidores).
   - Editar el perfil.

Al migrar, mantén la forma de los tipos (`PostRec`, `UserRec`) o adapta los componentes poco a poco, sin romper las pantallas existentes. Antes de dar algo por terminado, corre `npm run build`.
