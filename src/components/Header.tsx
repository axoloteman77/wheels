"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, Icon, Wheel } from "./ui";
import { useAuth } from "@/context/AuthContext";

export function Header() {
  const p = usePathname();
  const { user, logout } = useAuth();
  const admin = user?.role === "admin";
  return (
    <header className="top">
      <Link className="brand" href="/"><span className="brick" aria-hidden="true"><i /><i /></span>CollectorHub</Link>
      <nav className="mainnav" aria-label="Principal">
        <Link href="/" className={p === "/" ? "act" : undefined}>Collector Vault</Link>
        <Link href="/garage" data-fly-target className={p === "/garage" ? "act" : undefined}>Mi Garage</Link>
        {admin && <Link href="/dashboard" className={p === "/dashboard" ? "act" : undefined}>Dashboard</Link>}
      </nav>
      <div className="acct">
        <button className="icon-btn" aria-label="Notificaciones"><Icon n="bell" /></button>
        {user && <><Avatar name={user.name} /><span className="uname">{user.name}</span></>}
        <button className="btn ghost sm" onClick={logout}>Salir</button>
      </div>
    </header>
  );
}

export function BottomNav() {
  const p = usePathname();
  const router = useRouter();
  const { user, setPostOpen } = useAuth();
  const admin = user?.role === "admin";
  const search = () => {
    router.push("/");
    setTimeout(() => document.getElementById("q")?.focus(), 80);
  };
  return (
    <nav className={`bnav${admin ? " five" : ""}`} aria-label="Navegación móvil">
      <Link href="/" className={p === "/" ? "act" : undefined}><Icon n="home" />Inicio</Link>
      <button onClick={search}><Icon n="search" />Buscar</button>
      <button className="addblock" aria-label="Publicar hallazgo" onClick={() => setPostOpen(true)}><Icon n="plus" /></button>
      <Link href="/garage" data-fly-target className={p === "/garage" ? "act" : undefined}><Wheel c="sm" />Garage</Link>
      {admin && <Link href="/dashboard" className={p === "/dashboard" ? "act" : undefined}><Icon n="filter" />Panel</Link>}
    </nav>
  );
}
