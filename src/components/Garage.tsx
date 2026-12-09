"use client";
import { useState } from "react";
import Link from "next/link";
import { Avatar, Icon, Photo } from "./ui";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { Odometer } from "./Odometer";
import { Magnetic } from "./Magnetic";
import { SplitText } from "./SplitText";

export default function Garage() {
  const { setShareOpen } = useApp();
  const { user, posts, setPostOpen, items, owned, wish, setPublic } = useAuth();
  const [tab, setTab] = useState<"own" | "wish" | "posts">("own");
  const mine = posts.filter(p => p.uid === user?.id).sort((a, b) => b.created - a.created);
  const respect = mine.reduce((s, p) => s + p.r, 0);
  const list = tab === "posts" ? [] : items.filter(i => i.kind === (tab === "own" ? "owned" : "wishlist"));
  // Las fotos en base64 no se copian a la pieza: se leen del post si todavía existe
  const photo = (i: (typeof items)[number]) => i.img || posts.find(p => p.id === i.postId)?.photo;

  return (
    <section className="view garage on">
      <div className="gwrap">
        <div className="gtitle">
          <div>
            <p className="eyebrow">Archivo / Mi Garage</p>
            <SplitText as="h1" text="Mi Garage" />
            <p className="mu">Tu colección, ordenada pieza por pieza.</p>
          </div>
          <Magnetic><button className="btn primary" onClick={() => setShareOpen(true)}><Icon n="share" />Compartir mi colección</button></Magnetic>
        </div>

        <div className="card plate">
          <div className="who">
            <Avatar name={user?.name ?? "Coleccionista"} c="xl" src={user?.avatar} />
            <div><strong className="big">{user?.name}</strong><span className="mu">@{user?.handle}</span></div>
          </div>
          <dl className="stats three">
            <div><dd><Odometer value={owned} /></dd><dt>Tengo</dt></div>
            <div><dd><Odometer value={wish} /></dd><dt>Busco</dt></div>
            <div><dd className="grn"><Odometer value={respect} /></dd><dt>Respect</dt></div>
          </dl>
        </div>

        <div className="card privacy">
          <p>{user?.pub ? "Tu colección es pública" : "Tu colección es privada"}
            <small>{user?.pub ? "Cualquiera puede verla en tu perfil." : "Solo tú ves lo que tienes y lo que buscas."}</small></p>
          <button className="btn ghost sm" aria-pressed={!user?.pub} onClick={() => setPublic(!user?.pub)}>
            <Icon n={user?.pub ? "user" : "users"} />{user?.pub ? "Hacer privada" : "Hacer pública"}
          </button>
        </div>

        <div className="gtabs" role="tablist">
          {([["own", "Colección"], ["wish", "Busco"], ["posts", "Publicaciones"]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : undefined} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>

        <div className="ggrid">
          {tab === "posts" ? (mine.length ? mine.map(p => (
            <Link key={p.id} href={`/p/${p.id}`} className="card piece">
              <Photo name={p.img} h={p.h} src={p.photo} />
              <div><strong>{p.ti}</strong><span className="mu">{p.c} · {p.r} Respect</span></div>
              <footer><span className="tag">{p.sc}</span></footer>
            </Link>
          )) : (
            <div className="empty" style={{ gridColumn: "1/-1" }}>
              <p>Todavía no compartiste ningún hallazgo.</p>
              <button className="btn primary" onClick={() => setPostOpen(true)}><Icon n="plus" />Compartir el primero</button>
            </div>
          )) : list.length ? list.map(i => {
            const body = <>
              <Photo name={i.name} h={i.h} src={photo(i)} />
              <div><strong>{i.name}</strong><span className="mu">{i.meta}</span></div>
              {i.state && <footer><span className={`tag${/Custom|MOC/.test(i.state) ? " org" : ""}`}>{i.state}</span></footer>}
            </>;
            return i.postId
              ? <Link key={i.id} href={`/p/${i.postId}`} className="card piece">{body}</Link>
              : <article key={i.id} className="card piece">{body}</article>;
          }) : (
            <p className="empty" style={{ gridColumn: "1/-1" }}>
              {tab === "own" ? "Todavía no marcaste ninguna pieza. Toca «¿Lo tienes?» en un post del Vault." : "Todavía no buscas ninguna pieza. Toca «¿Lo buscas?» en un post del Vault."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
