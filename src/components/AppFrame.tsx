"use client";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Header, BottomNav } from "./Header";
import { Skeleton } from "./Shell";

/* Protege las rutas según la sesión:
   sin sesión -> /login · admin -> /dashboard · usuario normal -> / (y no puede entrar a /dashboard) */
export function AppFrame({ children }: { children: ReactNode }) {
  const { ready, user, loadErr, reload } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const onLogin = path === "/login";
  const admin = user?.role === "admin";

  const redirect = (): string | null => {
    if (!ready) return null;
    if (!user) return onLogin ? null : "/login";
    if (onLogin) return admin ? "/dashboard" : "/";
    if (path.startsWith("/dashboard") && !admin) return "/";
    return null;
  };
  const to = redirect();

  useEffect(() => { if (to) router.replace(to); }, [to, router]);

  if (!ready || to) return to === "/login" || onLogin ? null : <Skeleton />;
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
      {!onLogin && <BottomNav />}
    </>
  );
}
