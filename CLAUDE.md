# CollectorHub

Red social para coleccionistas de die-cast (Hot Wheels, Matchbox) y LEGO: un feed de hallazgos ("Collector Vault"), el perfil con la colección (Tengo / Busco; el antiguo "Mi Garage" se fusionó con el perfil) y un panel de admin ("Dashboard").

Responde siempre en **español**. La interfaz y los textos del código también van en español.

## Stack y comandos

- Next.js 16 (App Router, Turbopack), React 19, TypeScript estricto. El alias `@/*` apunta a `src/*`.
- Estilos: **CSS propio con variables**, no clases utilitarias de Tailwind (Tailwind está instalado pero no se usa en los componentes).
- `npm run dev`: servidor en localhost:3000
- `npm run build`: compilar y revisar tipos
- `npm run lint`: ESLint
- `npm test`: tests de Vitest (`tests/`, funciones puras: validaciones, `errMsg`, `ago`, `clip`)

La ruta del proyecto tiene espacios (`.../js dia antes del examen /proyecto/proyecto`), así que va siempre entre comillas en la shell.

## Estructura

```
src/app/            rutas: / (Vault), /garage (redirige a mi perfil), /dashboard, /login, /p/[id], /u/[handle]
  globals.css       variables (--bg, --s1..s3, --line, --pur, --lav, --grn, --org, --tx, --mu) y base
  animations.css    odómetro, loader, etc.
  pages.css         login, formularios, dashboard
  extras.css        menús/popovers, notificaciones, filtros, detalle, perfil, skeleton
src/components/     Vault (feed y Post), Garage (solo redirección), Dashboard, Header (+Bell, BottomNav), AppFrame,
                    PostModal, ShareModal, Menu (usePopover), PostDetail, Profile, Shell (Loader, Toast, Skeleton),
                    ui (Icon, Wheel, Avatar, Photo), Sprite (íconos SVG), Odometer, SplitText, Magnetic
src/context/        AuthContext (sesión, perfiles, posts, respects, follows, colección), AppContext (toast, shareOpen)
src/lib/store.ts    ÚNICA capa de datos (Supabase)
src/lib/supabase/   clientes de navegador, servidor y `public.ts` (anon, sin cookies, para metadatos/OG)
src/lib/validate.ts validaciones puras (nombre, usuario, correo, contraseña, safeNext)
src/lib/og/         datos e imagen (OgCard) de las vistas previas al compartir
src/proxy.ts        sesión y protección de rutas
supabase/migrations esquema SQL, RLS, triggers y RPC
src/data/data.ts    solo CHIPS (atajos de búsqueda)
scripts/            migrate-photos.mjs (uso único: fotos base64 → Storage)
tests/              Vitest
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
- **Tengo / Busco**: en cada post, "¿Lo tienes?" (`owned`) y "¿Lo buscas?" (`wishlist`) guardan en `collection_items`; el perfil y la card de `ShareModal` muestran los contadores "Tengo" y "Busco".
- **Privacidad de la colección**: `profiles.collection_public` (por defecto `true`), se cambia con `setCollectionPublic`. Si es privada, la RLS de `collection_items` solo deja verla al dueño y al admin.
- **Storage**: bucket público `posts`, rutas `{user_id}/{post_id}.jpg`. `resizeImage` devuelve un Blob JPEG, `createPost` lo sube y guarda la URL pública en `posts.photo`; `removePost` borra también la foto. Las fotos viejas en base64 se siguen mostrando. La lectura de Storage es solo "listar mi carpeta" (la URL pública no pasa por RLS); por eso el admin no puede borrar fotos ajenas y quedan huérfanas al borrar posts de otros.
- **Métricas del dashboard en SQL**: RPC `admin_metrics(tz)` (solo admin, `security definer`) devuelve un JSON con totales, novedades de la semana, activos en 7 días, actividad de 14 días, top 5 y posts por canal. `adminMetrics()` en `store.ts` le pasa la zona horaria del navegador. `Dashboard.tsx` muestra 5 KPIs (incluido "Activos esta semana"), gráfico, top y canales, con skeleton mientras carga y error con "Reintentar"; se recalcula al borrar posts o usuarios. Las tablas de usuarios y publicaciones siguen saliendo de `AuthContext`.
- **Correos de Auth**: `/auth/confirm` acepta `?code=` (plantillas por defecto de Supabase, flujo PKCE: el enlace sirve solo en el mismo navegador) y `?token_hash=&type=` (si algún día hay SMTP propio y plantillas editadas). `signUp` y `requestPasswordReset` redirigen a `/auth/confirm?next=...`. "¿Olvidaste tu contraseña?" en el login y `/auth/reset` para elegir la nueva.
- **Vista pública**: `/p/[id]` y `/u/[handle]` se ven sin sesión (solo lectura). Sin sesión, el Header muestra solo "Iniciar sesión", no hay BottomNav y las acciones se cambian por "Inicia sesión para…". El login vuelve a `?next=` (validado con `safeNext`). `proxy.ts` también manda `next` al redirigir.
- **Vista previa al compartir**: `generateMetadata` en `/p/[id]` y `/u/[handle]` y `opengraph-image.tsx` (raíz, post y perfil, 1200×630, estilo EVA). `metadataBase` sale de `NEXT_PUBLIC_SITE_URL` o, en Vercel, de `VERCEL_PROJECT_PRODUCTION_URL`.
- **Editar perfil** (`ProfileEdit.tsx`, botón en mi perfil): nombre, usuario y avatar. El avatar va al bucket `posts` en `{uid}/avatar.jpg` (upsert) con `?v=timestamp`. `Avatar` acepta `src` y, si la foto no carga, vuelve a las iniciales. `avatarOf(uid)` en `AuthContext`.
- **Notificaciones reales** (`Bell` en `Header.tsx`): `listNotifications` calcula al vuelo Respect y comentarios en mis posts y nuevos seguidores (sin tabla). Se recargan al abrir y cada 60 s con la pestaña visible; el contador de no leídas usa `ch_seen_<uid>`.
- **Quitado**: la bitácora y el reto ya no existen en la interfaz.
- **@usuario**: admite a-z, 0-9, ñ, `.`, `_` y `-` (3 a 20, en minúsculas y NFC). Regla en `validate.ts` (`HANDLE_RE`) y en la base (`profiles_handle_check`, migración `20261211000000_handle_chars.sql`): las dos tienen que coincidir. `checkHandle` dice qué carácter sobra.
- **Fotos**: GIF se sube tal cual (animado, máx. 5 MB, `.gif`); JPG/PNG/WebP/AVIF se reducen a JPEG con fondo oscuro; HEIC muestra cómo resolverlo. Bucket con `image/jpeg` e `image/gif` (migración `20261209010000_storage_formats.sql`).
- Hecho en lo visual: menú "···" en posts, filtros, campana, `/p/[id]`, `/u/[handle]`, skeleton de carga, accesibilidad y textos en español.

## Hacia dónde vamos

1. **Correo propio (SMTP, p. ej. Resend)** antes de tener usuarios reales: el correo gratis de Supabase manda muy pocos por hora y no deja editar plantillas. Con SMTP se pueden usar plantillas en español con `token_hash` (ya soportado en `/auth/confirm`).
2. **Métricas**: falta "top coleccionistas" en `admin_metrics`.
3. **Tests e2e** (Playwright) cuando haya una base de pruebas separada.

La `service_role` key nunca va al cliente ni al repositorio. Mantén la forma de `PostRec` y `UserRec`. Antes de dar algo por terminado, corre `npm run build`.

## Paletas, portada y móvil (dic 2026)
- `src/lib/theme.ts`: paletas EVA-00/01/02/08 y propia (`"#principal,#acento"`, el resto se calcula con contraste). Se guarda en `profiles.theme`; mi paleta pinta toda la app (`applyTheme` en AuthContext) y cada perfil se ve con la de su dueño. En CSS no usar colores fijos: usar las variables o `color-mix()`.
- `profiles.banner_url`: portada 3:1 (`cropImage` en `src/lib/image.ts`) en `{uid}/banner.jpg|gif`. Migración `20261212000000_banner_theme.sql`.
- Toda la tarjeta de un post abre `/p/[id]` (`useOpenPost` en Vault.tsx); los botones/enlaces internos no navegan.
- Campos con letra de 16px (evita el zoom de iOS). Textos largos usan `overflow-wrap` (no cortar con "…").
- Compartir enlaces con `shareLink` (`src/lib/share.ts`): menú nativo en el celular, copiar en la compu.
- Textos cortos: solo lo necesario, sin rótulos decorativos ("Unit 0x", eslóganes).

## Velocidad y SEO (dic 2026)
- Primera carga: 20 publicaciones (`listPosts(20)`) y el resto en segundo plano; `allPosts` en AuthContext dice si ya están todas. El Loader dura lo que tarda esa primera tanda (mínimo 0,4 s la primera vez en la pestaña).
- `/`, `/p/[id]` y `/u/[handle]` son públicas y llegan armadas del servidor (`src/lib/ssr.ts`, prop `initial`) con JSON-LD y canonical. `/` se regenera cada 60 s.
- `sitemap.ts` y `robots.ts` en `src/app`. URL del sitio: `src/lib/site.ts`.
- Fuentes con `next/font/google` (necesita internet al hacer build; Vercel lo tiene).

## Recortar fotos, editar, venta y ofertas (dic 2026)
- `Cropper.tsx`: encuadre propio (arrastrar, zoom con barra/rueda/pellizco). Avatar 1:1 (círculo), portada 3:1, publicaciones 4:3 / cuadrada / original. Sin GIF: todo pasa por el recortador y se guarda como JPEG (migración `20261212020000_no_gif.sql`).
- Editar publicación: `postOpen` puede ser `true` (nueva) o un `PostRec` (editar) → `PostModal`; guarda con `editPost`/`updatePost`.
- Venta: `posts.for_sale`, `price` (Bs) y `sold`. Etiqueta `SalePill`, filtro "En venta" en el Vault y pestaña en el perfil.
- Ofertas (`Offers.tsx`): el comprador oferta y guarda su WhatsApp en `contacts` (privado, solo el dueño lo lee). El vendedor acepta/rechaza y recibe el número con `offer_phone()` solo si aceptó; abre `wa.me`. Reglas en la migración `20261212010000_sale_offers.sql` (probadas con Postgres local).
- Números: `normPhone` en validate.ts (sin código de país asume +591).
- Soporte: `SUPPORT_EMAIL` en `src/lib/site.ts`. Se muestra si se acaban los correos (errMsg) y en el pie de página (`Footer.tsx`, solo escritorio).

## Categorías y dashboard (dic 2026)
- `src/lib/categories.ts`: categorías (autos, lego, figuras, gunpla, cartas, otros) con subcategorías y marcas. En la base: `posts.channel` = categoría, `posts.scale` = subcategoría, `posts.brand` = marca (solo autos). Etiquetas opcionales, máx. 3.
- Vender: el trigger `posts_on_sold` guarda `sold_at` y `sold_price` (oferta aceptada o precio pedido) y rechaza ofertas pendientes.
- Dashboard en pestañas: Resumen (KPIs, uso del plan, actividad) · Ventas · Comunidad · Gestión (tablas para borrar). Datos: `admin_metrics`, `admin_usage`, `admin_stats` (solo admin).
- Supabase actual: proyecto `gkfauzvaczswxpsjmofo` en São Paulo (sa-east-1); Vercel en gru1.
- Papelera (30 días): borrar manda a la papelera (`trash_my_post` para el dueño, `admin_trash_post` para el admin); el admin suspende usuarios con `admin_suspend_user` (políticas restrictivas "activo:" bloquean todo a una cuenta suspendida). `admin_purge` borra lo vencido y las fotos huérfanas (lo llama la pestaña Papelera del dashboard). Nunca cambiar `deleted_at` a mano: un trigger lo impide.
