"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, Icon, Wheel } from "./ui";
import { useAuth } from "@/context/AuthContext";
import { useState } from "react";
import { ago, loadSeen, saveSeen } from "@/lib/store";
import { usePopover } from "./Menu";

/* Notificaciones: publicaciones nuevas de otras personas. Con Supabase serán Respect, comentarios y seguidores. */
function Bell() {
  const { user, posts } = useAuth();
  const { open, setOpen, ref } = usePopover();
  // El header solo se monta con la sesión ya leída, así que se puede leer al iniciar
  const [seen, setSeen] = useState(() => (user ? loadSeen(user.id) : 0));
  if (!user) return null;
  const items = posts.filter(p => p.uid !== user.id).sort((a, b) => b.created - a.created).slice(0, 6);
  const unread = items.filter(p => p.created > seen).length;
  const toggle = () => {
    if (!open) { const t = Date.now(); saveSeen(user.id, t); setTimeout(() => setSeen(t), 1500); }
    setOpen(!open);
  };
  return (
    <div className="pop" ref={ref}>
      <button className={`icon-btn${open ? " on" : ""}`} aria-label={`Notificaciones${unread ? `, ${unread} nuevas` : ""}`} aria-expanded={open} onClick={toggle}>
        <Icon n="bell" />{unread > 0 && <b className="badge">{unread}</b>}
      </button>
      {open && (
        <div className="popbox notif right">
          <p className="mono">Notificaciones</p>
          {items.length ? (
            <ul>
              {items.map(p => (
                <li key={p.id} className={p.created > seen ? "new" : undefined}>
                  <Link href={`/p/${p.id}`} onClick={() => setOpen(false)}>
                    <Avatar name={p.a} />
                    <p><b>{p.a}</b> compartió <b>{p.ti}</b> en {p.c}<small className="mono">{ago(p.created)}</small></p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="mu nempty">Todo tranquilo por aquí. Cuando alguien comparta un hallazgo lo verás aquí.</p>}
        </div>
      )}
    </div>
  );
}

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
        <Bell />
        {user && <Link className="me" href={`/u/${user.handle}`}><Avatar name={user.name} /><span className="uname">{user.name}</span></Link>}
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
