/* Validaciones puras (sin React ni Supabase): las usan los formularios y se prueban con Vitest.
   Devuelven null si todo está bien o el mensaje de error para mostrar. */

export const HANDLE_RE = /^[a-z0-9._]{3,20}$/;
export const normHandle = (h: string) => h.trim().toLowerCase();

export function checkName(name: string): string | null {
  const n = name.trim();
  if (n.length < 2) return "Escribe tu nombre (mínimo 2 letras).";
  if (n.length > 60) return "El nombre puede tener hasta 60 caracteres.";
  return null;
}

export function checkHandle(handle: string): string | null {
  return HANDLE_RE.test(normHandle(handle)) ? null : "El usuario debe tener de 3 a 20 caracteres: letras, números, punto o guion bajo.";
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
