"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, Icon, Wheel } from "./ui";
import { useApp } from "@/context/AppContext";

export function Header() {
  const p = usePathname();
  return (
    <header className="top">
      <Link className="brand" href="/"><span className="brick" aria-hidden="true"><i /><i /></span>CollectorHub</Link>
      <nav className="mainnav" aria-label="Principal">
        <Link href="/" className={p === "/" ? "act" : undefined}>Collector Vault</Link>
        <Link href="/garage" data-fly-target className={p === "/garage" ? "act" : undefined}>Mi Garage</Link>
      </nav>
      <div className="acct">
        <button className="icon-btn" aria-label="Notificaciones"><Icon n="bell" /></button>
        <Avatar name="Alex Ríos" />
      </div>
    </header>
  );
}

export function BottomNav() {
  const p = usePathname();
  const router = useRouter();
  const { say } = useApp();
  const search = () => {
    router.push("/");
    setTimeout(() => document.getElementById("q")?.focus(), 80);
  };
  return (
    <nav className="bnav" aria-label="Navegación móvil">
      <Link href="/" className={p === "/" ? "act" : undefined}><Icon n="home" />Inicio</Link>
      <button onClick={search}><Icon n="search" />Buscar</button>
      <button className="addblock" aria-label="Añadir pieza" onClick={() => say("Añadir pieza se activa cuando conectemos la base de datos.")}><Icon n="plus" /></button>
      <Link href="/garage" data-fly-target className={p === "/garage" ? "act" : undefined}><Wheel c="sm" />Garage</Link>
    </nav>
  );
}