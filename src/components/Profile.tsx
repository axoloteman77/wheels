"use client";
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { daysLeft, followCounts, listItemsOf, listMyTrash, restorePost, type ItemRec, type PostRec, type UserRec } from "@/lib/store";
import { Avatar, Icon, Photo } from "./ui";
import { Odometer } from "./Odometer";
import { SplitText } from "./SplitText";
import { ProfileEdit } from "./ProfileEdit";
import { useApp } from "@/context/AppContext";
import { themeVars } from "@/lib/theme";
import { shareLink } from "@/lib/share";
import { SalePill } from "./Vault";
import { ReportDialog } from "./ReportDialog";
import { catShort } from "@/lib/categories";

const noop = () => () => {};

/* initial: perfil y publicaciones que manda el servidor (se ven al instante y los lee Google) */
export default function Profile({ handle, initial }: { handle: string; initial?: { user: UserRec; posts: PostRec[] } }) {
  const { user, users, posts, ready, allPosts, following, toggleFollow, items: myItems, setPublic, reload } = useAuth();
  const { say, setShareOpen } = useApp();
  const mineLive = posts.filter(p => p.u.replace(/^@/, "").toLowerCase() === handle);
  const list = (ready && (allPosts || !initial) ? mineLive : initial?.posts ?? mineLive).slice().sort((a, b) => b.created - a.created);
  const rec = users.find(u => u.handle === handle) ?? (!ready ? initial?.user : undefined);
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
  // Si viene de /garage (#tengo) arranca en "Tengo"; en el servidor no hay hash
  const fromGarage = useSyncExternalStore(noop, () => location.hash === "#tengo", () => false);
  const [picked, setTab] = useState<"posts" | "sale" | "own" | "wish" | "trash" | null>(null);
  const tab = picked ?? (fromGarage ? "own" : "posts");
  const [editOpen, setEditOpen] = useState(false);
  const [report, setReport] = useState(false);
  // Mi papelera (lo que borré en los últimos 30 días)
  const [trash, setTrash] = useState<PostRec[]>([]);
  const [trashN, setTrashN] = useState(0);
  const uid = user?.id;
  useEffect(() => {
    if (!me || !uid) return;
    let live = true;
    listMyTrash(uid).then(t => { if (live) setTrash(t); });
    return () => { live = false; };
  }, [me, uid, trashN, posts.length]);
  const [col, setCol] = useState<{ id: string; items: ItemRec[] } | null>(null);
  const showCol = !!rec && (rec.pub || rec.id === viewer);
  useEffect(() => {
    if (!rid || !showCol || me) return; // la mía ya está en memoria (y se actualiza al instante)
    let live = true;
    listItemsOf(rid).then(items => { if (live) setCol({ id: rid, items }); }, () => { if (live) setCol({ id: rid, items: [] }); });
    return () => { live = false; };
  }, [rid, showCol, me]);

  if (!name && !ready) return <section className="profile"><div className="sk h220 w100p" aria-label="Cargando" /></section>;
  if (!name) return (
    <section className="detail">
      <div className="empty">
        <p>No encontramos a @{handle}.</p>
        <Link className="link" href="/">Volver al inicio<Icon n="right" /></Link>
      </div>
    </section>
  );

  const respect = list.reduce((s, p) => s + p.r, 0);
  const channels = [...new Set(list.map(p => catShort(p.c)))];
  const isF = !!rec && following.has(rec.id);
  const c = rec && counts?.id === rec.id ? counts : null;
  const followers = c ? c.followers + (isF ? 1 : 0) : null;
  const follows = me ? following.size : c?.following ?? null;
  const share = () => shareLink(`${location.origin}/u/${handle}`, `${name} en CollectorHub`, say);
  const colItems = me ? myItems : col && col.id === rid ? col.items : null;
  const selling = list.filter(p => p.sale);
  const nOwn = colItems?.filter(i => i.kind === "owned").length ?? 0;
  const nWish = colItems?.filter(i => i.kind === "wishlist").length ?? 0;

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
            <button className="btn primary" onClick={() => setShareOpen(true)}><Icon n="share" />Compartir</button>
          </div>
        )}
        {me && editOpen && <ProfileEdit open={editOpen} onClose={() => setEditOpen(false)} />}
        {report && rec && <ReportDialog target={{ userId: rec.id }} what={`a @${handle}`} onClose={() => setReport(false)} />}
        {!me && rec && (
          <div className="pacts">
            {user
              ? <button className={`btn ${isF ? "ghost" : "primary"}`} aria-pressed={isF} onClick={() => toggleFollow(rec.id)}>
                  <Icon n={isF ? "check" : "plus"} />{isF ? "Siguiendo" : "Seguir"}
                </button>
              : <Link className="btn primary" href={`/login?next=${encodeURIComponent(`/u/${handle}`)}`}><Icon n="plus" />Seguir</Link>}
            <button className="btn ghost" aria-label="Compartir perfil" onClick={share}><Icon n="share" /></button>
            {user && <button className="btn ghost" aria-label="Denunciar usuario" title="Denunciar" onClick={() => setReport(true)}><Icon n="flag" /></button>}
          </div>
        )}
      </div>

      <dl className="stats three pstats">
        <div><dd><Odometer value={list.length} /></dd><dt>Publicaciones</dt></div>
        <div><dd className="grn"><Odometer value={respect} /></dd><dt>Respect</dt></div>
        {showCol && <div><dd><Odometer value={nOwn} /></dd><dt>Tengo</dt></div>}
        {showCol && <div><dd><Odometer value={nWish} /></dd><dt>Busco</dt></div>}
      </dl>

      {me && user && (
        <div className="card privacy">
          <p>{user.pub ? "Colección pública" : "Colección privada"}<small>{user.pub ? "Todos ven lo que tienes y buscas." : "Solo tú la ves."}</small></p>
          <button className="btn ghost sm" aria-pressed={!user.pub} onClick={() => setPublic(!user.pub)}>
            <Icon n={user.pub ? "user" : "users"} />{user.pub ? "Hacer privada" : "Hacer pública"}
          </button>
        </div>
      )}

      {(showCol || selling.length > 0) && (
        <div className="gtabs" role="tablist">
          {([["posts", "Publicaciones"], ...(selling.length ? [["sale", "En venta"]] as const : []), ...(showCol ? [["own", "Tengo"], ["wish", "Busco"]] as const : []), ...(me && trash.length ? [["trash", "Papelera"]] as const : [])] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : undefined} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
      )}
      {!showCol && rec && <p className="mu ptab-note">Colección privada.</p>}

      {tab === "trash" && me ? (
        <div className="ggrid">
          {trash.length ? trash.map(p => (
            <article key={p.id} className="card piece trashed">
              <Photo name={p.img} h={p.h} src={p.photo} />
              <div><strong>{p.ti}</strong><span className="mu">Se borra en {daysLeft(p.deletedAt ?? Date.now())} días</span></div>
              <footer><button className="btn ghost sm" onClick={async () => {
                const e = await restorePost(p.id);
                if (e) { say(e); return; }
                say("Publicación restaurada."); setTrashN(n => n + 1); reload();
              }}><Icon n="left" />Restaurar</button></footer>
            </article>
          )) : <p className="empty" style={{ gridColumn: "1/-1" }}>La papelera está vacía.</p>}
        </div>
      ) : (tab === "own" || tab === "wish") && showCol ? (
        <div className="ggrid">
          {!colItems ? <p className="mu" style={{ gridColumn: "1/-1" }}>Cargando…</p>
            : (() => {
              const its = colItems.filter(i => i.kind === (tab === "own" ? "owned" : "wishlist"));
              return its.length ? its.map(i => {
                const body = <>
                  <Photo name={i.name} h={i.h} src={i.img || posts.find(p => p.id === i.postId)?.photo} />
                  <div><strong>{i.name}</strong><span className="mu">{i.meta}</span></div>
                  {i.state && <footer><span className={`tag${/Custom|MOC/.test(i.state) ? " org" : ""}`}>{i.state}</span></footer>}
                </>;
                return i.postId
                  ? <Link key={i.id} href={`/p/${i.postId}`} className="card piece">{body}</Link>
                  : <article key={i.id} className="card piece">{body}</article>;
              }) : <p className="empty" style={{ gridColumn: "1/-1" }}>
                {me ? <span className="inl">Toca <Icon n={tab === "own" ? "check" : "bookmark"} /> en una publicación para sumarla aquí.</span>
                  : tab === "own" ? "Sin piezas todavía." : "No busca ninguna pieza."}</p>;
            })()}
        </div>
      ) : (
      <div className="ggrid">
        {(tab === "sale" ? selling : list).length ? (tab === "sale" ? selling : list).map(p => (
          <Link key={p.id} href={`/p/${p.id}`} className="card piece">
            <Photo name={p.img} h={p.h} src={p.photo}><SalePill p={p} /></Photo>
            <div><strong>{p.ti}</strong><span className="mu">{catShort(p.c)} · {p.r} Respect</span></div>
            <footer><span className="tag">{p.sc}</span></footer>
          </Link>
        )) : <p className="empty" style={{ gridColumn: "1/-1" }}>Sin publicaciones todavía.</p>}
      </div>
      )}
    </section>
  );
}
