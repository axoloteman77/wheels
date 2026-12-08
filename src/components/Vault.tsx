"use client";
import { useRef, useState } from "react";
import { CHANNELS, CHIPS, FINDS, PEOPLE } from "@/data/data";
import { Avatar, Icon, Photo, Wheel, spin } from "./ui";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { ago, type PostRec } from "@/lib/store";
import { Odometer } from "./Odometer";
import { Magnetic } from "./Magnetic";
import { SplitText } from "./SplitText";
import { flyToGarage } from "@/lib/flyTo";

const flat = (s: string) => s.toLowerCase().replace(/\s+/g, "");
const pad = (n: number) => String(n).padStart(2, "0");

function Find({ f }: { f: (typeof FINDS)[number] }) {
  const [on, setOn] = useState(false);
  return (
    <article className="find">
      <Photo name={f.n} h={f.h}><span className="tagpill">Fresh find</span></Photo>
      <footer>
        <div><strong>{f.n}</strong><span className="mu">{f.s}</span></div>
        <button className={`icon-btn${on ? " grnw" : ""}`} aria-pressed={on} aria-label={`Dar Respect a ${f.n}`}
          onClick={e => { setOn(!on); spin(e.currentTarget.querySelector(".wheel")); }}><Wheel c="sm" /></button>
      </footer>
    </article>
  );
}

function Person({ n, s }: { n: string; s: string }) {
  const [on, setOn] = useState(false);
  return (
    <li>
      <Avatar name={n} />
      <div><strong>{n}</strong><span className="mu">{s}</span></div>
      <button className={`sq${on ? " on" : ""}`} aria-pressed={on} aria-label={`Seguir a ${n}`} data-tip={on ? "Siguiendo" : "Seguir"} onClick={() => setOn(!on)}>
        <Icon n={on ? "check" : "plus"} />
      </button>
    </li>
  );
}

function Post({ p }: { p: PostRec }) {
  const { bump, say } = useApp();
  const { user, deletePost } = useAuth();
  const [sure, setSure] = useState(false);  const [r, setR] = useState(false), [open, setOpen] = useState(false);
  const [own, setOwn] = useState(false), [wl, setWl] = useState(false);
  return (
    <article className="card post">
      <header>
        <Avatar name={p.a} />
        <div><strong>{p.a} <span className="mu">{p.u}</span></strong><span className="mu">{p.c} · {ago(p.created)}</span></div>
        <button className="icon-btn" aria-label="Más opciones"><Icon n="filter" /></button>
      </header>
      <Photo name={p.img} h={p.h} src={p.photo}><span className="tagpill">{p.sc}</span><span className="count">01 / 03</span></Photo>
      <div className="ptags">
        {p.tags.map((g, i) => <span key={g} className={`tag${i === 0 && /Custom|MOC/.test(g) ? " org" : ""}`}>{i ? "#" : ""}{g}</span>)}
      </div>
      <h3>{p.ti}</h3>
      <button className="more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Ver menos" : "Ver más detalles"}</button>
      {open && <p className="desc">{p.d}</p>}
      <div className="acts-row">
        <button className={`respect${r ? " on" : ""}`} aria-pressed={r} onClick={e => { setR(!r); spin(e.currentTarget.querySelector(".wheel")); }}>
          <Wheel c="sm" /><span><b className="cnt"><Odometer value={p.r + (r ? 1 : 0)} /></b><small>Respect</small></span>
        </button>
        <button className="msg" aria-label="Comentarios"><Icon n="msg" />{p.m}</button>
        <button className={`sq${own ? " on" : ""}`} aria-pressed={own} aria-label="Marcar como tengo" data-tip="¿Lo tienes?" onClick={e => { const on = !own; setOwn(on); if (on) flyToGarage(e.currentTarget, () => bump("owned", 1)); else bump("owned", -1); }}><Icon n="check" /></button>
        <button className={`sq wl${wl ? " on" : ""}`} aria-pressed={wl} aria-label="Guardar en wishlist" data-tip="¿Lo buscas?" onClick={() => { setWl(!wl); bump("wish", wl ? -1 : 1); }}><Icon n="bookmark" /></button>
      </div>
    </article>
  );
}

export default function Vault() {
  const { owned, wish, say } = useApp();
  const { user, posts, setPostOpen } = useAuth();
  const [now] = useState(() => Date.now());
  const [tab, setTab] = useState<"all" | "follow" | "new">("all");
  const [q, setQ] = useState("");
  const [pg, setPg] = useState(1);
  const hunt = useRef<HTMLDivElement>(null);

  const t = flat(q);
  // "Para ti": por Respect, pero lo publicado en la última hora sube al principio
  const score = (p: PostRec) => p.r + (now - p.created < 3600000 ? 1000 : 0);
  const list = posts
    .filter(p => (tab !== "follow" || p.f) && (!t || flat([p.a, p.ti, p.c, p.sc, ...p.tags].join(" ")).includes(t)))
    .sort(tab === "new" ? (a, b) => b.created - a.created : (a, b) => score(b) - score(a));

  const pick = (v: string) => setQ(q.toLowerCase() === v.toLowerCase() ? "" : v);
  const step = () => ((hunt.current?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) + 16;

  return (
    <section className="view vault on">
      <aside className="side">
        <div className="card">
          <p className="mono">Pilot 001</p>
          <div className="who">
            <Avatar name={user?.name ?? "Coleccionista"} c="lg" />
            <div><strong>{user?.name}</strong><span className="mu">@{user?.handle}</span></div>
          </div>
          <dl className="stats"><div><dd><Odometer value={owned} /></dd><dt>Owned</dt></div><div><dd><Odometer value={wish} /></dd><dt>Wishlist</dt></div></dl>
        </div>
        <div className="card">
          <p className="mono">Community channels</p>
          <ul className="channels">
            {CHANNELS.map(([c, n]) => <li key={c}><button onClick={() => pick(c.slice(2))}>{c}<span>{n}</span></button></li>)}
          </ul>
        </div>
        <p className="mono foot">Built to collect. Not to scroll.<br />CollectorHub / EVA-01 / © 2026</p>
      </aside>

      <div className="deck">
        <div className="intro">
          <div>
            <p className="eyebrow"><i className="dot" />The collector network / Unit 01</p>
            <SplitText as="h1" text="Tu obsesión. Tu lugar." />
            <p className="mu">Hallazgos reales. Colecciones únicas. Una comunidad que entiende.</p>
          </div>
          <Magnetic><button className="btn primary" onClick={() => setPostOpen(true)}><Icon n="plus" />Compartir hallazgo</button></Magnetic>
        </div>

        <div className="searchwrap">
          <label className="search">
            <Icon n="search" />
            <input id="q" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Busca un modelo, una serie o tu próxima obsesión…" autoComplete="off" />
            <button className="icon-btn" type="button" aria-label="Filtros"><Icon n="filter" /></button>
          </label>
          <div className="chips">
            {CHIPS.map(c => <button key={c} className={`chip${q.toLowerCase() === c.toLowerCase() ? " on" : ""}`} onClick={() => pick(c)}>#{c}</button>)}
          </div>
        </div>

        <section className="hunt-wrap" aria-labelledby="h-hunt">
          <div className="rail">
            <h2 id="h-hunt">Caza del Día</h2>
            <div className="ctl">
              <span className="mono">{pad(pg)} — {pad(FINDS.length)}</span>
              <button className="icon-btn" aria-label="Anterior" onClick={() => hunt.current?.scrollBy({ left: -step(), behavior: "smooth" })}><Icon n="left" /></button>
              <button className="icon-btn" aria-label="Siguiente" onClick={() => hunt.current?.scrollBy({ left: step(), behavior: "smooth" })}><Icon n="right" /></button>
            </div>
          </div>
          <div className="hunt" ref={hunt} onScroll={e => setPg(Math.round(e.currentTarget.scrollLeft / step()) + 1)}>
            {FINDS.map(f => <Find key={f.n} f={f} />)}
          </div>
        </section>

        <div className="cols">
          <section aria-label="Feed">
            <div className="feedtabs" role="tablist">
              {([["all", "Para ti"], ["follow", "Siguiendo"], ["new", "Recientes"]] as const).map(([k, l]) => (
                <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : undefined} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>
            {list.length ? list.map(p => <Post key={p.id} p={p} />) : <p className="empty">No hay piezas para «{q}». Prueba con otro modelo o serie.</p>}
            <p className="mono end">Siempre hay una pieza más.</p>
          </section>

          <aside className="cab">
            <section className="card chal">
              <p className="mono">El reto de la semana</p>
              <Photo name="Datsun Bluebird 510" h={350} />
              <span className="tag org">Challenge / 4 días</span>
              <h3>Pequeño formato.<br />Gran historia.</h3>
              <p className="mu">Muéstranos la pieza que empezó tu colección. No importa el valor, importa la historia.</p>
              <p className="part"><Wheel c="sm" />128 coleccionistas dentro</p>
              <button className="btn ghost" onClick={() => say("Te sumaste al reto. Sube tu pieza cuando quieras.")}>Súmame al reto<Icon n="right" /></button>
            </section>
            <section className="card">
              <h3>Gente de tu escala</h3>
              <ul className="sugg">{PEOPLE.map(([n, s]) => <Person key={n} n={n} s={s} />)}</ul>
            </section>
            <section className="card guide">
              <h3>Del blíster a la vitrina.</h3>
              <p className="mu">Guías de conservación, fotografía y ese primer wheel swap.</p>
              <a className="link" href="#">Abrir bitácora<Icon n="right" /></a>
            </section>
          </aside>
        </div>
      </div>
    </section>
  );
}
