-- Portada del perfil y paleta de colores.
-- banner_url: foto de portada (en Storage, {uid}/banner.jpg|gif). Solo URLs https.
-- theme: "eva00" | "eva01" | "eva02" | "eva08" o paleta propia "#principal,#acento". null = EVA-01.
-- Se puede correr más de una vez.

alter table public.profiles
  add column if not exists banner_url text,
  add column if not exists theme text;

alter table public.profiles drop constraint if exists profiles_banner_url_check;
alter table public.profiles add constraint profiles_banner_url_check
  check (banner_url is null or banner_url like 'https://%');

alter table public.profiles drop constraint if exists profiles_theme_check;
alter table public.profiles add constraint profiles_theme_check
  check (theme is null or theme ~ '^(eva00|eva01|eva02|eva08|#[0-9a-f]{6},#[0-9a-f]{6})$');

-- El dueño puede editar estas columnas (sigue sin poder tocar role)
grant update (banner_url, theme) on public.profiles to authenticated;
