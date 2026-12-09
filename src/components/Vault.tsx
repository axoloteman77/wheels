"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { CHIPS } from "@/data/data";
import { Avatar, Icon, Photo, Wheel, spin } from "./ui";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { ago, type PostRec, type UserRec } from "@/lib/store";
import { Odometer } from "./Odometer";
import { Magnetic } from "./Magnetic";
import { SplitText } from "./SplitText";
import { flyToGarage } from "@/lib/flyTo";
import { Menu } from "./Menu";

const flat = (s: string) => s.toLowerCase().replace(/\s+/g, "");
const pad = (n: number) => String(n).padStart(2, "0");

function Find({ p }: { p: PostRec }) {
  const { respected, toggleRespect } = useAuth();
  const on = respected.has(p.id);
  return (
    <article className="find">
      <Photo name={p.img} h={p.h} src={p.photo}><span className="tagpill">{p.photo ? "Fresh find" : `${p.r} Respect`}</span></Photo>
      <footer>
        <div><strong><Link href={`/p/${p.id}`}>{p.ti}</Link></strong><span className="mu">{p.sc}</span></div>
        <button className={`icon-btn${on ? " grnw" : ""}`} aria-pressed={on} aria-label={`Dar Respect a ${p.ti}`}
          onClick={e => { spin(e.currentTarget.querySelector(".wheel")); toggleRespect(p.id); }}><Wheel c="sm" /></button>
      </footer>
    </article>
  );
}

function Person({ u, s, onFollow }: { u: UserRec; s: string; onFollow: () => void }) {
  const { following, toggleFollow } = useAuth();
  const on = following.has(u.id);
  return (
    <li>
      <Avatar name={u.name} />
      <div><strong><Link href={`/u/${u.handle}`}>{u.name}</Link></strong><span className="mu">{s}</span></div>
      <button className={`sq${on ? " on" : ""}`} aria-pressed={on} aria-label={`Seguir a ${u.name}`} data-tip={on ? "Siguiendo" : "Seguir"}
        onClick={() => { onFollow(); toggleFollow(u.id); }}>
        <Icon n={on ? "check" : "plus"} />
      </button>
    </li>
  );
}

export function Post({ p, full = false }: { p: PostRec; full?: boolean }) {
  const { say } = useApp();
  const { user, deletePost, respected, toggleRespect, has, toggleItem } = useAuth();
  const [sure, setSure] = useState(false);
  const [open, setOpen] = useState(false);
  const r = respected.has(p.id);
  const mine = user && (user.id === p.uid || user.role === "admin");
  const handle = p.u.replace(/^@/, "");
  const copy = () => {
    const url = `${location.origin}/p/${p.id}`;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
      .then(() => say("Enlace copiado."), () => say("No se pudo copiar el enlace."));
  };
  const own = has(p.id, "owned"), wl = has(p.id, "wishlist");
  return (
    <article className="card post">
      <header>
        <Avatar name={p.a} />
        <div><strong><Link href={`/u/${handle}`}>{p.a}</Link> <span className="mu">{p.u}</span></strong><span className="mu">{p.c} · {ago(p.created)}</span></div>
        <Menu label="Más opciones" trigger={<Icon n="dots" />}>
          {close => <>
            {!full && <Link role="menuitem" href={`/p/${p.id}`} onClick={close}><Icon n="image" />Ver publicación</Link>}
            <Link role="menuitem" href={`/u/${handle}`} onClick={close}><Icon n="user" />Ver perfil de {p.a.split(" ")[0]}</Link>
            <button role="menuitem" onClick={() => { copy(); close(); }}><Icon n="link" />Copiar enlace</button>
            {mine && (
              <button role="menuitem" className="bad" onBlur={() => setSure(false)}
                onClick={() => { if (sure) { close(); deletePost(p.id).then(err => { if (!err) say("Publicación eliminada."); }); } else setSure(true); }}>
                <Icon n="trash" />{sure ? "Toca otra vez para eliminar" : "Eliminar"}
              </button>
            )}
          </>}
        </Menu>
      </header>
      <Photo name={p.img} h={p.h} src={p.photo}><span className="tagpill">{p.sc}</span></Photo>
      <div className="ptags">
        {p.tags.map((g, i) => <span key={g} className={`tag${i === 0 && /Custom|MOC/.test(g) ? " org" : ""}`}>{i ? "#" : ""}{g}</span>)}
      </div>
      <h3>{full ? p.ti : <Link href={`/p/${p.id}`}>{p.ti}</Link>}</h3>
      {p.d && !full && <button className="more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Ver menos" : "Ver más detalles"}</button>}
      {p.d && open && <p className="desc">{p.d}</p>}
      <div className="acts-row">
        <button className={`respect${r ? " on" : ""}`} aria-pressed={r} onClick={e => { spin(e.currentTarget.querySelector(".wheel")); toggleRespect(p.id); }}>
          <Wheel c="sm" /><span><b className="cnt"><Odometer value={p.r} /></b><small>Respect</small></span>
        </button>
        {full
          ? <span className="msg" aria-label={`${p.m} comentarios`}><Icon n="msg" />{p.m}</span>
          : <Link className="msg" href={`/p/${p.id}#comentarios`} aria-label={`${p.m} comentarios`}><Icon n="msg" />{p.m}</Link>}
        <button className={`sq${own ? " on" : ""}`} aria-pressed={own} aria-label="Marcar como tengo" data-tip="¿Lo tienes?" onClick={e => { if (!own && user) flyToGarage(e.currentTarget, () => {}); toggleItem(p, "owned"); }}><Icon n="check" /></button>
        <button className={`sq wl${wl ? " on" : ""}`} aria-pressed={wl} aria-label="Guardar en wishlist" data-tip="¿Lo buscas?" onClick={() => toggleItem(p, "wishlist")}><Icon n="bookmark" /></button>
      </div>
    </article>
  );
}

export default function Vault() {
  const { say } = useApp();
  const { user, users, posts, respected, setPostOpen, owned, wish, following } = useAuth();
  const [now] = useState(() => Date.now());
  const [tab, setTab] = useState<"all" | "follow" | "new">("all");
  const [q, setQ] = useState("");
  const [pg, setPg] = useState(1);
  const [fOpen, setFOpen] = useState(false);
  const [fc, setFc] = useState(""), [fs, setFs] = useState("");
  const hunt = useRef<HTMLDivElement>(null);
  // Perfiles tocados en esta visita: siguen en la lista aunque ya los sigas, para que no salten al hacer clic
  const [touched, setTouched] = useState<Set<string>>(() => new Set());

  const t = flat(q);
  // "Para ti": por Respect, pero lo publicado en la última hora sube al principio.
  // Sin contar el Respect propio, para que la tarjeta no salte de lugar al tocar el botón.
  const score = (p: PostRec) => p.r - (respected.has(p.id) ? 1 : 0) + (now - p.created < 3600000 ? 1000 : 0);
  const list = posts
    .filter(p => (tab !== "follow" || following.has(p.uid)) && (!fc || p.c === fc) && (!fs || p.sc === fs)
      && (!t || flat([p.a, p.ti, p.c, p.sc, ...p.tags].join(" ")).includes(t)))
    .sort(tab === "new" ? (a, b) => b.created - a.created : (a, b) => score(b) - score(a));

  const pick = (v: string) => setQ(q.toLowerCase() === v.toLowerCase() ? "" : v);
  const count = (k: "c" | "sc") => Object.entries(posts.reduce<Record<string, number>>((m, p) => { m[p[k]] = (m[p[k]] || 0) + 1; return m; }, {}))
    .sort((a, b) => b[1] - a[1]);
  const channels = count("c"), scales = count("sc");
  const nf = (fc ? 1 : 0) + (fs ? 1 : 0);
  // "Gente de tu escala": perfiles reales (menos yo y los que ya sigo), primero los que más publican
  const byUser = posts.reduce<Record<string, PostRec[]>>((m, p) => { (m[p.uid] ??= []).push(p); return m; }, {});
  const people = users
    .filter(u => u.id !== user?.id && (!following.has(u.id) || touched.has(u.id)))
    .map(u => {
      const ps = byUser[u.id] ?? [];
      const top = Object.entries(ps.reduce<Record<string, number>>((m, p) => { m[p.c] = (m[p.c] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1])[0]?.[0];
      return { u, n: ps.length, s: `${top ? `${top} · ` : ""}${ps.length} publicaci${ps.length === 1 ? "ón" : "ones"}` };
    })
    .sort((a, b) => b.n - a.n || b.u.created - a.u.created)
    .slice(0, 4);
  // "Caza del Día": las 5 piezas más recientes con foto; si faltan, se completa con las de más Respect
  const recent = posts.filter(p => p.photo).sort((a, b) => b.created - a.created).slice(0, 5);
  const finds = recent.concat(posts.filter(p => !recent.includes(p))
    .sort((a, b) => (b.r - (respected.has(b.id) ? 1 : 0)) - (a.r - (respected.has(a.id) ? 1 : 0)))
    .slice(0, 5 - recent.length));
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
            {channels.map(([c, n]) => <li key={c}><button className={fc === c ? "on" : undefined} aria-pressed={fc === c} onClick={() => setFc(fc === c ? "" : c)}>{c}<span>{n}</span></button></li>)}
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
            <button className={`icon-btn${fOpen || nf ? " on" : ""}`} type="button" aria-label="Filtros" aria-expanded={fOpen} aria-controls="fpanel" onClick={() => setFOpen(!fOpen)}>
              <Icon n="sliders" />{nf > 0 && <b className="badge">{nf}</b>}
            </button>
          </label>
          {fOpen && (
            <div className="fpanel card" id="fpanel">
              <div>
                <p className="mono">Canal</p>
                <div className="chips">
                  <button className={`chip${!fc ? " on" : ""}`} onClick={() => setFc("")}>Todos</button>
                  {channels.map(([c, n]) => <button key={c} className={`chip${fc === c ? " on" : ""}`} onClick={() => setFc(c)}>{c} · {n}</button>)}
                </div>
              </div>
              <div>
                <p className="mono">Serie / escala</p>
                <div className="chips">
                  <button className={`chip${!fs ? " on" : ""}`} onClick={() => setFs("")}>Todas</button>
                  {scales.map(([c, n]) => <button key={c} className={`chip${fs === c ? " on" : ""}`} onClick={() => setFs(c)}>{c} · {n}</button>)}
                </div>
              </div>
              <div className="frow">
                <span className="mono">{list.length} resultado{list.length === 1 ? "" : "s"}</span>
                {nf > 0 && <button className="btn ghost sm" onClick={() => { setFc(""); setFs(""); }}>Limpiar filtros</button>}
              </div>
            </div>
          )}
          <div className="chips">
            {CHIPS.map(c => <button key={c} className={`chip${q.toLowerCase() === c.toLowerCase() ? " on" : ""}`} onClick={() => pick(c)}>#{c}</button>)}
          </div>
        </div>

        {finds.length > 0 && <section className="hunt-wrap" aria-labelledby="h-hunt">
          <div className="rail">
            <h2 id="h-hunt">Caza del Día</h2>
            <div className="ctl">
              <span className="mono">{pad(pg)} — {pad(finds.length)}</span>
              <button className="icon-btn" aria-label="Anterior" onClick={() => hunt.current?.scrollBy({ left: -step(), behavior: "smooth" })}><Icon n="left" /></button>
              <button className="icon-btn" aria-label="Siguiente" onClick={() => hunt.current?.scrollBy({ left: step(), behavior: "smooth" })}><Icon n="right" /></button>
            </div>
          </div>
          <div className="hunt" ref={hunt} onScroll={e => setPg(Math.round(e.currentTarget.scrollLeft / step()) + 1)}>
            {finds.map(p => <Find key={p.id} p={p} />)}
          </div>
        </section>}

        <div className="cols">
          <section aria-label="Feed">
            <div className="feedtabs" role="tablist">
              {([["all", "Para ti"], ["follow", "Siguiendo"], ["new", "Recientes"]] as const).map(([k, l]) => (
                <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : undefined} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>
            {list.length ? list.map(p => <Post key={p.id} p={p} />)
              : tab === "follow" && !following.size ? <p className="empty">Todavía no sigues a nadie. Encuentra coleccionistas en «Gente de tu escala».</p>
              : tab === "follow" && !q && !nf ? <p className="empty">La gente que sigues todavía no publicó nada.</p>
              : <p className="empty">{q ? <>No hay piezas para «{q}».</> : "No hay piezas con estos filtros."} Prueba con otro modelo o serie.</p>}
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
              {people.length
                ? <ul className="sugg">{people.map(({ u, s }) => <Person key={u.id} u={u} s={s} onFollow={() => setTouched(t => t.has(u.id) ? t : new Set(t).add(u.id))} />)}</ul>
                : <p className="mu">Ya sigues a todos. Cuando llegue gente nueva aparecerá aquí.</p>}
            </section>
            <section className="card guide">
              <h3>Del blíster a la vitrina.</h3>
              <p className="mu">Guías de conservación, fotografía y ese primer wheel swap.</p>
              <p className="mono">Próximamente</p>
            </section>
          </aside>
        </div>
      </div>
    </section>
  );
}
