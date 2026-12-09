/* Next 16: el antiguo middleware. Refresca la sesión de Supabase y protege rutas en el servidor:
   /garage pide sesión y /dashboard pide sesión de admin; /auth/* siempre pasa. */
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return res;

  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: list => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });

  // getUser() valida el token con Supabase (y lo renueva si hace falta). No poner código entre createServerClient y esto.
  const { data: { user } } = await sb.auth.getUser();
  const path = req.nextUrl.pathname;
  const go = (to: string) => {
    const r = NextResponse.redirect(new URL(to, req.url));
    res.cookies.getAll().forEach(c => r.cookies.set(c));
    return r;
  };

  // /auth/* (confirmar correo, restablecer contraseña) es público: solo se refresca la sesión.
  if (path.startsWith("/auth/")) return res;

  if (path.startsWith("/garage") || path.startsWith("/dashboard")) {
    if (!user) return go(`/login?next=${encodeURIComponent(path)}`);
    if (path.startsWith("/dashboard")) {
      const { data } = await sb.from("profiles").select("role").eq("id", user.id).single();
      if (data?.role !== "admin") return go("/");
    }
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|img/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
