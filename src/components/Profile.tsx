"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { followCounts } from "@/lib/store";
import { Avatar, Icon, Photo } from "./ui";
import { Odometer } from "./Odometer";
import { SplitText } from "./SplitText";

export default function Profile({ handle }: { handle: string }) {
  const { user, users, posts, setPostOpen, following, toggleFollow } = useAuth();
  const list = posts.filter(p => p.u.replace(/^@/, "").toLowerCase() === handle).sort((a, b) => b.created - a.created);
  const rec = users.find(u => u.handle === handle);
  const name = rec?.name ?? list[0]?.a;
  const me = user?.handle === handle;
  const viewer = user?.id ?? null;
  // Seguidores sin contarme a mí (lo sumo desde el estado optimista) y seguidos; guardados con el id del perfil
  const [counts, setCounts] = useState<{ id: string; followers: number; following: number } | null>(null);
  const rid = rec?.id;
  useEffect(() => {
    if (!rid) return;
    let live = true;
    followCounts(rid, viewer).then(c => { if (live) setCounts({ id: rid, ...c }); }, () => { /* sin contadores */ });
    return () => { live = false; };
  }, [rid, viewer]);

  if (!name) return (
    <section className="detail">
      <div className="empty">
        <p>No encontramos a @{handle}.</p>
        <Link className="link" href="/">Volver al Vault<Icon n="right" /></Link>
      </div>
    </section>
  );

  const respect = list.reduce((s, p) => s + p.r, 0);
  const channels = [...new Set(list.map(p => p.c))];
  const isF = !!rec && following.has(rec.id);
  const c = rec && counts?.id === rec.id ? counts : null;
  const followers = c ? c.followers + (isF ? 1 : 0) : null;
  const follows = me ? following.size : c?.following ?? null;
  const since = rec?.created ? new Date(rec.created).toLocaleDateString("es", { month: "long", year: "numeric" }) : null;

  return (
    <section className="profile">
      <div className="pcover" aria-hidden="true" />
      <div className="phead">
        <Avatar name={name} c="xl" />
        <div className="pid">
          <p className="eyebrow">{rec?.role === "admin" ? "Admin" : "Coleccionista"}{since ? ` / desde ${since}` : ""}</p>
          <SplitText as="h1" text={name} />
          <p className="mu">@{handle}{channels.length ? ` · ${channels.join(" · ")}` : ""}</p>
          {followers !== null && follows !== null && (
            <p className="mu"><b>{followers}</b> seguidor{followers === 1 ? "" : "es"} · <b>{follows}</b> siguiendo</p>
          )}
        </div>
        {me && <button className="btn primary" onClick={() => setPostOpen(true)}><Icon n="plus" />Compartir hallazgo</button>}
        {!me && rec && user && (
          <button className={`btn ${isF ? "ghost" : "primary"}`} aria-pressed={isF} onClick={() => toggleFollow(rec.id)}>
            <Icon n={isF ? "check" : "plus"} />{isF ? "Siguiendo" : "Seguir"}
          </button>
        )}
      </div>

      <dl className="stats three pstats">
        <div><dd><Odometer value={list.length} /></dd><dt>Publicaciones</dt></div>
        <div><dd className="grn"><Odometer value={respect} /></dd><dt>Respect recibido</dt></div>
        <div><dd><Odometer value={list.reduce((s, p) => s + p.m, 0)} /></dd><dt>Comentarios</dt></div>
      </dl>

      <div className="ggrid">
        {list.length ? list.map(p => (
          <Link key={p.id} href={`/p/${p.id}`} className="card piece">
            <Photo name={p.img} h={p.h} src={p.photo} />
            <div><strong>{p.ti}</strong><span className="mu">{p.c} · {p.r} Respect</span></div>
            <footer><span className="tag">{p.sc}</span></footer>
          </Link>
        )) : <p className="empty" style={{ gridColumn: "1/-1" }}>{me ? "Todavía no compartiste ningún hallazgo." : "Todavía no hay publicaciones."}</p>}
      </div>
    </section>
  );
}
