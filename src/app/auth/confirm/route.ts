/* Destino de los enlaces de los correos de Supabase Auth. Acepta los dos formatos:
   - Plantillas por defecto (sin SMTP propio): /auth/confirm?next=/ruta&code=...  → flujo PKCE, exchangeCodeForSession.
     El código solo sirve en el mismo navegador donde se pidió (ahí está la cookie del code_verifier).
   - Plantillas propias (con SMTP): /auth/confirm?token_hash=...&type=signup|recovery|...&next=/ruta → verifyOtp.
   Abre la sesión en cookies y redirige a `next`; si falla, a /login?error=... */
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

import { safeNext } from "@/lib/validate";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const token_hash = q.get("token_hash");
  const type = q.get("type") as EmailOtpType | null;
  const next = safeNext(q.get("next")) ?? "/";
  const fail = (msg: string) => NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(msg)}`, req.url));

  // Supabase devuelve el error en la URL cuando el enlace ya no sirve (vencido o usado)
  if (q.get("error_description") || q.get("error")) return fail("El enlace expiró o ya se usó. Pide uno nuevo.");

  const sb = await supabaseServer();

  const code = q.get("code");
  if (code) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (error) {
      return fail(/code verifier|verifier|both auth code/i.test(error.message)
        ? "Abre el enlace en el mismo navegador donde lo pediste, o pide uno nuevo."
        : "El enlace expiró o ya se usó. Pide uno nuevo.");
    }
    return NextResponse.redirect(new URL(next, req.url));
  }

  if (!token_hash || !type || !TYPES.includes(type)) return fail("El enlace no es válido.");

  const { error } = await sb.auth.verifyOtp({ type, token_hash });
  if (error) {
    return fail(/expired|invalid/i.test(error.message)
      ? "El enlace expiró o ya se usó. Pide uno nuevo."
      : "No pudimos verificar el enlace. Prueba otra vez.");
  }
  return NextResponse.redirect(new URL(next, req.url));
}
