-- @usuario: ahora también admite ñ y guion (-), además de a-z, 0-9, punto y guion bajo.
-- Debe coincidir con HANDLE_RE en src/lib/validate.ts.
-- normalize(..., NFC) asegura que la ñ se guarde como un solo carácter (no "n" + tilde combinada).

alter table public.profiles drop constraint if exists profiles_handle_check;
alter table public.profiles
  add constraint profiles_handle_check
  check (handle ~ '^[a-z0-9ñ._-]{3,20}$' and handle = normalize(handle, NFC));
