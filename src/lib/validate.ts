/* Validaciones puras (sin React ni Supabase): las usan los formularios y se prueban con Vitest.
   Devuelven null si todo está bien o el mensaje de error para mostrar. */

/* @usuario: va en la URL (/u/usuario), así que solo letras sin tilde, ñ, números, punto, guion y guion bajo.
   Debe coincidir con el check de profiles.handle en la base (migración 20261211000000_handle_chars.sql). */
export const HANDLE_RE = /^[a-z0-9ñ._-]{3,20}$/;
const HANDLE_CHAR = /[a-z0-9ñ._-]/;
// NFC: la "ñ" puede llegar como "n" + tilde combinada; así siempre es un solo carácter
export const normHandle = (h: string) => h.normalize("NFC").trim().toLowerCase();

export function checkName(name: string): string | null {
  const n = name.trim();
  if (n.length < 2) return "Escribe tu nombre (mínimo 2 letras).";
  if (n.length > 60) return "El nombre puede tener hasta 60 caracteres.";
  return null;
}

export function checkHandle(handle: string): string | null {
  const h = normHandle(handle);
  if (HANDLE_RE.test(h)) return null;
  const bad = [...h].find(c => !HANDLE_CHAR.test(c));
  if (bad) {
    const shown = bad === " " ? "el espacio" : /[áéíóúü]/.test(bad) ? `la «${bad}» (usa la letra sin tilde)` : `«${bad}»`;
    return `El usuario no puede llevar ${shown}. Usa letras, números, ñ, punto (.), guion (-) o guion bajo (_).`;
  }
  return [...h].length < 3 ? "El usuario debe tener al menos 3 caracteres." : "El usuario puede tener hasta 20 caracteres.";
}

export function checkEmail(email: string): string | null {
  return /^\S+@\S+\.\S+$/.test(email.trim()) ? null : "Escribe un correo válido.";
}

export function checkPassword(pass: string): string | null {
  return pass.length < 6 ? "La contraseña debe tener al menos 6 caracteres." : null;
}

export function checkSignup(name: string, handle: string, email: string, pass: string): string | null {
  return checkName(name) ?? checkHandle(handle) ?? checkEmail(email) ?? checkPassword(pass);
}

/* Solo rutas internas para redirigir después de un login o de un enlace de correo (evita "open redirect") */
export function safeNext(v: string | null | undefined): string | null {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : null;
}

/* Número de WhatsApp: se guarda como +código y dígitos. Sin código de país se asume Bolivia (+591). */
export function normPhone(v: string): string | null {
  let d = v.replace(/[\s().-]/g, "");
  if (/^00\d/.test(d)) d = "+" + d.slice(2);
  if (/^\d{8}$/.test(d)) d = "+591" + d;
  if (/^\d{9,15}$/.test(d)) d = "+" + d;
  return /^\+\d{8,15}$/.test(d) ? d : null;
}
