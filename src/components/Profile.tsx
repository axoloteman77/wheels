"use client";
import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { followCounts, listItemsOf, type ItemRec } from "@/lib/store";
import { Avatar, Icon, Photo } from "./ui";
import { Odometer } from "./Odometer";
import { SplitText } from "./SplitText";
import { ProfileEdit } from "./ProfileEdit";
import { useApp } from "@/context/AppContext";
import { themeVars } from "@/lib/theme";
import { shareLink } from "@/lib/share";

export default function Profile({ handle }: { handle: string }) {
  const { user, users, posts, following, toggleFollow } = useAuth();
  const { say } = useApp();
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

  // Colección pública del perfil (si es privada, la RLS devuelve vacío)
  const [tab, setTab] = useState<"posts" | "own" | "wish">("posts");
  const [editOpen, setEditOpen] = useState(false);
  const [col, setCol] = useState<{ id: string; items: ItemRec[] } | null>(null);
  const showCol = !!rec && (rec.pub || rec.id === viewer);
  useEffect(() => {
    if (!rid || !showCol) return;
    let live = true;
    listItemsOf(rid).then(items => { if (live) setCol({ id: rid, items }); }, () => { if (live) setCol({ id: rid, items: [] }); });
    return () => { live = false; };
  }, [rid, showCol]);

  if (!name) return (
    <section className="detail">
      <div className="empty">
        <p>No encontramos a @{handle}.</p>
        <Link className="link" href="/">Volver al inicio<Icon n="right" /></Link>
      </div>
    </section>
  );

  const respect = list.reduce((s, p) => s + p.r, 0);
  const channels = [...new Set(list.map(p => p.c))];
  const isF = !!rec && following.has(rec.id);
  const c = rec && counts?.id === rec.id ? counts : null;
  const followers = c ? c.followers + (isF ? 1 : 0) : null;
  const follows = me ? following.size : c?.following ?? null;
  const share = () => shareLink(`${location.origin}/u/${handle}`, `${name} en CollectorHub`, say);

  // El perfil se ve con la paleta de su dueño (también para las visitas)
  return (
    <section className="profile" style={(rec?.theme && !me ? themeVars(rec.theme) : undefined) as CSSProperties | undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className="pcover" aria-hidden="true">{rec?.banner && <img src={rec.banner} alt="" onError={e => { e.currentTarget.style.display = "none"; }} />}</div>
      <div className="phead">
        <Avatar name={name} c="xl" src={rec?.avatar} />
        <div className="pid">
          <SplitText as="h1" text={name} />
          <p className="mu">@{handle}{channels.length ? ` · ${channels.join(" · ")}` : ""}</p>
          {followers !== null && follows !== null && (
            <p className="mu"><b>{followers}</b> seguidor{followers === 1 ? "" : "es"} · <b>{follows}</b> siguiendo</p>
          )}
        </div>
        {me && (
          <div className="pacts">
            <button className="btn ghost" onClick={() => setEditOpen(true)}><Icon n="user" />Editar perfil</button>
            <button className="btn primary" onClick={share}><Icon n="share" />Compartir perfil</button>
          </div>
        )}
        {me && editOpen && <ProfileEdit open={editOpen} onClose={() => setEditOpen(false)} />}
        {!me && rec && (
          <div className="pacts">
            {user
              ? <button className={`btn ${isF ? "ghost" : "primary"}`} aria-pressed={isF} onClick={() => toggleFollow(rec.id)}>
                  <Icon n={isF ? "check" : "plus"} />{isF ? "Siguiendo" : "Seguir"}
                </button>
              : <Link className="btn primary" href={`/login?next=${encodeURIComponent(`/u/${handle}`)}`}><Icon n="plus" />Seguir</Link>}
            <button className="btn ghost" aria-label="Compartir perfil" onClick={share}><Icon n="share" /></button>
          </div>
        )}
      </div>

      <dl className="stats three pstats">
        <div><dd><Odometer value={list.length} /></dd><dt>Publicaciones</dt></div>
        <div><dd className="grn"><Odometer value={respect} /></dd><dt>Respect</dt></div>
        <div><dd><Odometer value={list.reduce((s, p) => s + p.m, 0)} /></dd><dt>Comentarios</dt></div>
      </dl>

      {showCol && (
        <div className="gtabs" role="tablist">
          {([["posts", "Publicaciones"], ["own", "Colección"], ["wish", "Busco"]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : undefined} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
      )}
      {!showCol && rec && <p className="mu ptab-note">Colección privada.</p>}

      {tab !== "posts" && showCol ? (
        <div className="ggrid">
          {!col || col.id !== rid ? <p className="mu" style={{ gridColumn: "1/-1" }}>Cargando…</p>
            : (() => {
              const its = col.items.filter(i => i.kind === (tab === "own" ? "owned" : "wishlist"));
              return its.length ? its.map(i => {
                const body = <>
                  <Photo name={i.name} h={i.h} src={i.img || posts.find(p => p.id === i.postId)?.photo} />
                  <div><strong>{i.name}</strong><span className="mu">{i.meta}</span></div>
                  {i.state && <footer><span className="tag">{i.state}</span></footer>}
                </>;
                return i.postId
                  ? <Link key={i.id} href={`/p/${i.postId}`} className="card piece">{body}</Link>
                  : <article key={i.id} className="card piece">{body}</article>;
              }) : <p className="empty" style={{ gridColumn: "1/-1" }}>{tab === "own" ? "Sin piezas todavía." : "No busca ninguna pieza."}</p>;
            })()}
        </div>
      ) : (
      <div className="ggrid">
        {list.length ? list.map(p => (
          <Link key={p.id} href={`/p/${p.id}`} className="card piece">
            <Photo name={p.img} h={p.h} src={p.photo} />
            <div><strong>{p.ti}</strong><span className="mu">{p.c} · {p.r} Respect</span></div>
            <footer><span className="tag">{p.sc}</span></footer>
          </Link>
        )) : <p className="empty" style={{ gridColumn: "1/-1" }}>Sin publicaciones todavía.</p>}
      </div>
      )}
    </section>
  );
}
