"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Header, BottomNav } from "./Header";
import { Skeleton } from "./Shell";
import { Footer } from "./Footer";
import { safeNext } from "@/lib/validate";

/* Protege las rutas según la sesión:
   sin sesión -> /login · admin -> /dashboard · usuario normal -> / (y no puede entrar a /dashboard)
   /auth/* (enlaces de los correos) pasa siempre, sin redirecciones ni cabecera.
   /, /p/:id y /u/:handle se pueden VER sin sesión (enlaces compartidos y buscadores); las acciones piden iniciar sesión.
   Esas páginas llegan ya armadas desde el servidor, así que se muestran aunque la sesión todavía se esté leyendo.
   Tras el login se vuelve a ?next= (solo rutas internas). */

export function AppFrame({ children }: { children: ReactNode }) {
  const { ready, user, loadErr, reload } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const onLogin = path === "/login";
  const onAuthFlow = path.startsWith("/auth/");
  const isPublic = path === "/" || path.startsWith("/p/") || path.startsWith("/u/");
  const admin = user?.role === "admin";

  const redirect = (): string | null => {
    if (!ready || onAuthFlow) return null;
    if (!user) return onLogin || isPublic ? null : `/login?next=${encodeURIComponent(path)}`;
    if (onLogin) return safeNext(new URLSearchParams(window.location.search).get("next")) ?? (admin ? "/dashboard" : "/");
    if (path.startsWith("/dashboard") && !admin) return "/";
    return null;
  };
  const to = redirect();

  useEffect(() => { if (to) router.replace(to); }, [to, router]);
  // Marca que ya hubo navegación dentro de la app (lo usa "Volver" para regresar al mismo lugar)
  const first = useRef(path);
  useEffect(() => { sessionStorage.setItem("ch_nav", path !== first.current ? "1" : "0"); }, [path]);

  if (onAuthFlow) return <main>{children}</main>;
  if (!ready && isPublic) return <><Header /><main>{children}</main><Footer /></>;
  if (!ready || to) return to?.startsWith("/login") || onLogin ? null : <Skeleton />;
  return (
    <>
      {!onLogin && <Header />}
      <main>
        {loadErr && (
          <div className="empty loaderr" role="alert">
            <p>No pudimos conectar con el servidor. Revisa tu internet.</p>
            <button className="btn ghost" onClick={reload}>Reintentar</button>
          </div>
        )}
        {children}
      </main>
      {!onLogin && <Footer />}
      {!onLogin && user && <BottomNav />}
    </>
  );
}
