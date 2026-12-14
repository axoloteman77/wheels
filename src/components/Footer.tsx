"use client";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { SUPPORT_EMAIL } from "@/lib/site";
import { Logo } from "./ui";
import { RateLink } from "./Rate";

/* Pie de página (solo en escritorio: en el celular está la barra de abajo) */
export function Footer() {
  const { user } = useAuth();
  return (
    <footer className="sitefoot">
      <div className="fcol about">
        <Logo />
        <p className="mu">La red de coleccionistas de Hot Wheels, die-cast y LEGO. Comparte tus hallazgos, arma tu colección y encuentra las piezas que buscas.</p>
      </div>
      <nav className="fcol" aria-label="Pie de página">
        <p className="mono">Explora</p>
        <Link href="/">Inicio</Link>
        {user ? <Link href={`/u/${user.handle}`}>Mi perfil</Link> : <Link href="/login">Únete gratis</Link>}
        <RateLink />
      </nav>
      <div className="fcol">
        <p className="mono">Contacto</p>
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
      </div>
      <p className="mono fbase">© {new Date().getFullYear()} CollectorHub</p>
    </footer>
  );
}
