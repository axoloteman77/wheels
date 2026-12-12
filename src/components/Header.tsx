"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, Icon, Logo } from "./ui";
import { useAuth } from "@/context/AuthContext";
import { useCallback, useEffect, useState } from "react";
import { ago, listNotifications, loadSeen, saveSeen, type NotifRec } from "@/lib/store";
import { usePopover } from "./Menu";

/* Notificaciones reales: Respect y comentarios en mis posts, y nuevos seguidores.
   Se recargan al abrir la campana y cada 60 s mientras la pestaña está visible. */
function Bell() {
  const { user, users, posts } = useAuth();
  const { open, setOpen, ref } = usePopover();
  // El header solo se monta con la sesión ya leída, así que se puede leer al iniciar
  const [seen, setSeen] = useState(() => (user ? loadSeen(user.id) : 0));
  const [items, setItems] = useState<NotifRec[] | null>(null);
  const [failed, setFailed] = useState(false);
  const uid = user?.id;
  const mineKey = posts.filter(p => p.uid === uid).map(p => p.id).join(",");

  const load = useCallback(async () => {
    if (!uid) return;
    try { setItems(await listNotifications(uid, mineKey ? mineKey.split(",") : [])); setFailed(false); }
    catch { setFailed(true); }
  }, [uid, mineKey]);

  useEffect(() => {
    let live = true;
    const tick = () => { if (live && document.visibilityState === "visible") load(); };
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => { live = false; clearTimeout(first); clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [load]);

  if (!user) return null;
  const byId = (id: string) => users.find(u => u.id === id);
  const title = (id?: string) => posts.find(p => p.id === id)?.ti ?? "tu publicación";
  const unread = (items ?? []).filter(n => n.created > seen).length;
  const toggle = () => {
    if (!open) { load(); const now = Date.now(); saveSeen(user.id, now); setTimeout(() => setSeen(now), 1500); }
    setOpen(!open);
  };

  return (
    <div className="pop" ref={ref}>
      <button className={`icon-btn${open ? " on" : ""}`} aria-label={`Notificaciones${unread ? `, ${unread} nuevas` : ""}`} aria-expanded={open} onClick={toggle}>
        <Icon n="bell" />{unread > 0 && <b className="badge">{unread > 9 ? "9+" : unread}</b>}
      </button>
      {open && (
        <div className="popbox notif right">
          <p className="mono">Notificaciones</p>
          {failed && !items ? (
            <div className="nempty"><p className="mu">No se pudieron cargar.</p><button className="btn ghost sm" onClick={load}>Reintentar</button></div>
          ) : items === null ? (
            <div className="minis nempty" aria-label="Cargando notificaciones"><span className="sk h40 w100p" /><span className="sk h40 w60p" /></div>
          ) : items.length ? (
            <ul>
              {items.map(n => {
                const u = byId(n.who), name = u?.name ?? "Alguien";
                const href = n.kind === "follow" ? (u ? `/u/${u.handle}` : "/")
                  : `/p/${n.postId}${n.kind === "comment" ? "#comentarios" : n.kind.startsWith("offer") ? "#ofertas" : ""}`;
                return (
                  <li key={n.id} className={n.created > seen ? "new" : undefined}>
                    <Link href={href} onClick={() => setOpen(false)}>
                      <Avatar name={name} src={u?.avatar} />
                      <p>
                        <b>{name}</b>{" "}
                        {n.kind === "respect" ? <>le dio Respect a <b>«{title(n.postId)}»</b></>
                          : n.kind === "comment" ? <>comentó en <b>«{title(n.postId)}»</b>: {n.body && n.body.length > 60 ? `${n.body.slice(0, 59)}…` : n.body}</>
                          : n.kind === "offer" ? <>ofertó <b>{n.body}</b> por <b>«{title(n.postId)}»</b></>
                          : n.kind === "offer_ok" ? <>aceptó tu oferta por <b>«{title(n.postId)}»</b>. Te escribirá por WhatsApp</>
                          : n.kind === "offer_no" ? <>rechazó tu oferta por <b>«{title(n.postId)}»</b></>
                          : <>empezó a seguirte</>}
                        <small className="mono">{ago(n.created)}</small>
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mu nempty">Sin notificaciones.</p>}
        </div>
      )}
    </div>
  );
}

export function Header() {
  const p = usePathname();
  const { user, logout, ready } = useAuth();
  const admin = user?.role === "admin";
  // Sin sesión: logo y "Iniciar sesión" (mientras se lee la sesión, solo el logo para no parpadear)
  if (!user) return (
    <header className="top">
      <Link className="brand" href="/"><Logo /></Link>
      {ready && <div className="acct">
        <Link className="btn primary sm" href={`/login?next=${encodeURIComponent(p)}`}>Iniciar sesión</Link>
      </div>}
    </header>
  );
  return (
    <header className="top">
      <Link className="brand" href="/"><Logo /></Link>
      <nav className="mainnav" aria-label="Principal">
        <Link href="/" className={p === "/" ? "act" : undefined}>Inicio</Link>
        <Link href={`/u/${user.handle}`} data-fly-target className={p === `/u/${user.handle}` ? "act" : undefined}>Perfil</Link>
        {admin && <Link href="/dashboard" className={p === "/dashboard" ? "act" : undefined}>Dashboard</Link>}
      </nav>
      <div className="acct">
        <Bell />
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
  const mine = user ? `/u/${user.handle}` : "/";
  return (
    // Usuario: Inicio · + · Perfil (buscar está arriba en Inicio). Admin: suma Buscar y Panel, con el + al centro.
    <nav className={`bnav${admin ? " five" : " three"}`} aria-label="Navegación móvil">
      <Link href="/" className={p === "/" ? "act" : undefined}><Icon n="home" />Inicio</Link>
      {admin && <button onClick={search}><Icon n="search" />Buscar</button>}
      <button className="addblock" aria-label="Publicar hallazgo" onClick={() => setPostOpen(true)}><Icon n="plus" /></button>
      {admin && <Link href="/dashboard" className={p === "/dashboard" ? "act" : undefined}><Icon n="spark" />Panel</Link>}
      <Link href={mine} data-fly-target className={p === mine ? "act" : undefined}><Avatar name={user?.name ?? ""} src={user?.avatar} />Perfil</Link>
    </nav>
  );
}
