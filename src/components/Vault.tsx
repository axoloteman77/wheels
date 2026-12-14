"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { CATS, catLabel, catShort } from "@/lib/categories";
import { Avatar, Icon, Photo, Wheel, spin } from "./ui";
import { RateCard } from "./Rate";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { ago, type PostRec, type UserRec } from "@/lib/store";
import { Odometer } from "./Odometer";
import { Magnetic } from "./Magnetic";
import { SplitText } from "./SplitText";
import { flyToGarage } from "@/lib/flyTo";
import { Menu } from "./Menu";
import { ReportDialog } from "./ReportDialog";

/* Toque en cualquier parte de la tarjeta = abrir la publicación.
   Los botones y enlaces de adentro hacen lo suyo; seleccionar texto no navega. */
function useOpenPost(id: string, off = false) {
  const router = useRouter();
  return (e: MouseEvent<HTMLElement>) => {
    if (off || e.defaultPrevented) return;
    if ((e.target as HTMLElement).closest("a,button,input,textarea,select,label,[role=menu],dialog")) return;
    if (window.getSelection()?.toString()) return;
    if (e.metaKey || e.ctrlKey) { window.open(`/p/${id}`, "_blank"); return; }
    router.push(`/p/${id}`);
  };
}

const flat = (s: string) => s.toLowerCase().replace(/\s+/g, "");
const pad = (n: number) => String(n).padStart(2, "0");

function Find({ p }: { p: PostRec }) {
  const { user, respected, toggleRespect } = useAuth();
  const on = respected.has(p.id);
  const openPost = useOpenPost(p.id);
  return (
    <article className="find tap" onClick={openPost}>
      <Photo name={p.img} h={p.h} src={p.photo}><span className="tagpill">{p.photo ? "Recién llegado" : `${p.r} Respect`}</span><SalePill p={p} /></Photo>
      <footer>
        <div><strong><Link href={`/p/${p.id}`}>{p.ti}</Link></strong><span className="mu">{p.sc}</span></div>
        {user && <button className={`icon-btn${on ? " grnw" : ""}`} aria-pressed={on} aria-label={`Dar Respect a ${p.ti}`}
          onClick={e => { spin(e.currentTarget.querySelector(".wheel")); toggleRespect(p.id); }}><Wheel c="sm" /></button>}
      </footer>
    </article>
  );
}

/* Etiqueta de venta sobre la foto */
export const price = (n?: number) => (n == null ? "" : `Bs ${n.toLocaleString("es-BO", { maximumFractionDigits: 2 })}`);
export function SalePill({ p }: { p: PostRec }) {
  if (!p.sale) return null;
  return <span className={`salepill${p.sold ? " sold" : ""}`}>{p.sold ? "Vendido" : `En venta${p.price != null ? ` · ${price(p.price)}` : ""}`}</span>;
}

/* Enlace a /login que vuelve a la página actual después de entrar */
function LoginNudge({ text }: { text: string }) {
  const path = usePathname();
  return <Link className="link nudge" href={`/login?next=${encodeURIComponent(path)}`}>{text}<Icon n="right" /></Link>;
}

function Person({ u, s, onFollow }: { u: UserRec; s: string; onFollow: () => void }) {
  const { following, toggleFollow } = useAuth();
  const on = following.has(u.id);
  return (
    <li>
      <Avatar name={u.name} src={u.avatar} />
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
  const { user, deletePost, respected, toggleRespect, has, toggleItem, avatarOf, setPostOpen, editPost } = useAuth();
  const [sure, setSure] = useState(false);
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState(false);
  const r = respected.has(p.id);
  const mine = user && (user.id === p.uid || user.role === "admin");
  const handle = p.u.replace(/^@/, "");
  const copy = () => {
    const url = `${location.origin}/p/${p.id}`;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
      .then(() => say("Enlace copiado."), () => say("No se pudo copiar el enlace."));
  };
  const own = has(p.id, "owned"), wl = has(p.id, "wishlist");
  const openPost = useOpenPost(p.id, full);
  return (
    <article className={`card post${full ? "" : " tap"}`} onClick={openPost}>
      <header>
        <Avatar name={p.a} src={avatarOf(p.uid)} />
        <div><strong><Link href={`/u/${handle}`}>{p.a}</Link> <span className="mu">{p.u}</span></strong><span className="mu">{catShort(p.c)} · {ago(p.created)}</span></div>
        {user && <Menu label="Más opciones" trigger={<Icon n="dots" />}>
          {close => <>
            {user.id === p.uid && <button role="menuitem" onClick={() => { close(); setPostOpen(p); }}><Icon n="edit" />Editar</button>}
            {user.id === p.uid && p.sale && !p.sold && (
              <button role="menuitem" onClick={() => { close(); editPost(p.id, { ...p, price: p.price ?? null, sold: true }).then(e => say(e ?? "Marcada como vendida.")); }}>
                <Icon n="check" />Marcar como vendida
              </button>
            )}
            <Link role="menuitem" href={`/u/${handle}`} onClick={close}><Icon n="user" />Ver perfil de {p.a.split(" ")[0]}</Link>
            {user.id !== p.uid && <button role="menuitem" onClick={() => { close(); setReport(true); }}><Icon n="flag" />Denunciar</button>}
            <button role="menuitem" onClick={() => { copy(); close(); }}><Icon n="link" />Copiar enlace</button>
            {mine && (
              <button role="menuitem" className="bad" onBlur={() => setSure(false)}
                onClick={() => { if (sure) { close(); deletePost(p.id).then(err => { if (!err) say(user.id === p.uid ? "Movida a tu papelera. Puedes restaurarla durante 30 días desde tu perfil." : "Movida a la papelera del panel."); }); } else setSure(true); }}>
                <Icon n="trash" />{sure ? "Toca otra vez para eliminar" : "Eliminar"}
              </button>
            )}
          </>}
        </Menu>}
      </header>
      {report && <ReportDialog target={{ postId: p.id }} what="publicación" onClose={() => setReport(false)} />}
      <Photo name={p.img} h={p.h} src={p.photo}><span className="tagpill">{p.sc}</span><SalePill p={p} /></Photo>
      <div className="ptags">
        {p.brand && <span className="tag">{p.brand}</span>}
        {p.tags.map(g => <span key={g} className={`tag${/Custom|MOC/.test(g) ? " org" : ""}`}>#{g}</span>)}
      </div>
      <h3>{full ? p.ti : <Link href={`/p/${p.id}`}>{p.ti}</Link>}</h3>
      {p.d && !full && <button className="more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Ver menos" : "Ver más"}</button>}
      {p.d && open && <p className="desc">{p.d}</p>}
      {user ? (
        <div className="acts-row">
          <button className={`respect${r ? " on" : ""}`} aria-pressed={r} onClick={e => { spin(e.currentTarget.querySelector(".wheel")); toggleRespect(p.id); }}>
            <Wheel c="sm" /><span><b className="cnt"><Odometer value={p.r} /></b><small>Respect</small></span>
          </button>
          {full
            ? <span className="msg" aria-label={`${p.m} comentarios`}><Icon n="msg" />{p.m}</span>
            : <Link className="msg" href={`/p/${p.id}#comentarios`} aria-label={`${p.m} comentarios`}><Icon n="msg" />{p.m}</Link>}
          <button className={`sq${own ? " on" : ""}`} aria-pressed={own} aria-label="Marcar como tengo" data-tip="¿Lo tienes?" onClick={e => { if (!own && user) flyToGarage(e.currentTarget, () => {}); toggleItem(p, "owned"); }}><Icon n="check" /></button>
          <button className={`sq wl${wl ? " on" : ""}`} aria-pressed={wl} aria-label="Agregar a lo que busco" data-tip="¿Lo buscas?" onClick={() => toggleItem(p, "wishlist")}><Icon n="bookmark" /></button>
        </div>
      ) : (
        <div className="acts-row guest">
          <span className="respect"><Wheel c="sm" /><span><b className="cnt">{p.r}</b><small>Respect</small></span></span>
          <span className="msg" aria-label={`${p.m} comentarios`}><Icon n="msg" />{p.m}</span>
          <LoginNudge text="Inicia sesión para dar Respect" />
        </div>
      )}
    </article>
  );
}

/* initial: las primeras publicaciones que manda el servidor (se ven antes de que cargue la app y las lee Google) */
export default function Vault({ initial = [] }: { initial?: PostRec[] }) {
  const { user, users, posts: live, ready, respected, setPostOpen, owned, wish, following } = useAuth();
  const posts = ready ? live : initial;
  const path = usePathname();
  const [now] = useState(() => Date.now());
  const [tab, setTab] = useState<"all" | "follow" | "new">("all");
  const [q, setQ] = useState("");
  const [pg, setPg] = useState(1);
  const [fOpen, setFOpen] = useState(false);
  // Filtros: categoría, subcategoría, marca y "en venta"
  const [fc, setFc] = useState(""), [fs, setFs] = useState(""), [fb, setFb] = useState(""), [fsale, setFsale] = useState(false);
  const hunt = useRef<HTMLDivElement>(null);
  // Perfiles tocados en esta visita: siguen en la lista aunque ya los sigas, para que no salten al hacer clic
  const [touched, setTouched] = useState<Set<string>>(() => new Set());

  const t = flat(q);
  // "Para ti": por Respect, pero lo publicado en la última hora sube al principio.
  // Sin contar el Respect propio, para que la tarjeta no salte de lugar al tocar el botón.
  const score = (p: PostRec) => p.r - (respected.has(p.id) ? 1 : 0) + (now - p.created < 3600000 ? 1000 : 0);
  const list = posts
    .filter(p => (tab !== "follow" || following.has(p.uid)) && (!fc || p.c === fc) && (!fs || p.sc === fs) && (!fb || p.brand === fb) && (!fsale || (p.sale && !p.sold))
      && (!t || flat([p.a, p.ti, catLabel(p.c), p.sc, p.brand ?? "", ...p.tags].join(" ")).includes(t)))
    .sort(tab === "new" ? (a, b) => b.created - a.created : (a, b) => score(b) - score(a));

  const pickCat = (c: string) => { setFc(fc === c ? "" : c); setFs(""); setFb(""); };
  const count = (ps: PostRec[], f: (p: PostRec) => string | undefined) => Object.entries(ps.reduce<Record<string, number>>((m, p) => { const k = f(p); if (k) m[k] = (m[k] || 0) + 1; return m; }, {}))
    .sort((a, b) => b[1] - a[1]);
  const byCat = Object.fromEntries(count(posts, p => p.c));
  const inCat = fc ? posts.filter(p => p.c === fc) : posts;
  const subs = count(inCat, p => p.sc), brands = count(inCat, p => p.brand);
  const nf = (fs ? 1 : 0) + (fb ? 1 : 0) + (fsale ? 1 : 0);
  // "Gente de tu escala": perfiles reales (menos yo y los que ya sigo), primero los que más publican
  const byUser = posts.reduce<Record<string, PostRec[]>>((m, p) => { (m[p.uid] ??= []).push(p); return m; }, {});
  const people = users
    .filter(u => u.id !== user?.id && (!following.has(u.id) || touched.has(u.id)))
    .map(u => {
      const ps = byUser[u.id] ?? [];
      // Categoría donde más publica
      const top = Object.entries(ps.reduce<Record<string, number>>((m, p) => { m[p.c] = (m[p.c] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1])[0]?.[0];
      return { u, n: ps.length, s: `${top ? `${catShort(top)} · ` : ""}${ps.length} publicaci${ps.length === 1 ? "ón" : "ones"}` };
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
        {user && <div className="card">
          <div className="who">
            <Avatar name={user?.name ?? "Coleccionista"} c="lg" src={user?.avatar} />
            <div><strong>{user?.name}</strong><span className="mu">@{user?.handle}</span></div>
          </div>
          <dl className="stats"><div><dd><Odometer value={owned} /></dd><dt>Tengo</dt></div><div><dd><Odometer value={wish} /></dd><dt>Busco</dt></div></dl>
        </div>}
        <div className="card">
          <p className="mono">Categorías</p>
          <ul className="channels">
            {CATS.map(c => <li key={c.id}><button className={fc === c.id ? "on" : undefined} aria-pressed={fc === c.id} onClick={() => pickCat(c.id)}>{c.label}<span>{byCat[c.id] ?? 0}</span></button></li>)}
          </ul>
        </div>
      </aside>

      <div className="deck">
        <div className="intro">
          <div>
            <SplitText as="h1" text="Tu obsesión. Tu lugar." />
          </div>
          {user
            ? <Magnetic><button className="btn primary" onClick={() => setPostOpen(true)}><Icon n="plus" />Compartir hallazgo</button></Magnetic>
            : ready && <Link className="btn primary" href={`/login?next=${encodeURIComponent(path)}`}>Únete gratis</Link>}
        </div>

        <div className="searchwrap">
          <label className="search">
            <Icon n="search" />
            <input id="q" type="search" aria-label="Buscar piezas" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar modelo o serie" autoComplete="off" />
            <button className={`icon-btn${fOpen || nf ? " on" : ""}`} type="button" aria-label="Filtros" aria-expanded={fOpen} aria-controls="fpanel" onClick={() => setFOpen(!fOpen)}>
              <Icon n="sliders" />{nf > 0 && <b className="badge">{nf}</b>}
            </button>
          </label>
          {fOpen && (
            <div className="fpanel card" id="fpanel">
              <div className="chips">
                <button className={`chip${fsale ? " on" : ""}`} aria-pressed={fsale} onClick={() => setFsale(!fsale)}>En venta · {posts.filter(p => p.sale && !p.sold).length}</button>
              </div>
              {subs.length > 0 && <div>
                <p className="mono">{fc === "autos" ? "Escala" : "Tipo"}</p>
                <div className="chips">
                  <button className={`chip${!fs ? " on" : ""}`} onClick={() => setFs("")}>Todas</button>
                  {subs.map(([c, n]) => <button key={c} className={`chip${fs === c ? " on" : ""}`} onClick={() => setFs(c)}>{c} · {n}</button>)}
                </div>
              </div>}
              {brands.length > 0 && <div>
                <p className="mono">Marca</p>
                <div className="chips">
                  <button className={`chip${!fb ? " on" : ""}`} onClick={() => setFb("")}>Todas</button>
                  {brands.map(([c, n]) => <button key={c} className={`chip${fb === c ? " on" : ""}`} onClick={() => setFb(c)}>{c} · {n}</button>)}
                </div>
              </div>}
              <div className="frow">
                <span className="mono">{list.length} resultado{list.length === 1 ? "" : "s"}</span>
                {nf > 0 && <button className="btn ghost sm" onClick={() => { setFs(""); setFb(""); setFsale(false); }}>Limpiar filtros</button>}
              </div>
            </div>
          )}
          <div className="chips cats" role="tablist" aria-label="Categorías">
            <button role="tab" aria-selected={!fc} className={`chip${!fc ? " on" : ""}`} onClick={() => pickCat("")}>Todo</button>
            {CATS.map(c => <button key={c.id} role="tab" aria-selected={fc === c.id} className={`chip${fc === c.id ? " on" : ""}`} onClick={() => pickCat(c.id)}>{c.short}</button>)}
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

        <div className={`cols${user ? "" : " solo"}`}>
          <section aria-label="Feed">
            <div className="feedtabs" role="tablist">
              {([["all", "Para ti"], ...(user ? [["follow", "Siguiendo"]] as const : []), ["new", "Recientes"]] as const).map(([k, l]) => (
                <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : undefined} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>
            {list.length ? list.map(p => <Post key={p.id} p={p} />)
              : tab === "follow" && !following.size ? <p className="empty">Todavía no sigues a nadie.</p>
              : tab === "follow" && !q && !nf ? <p className="empty">Nada nuevo de la gente que sigues.</p>
              : !posts.length ? <p className="empty">Todavía no hay hallazgos.</p>
              : <p className="empty">{q ? <>No hay piezas para «{q}».</> : "No hay piezas con estos filtros."}</p>}
            <RateCard />
          </section>

          {user && <aside className="cab">
            <section className="card">
              <h3>A quién seguir</h3>
              {people.length
                ? <ul className="sugg">{people.map(({ u, s }) => <Person key={u.id} u={u} s={s} onFollow={() => setTouched(t => t.has(u.id) ? t : new Set(t).add(u.id))} />)}</ul>
                : <p className="mu">Ya sigues a todos.</p>}
            </section>
          </aside>}
        </div>
      </div>
    </section>
  );
}
