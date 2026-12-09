/* Destino de los enlaces de los correos de Supabase Auth (flujo token_hash de @supabase/ssr).
   /auth/confirm?token_hash=...&type=signup|recovery|...&next=/ruta
   verifyOtp abre la sesión en cookies y redirige a `next`; si falla, a /login?error=... */
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/* Solo rutas internas: evita que el enlace redirija a otro sitio (open redirect) */
const safeNext = (v: string | null) => (v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/");

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const token_hash = q.get("token_hash");
  const type = q.get("type") as EmailOtpType | null;
  const next = safeNext(q.get("next"));
  const fail = (msg: string) => NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(msg)}`, req.url));

  if (!token_hash || !type || !TYPES.includes(type)) return fail("El enlace no es válido.");

  const sb = await supabaseServer();
  const { error } = await sb.auth.verifyOtp({ type, token_hash });
  if (error) {
    return fail(/expired|invalid/i.test(error.message)
      ? "El enlace expiró o ya se usó. Pide uno nuevo."
      : "No pudimos verificar el enlace. Prueba otra vez.");
  }
  return NextResponse.redirect(new URL(next, req.url));
}
