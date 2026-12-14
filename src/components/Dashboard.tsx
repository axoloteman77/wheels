"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { Odometer } from "./Odometer";
import { SplitText } from "./SplitText";
import { Avatar, Icon } from "./ui";
import { adminVitals, adminRatings, deleteRating, type Ratings, type VitalName, type Vitals } from "@/lib/store";
import { Star } from "./Rate";
import { LIMITS, REPORT_REASONS, adminPurge, adminTrash, daysLeft, restorePost, suspendUser, type TrashRec, adminMetrics, adminStats, adminUsage, ago, listReports, setReportsStatus, type Metrics, type ReportRec, type Stats, type Usage } from "@/lib/store";
import { catLabel, catShort } from "@/lib/categories";

/* Botón de dos pasos: primero "Eliminar", luego "¿Seguro?" */
function Danger({ label, onRun }: { label: string; onRun: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button className={`btn ghost sm${armed ? " danger" : ""}`} onClick={() => (armed ? onRun() : setArmed(true))} onBlur={() => setArmed(false)}>
      {armed ? "¿Seguro?" : label}
    </button>
  );
}

/* "2026-12-08" → "8 dic" (se arma como fecha local para que no cambie de día) */
const label = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es", { day: "numeric", month: "short" });
};

function Activity({ days }: { days: Metrics["activity"] }) {
  const max = Math.max(1, ...days.map(d => Math.max(d.posts, d.users)));
  const last = days.length - 1;
  return (
    <div className="chart" role="img" aria-label={`Actividad de los últimos ${days.length} días`}>
      <div className="cols14">
        {days.map((d, i) => (
          <div className="col" key={d.day} title={`${label(d.day)}: ${d.posts} publicaciones, ${d.users} registros`}>
            <div className="pair">
              <i className="a" style={{ height: `${(d.posts / max) * 100}%` }} />
              <i className="b" style={{ height: `${(d.users / max) * 100}%` }} />
            </div>
            <span>{i % 2 === last % 2 ? label(d.day) : ""}</span>
          </div>
        ))}
      </div>
      <div className="legend mono"><span><i className="a" />Publicaciones</span><span><i className="b" />Registros</span></div>
    </div>
  );
}

/* Silueta de KPIs, gráfico y paneles mientras llegan las métricas */
const mb = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(2)} GB` : `${(b / 1024 ** 2).toFixed(1)} MB`);

/* Uso del plan gratis: barras que se ponen naranjas desde el 80 % */
function UsagePanel() {
  const [u, setU] = useState<Usage | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    adminUsage().then(r => { if (alive) setU(r); }, (e: Error) => { if (alive) setErr(e.message); });
    return () => { alive = false; };
  }, []);
  const rows: { l: string; v: number; max: number; txt: string; note?: string }[] = u ? [
    { l: "Base de datos", v: u.dbBytes, max: LIMITS.dbBytes, txt: `${mb(u.dbBytes)} de 500 MB` },
    { l: "Fotos", v: u.storageBytes, max: LIMITS.storageBytes, txt: `${mb(u.storageBytes)} de 1 GB · ${u.files} archivos` },
    { l: "Usuarios activos (30 días)", v: u.mau, max: LIMITS.mau, txt: `${u.mau} de 50.000 · ${u.users} cuentas` },
    { l: "Correos hoy (Brevo)", v: u.emailsToday, max: LIMITS.emailsDay, txt: `${u.emailsToday} de 300`, note: "aprox." },
    { l: "Correos última hora (Supabase)", v: u.emailsHour, max: LIMITS.emailsHour, txt: `${u.emailsHour} de 30`, note: "aprox." },
  ] : [];
  return (
    <section className="card usage">
      <div className="chead"><h3>Uso del plan gratis</h3><a className="link" href="https://supabase.com/dashboard/org/wmrrczgnqsqlkuvjgvkq/usage" target="_blank" rel="noopener noreferrer">Ver descargas en Supabase</a></div>
      {err ? <p className="err">{err}</p> : !u ? <i className="sk h120 w100p" /> : (
        <div className="bars">
          {rows.map(x => {
            const pct = Math.min(100, (x.v / x.max) * 100);
            return (
              <div className={`ubar${pct >= 80 ? " warn" : ""}`} key={x.l}>
                <span>{x.l}{x.note && <small className="mu"> · {x.note}</small>}</span>
                <div className="track"><i style={{ width: `${Math.max(pct, 1)}%` }} /></div>
                <span className="mono">{x.txt}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function MetricsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando métricas">
      <div className="kpis">{[0, 1, 2, 3, 4].map(i => <i key={i} className="sk h120" />)}</div>
      <i className="sk w100p h260 mb16" />
      <div className="panels"><i className="sk h220" /><i className="sk h220" /></div>
    </div>
  );
}

const bs = (n: number) => `Bs ${n.toLocaleString("es-BO", { maximumFractionDigits: 2 })}`;

/* Barras horizontales simples: etiqueta, barra y valor */
function Bars({ rows, empty }: { rows: { k: string; l: string; n: number; v?: string }[]; empty: string }) {
  const max = Math.max(1, ...rows.map(r => r.n));
  if (!rows.length) return <p className="mu">{empty}</p>;
  return (
    <div className="bars">
      {rows.map(r => (
        <div className="bar wide" key={r.k}>
          <span>{r.l}</span>
          <div className="track"><i style={{ width: `${(r.n / max) * 100}%` }} /></div>
          <span>{r.v ?? r.n}</span>
        </div>
      ))}
    </div>
  );
}

/* Pestaña Ventas: mercado, lo más vendido, precios, ofertas y lo más buscado */
function SalesTab({ s }: { s: Stats }) {
  const o = s.offers;
  const total = o.pending + o.accepted + o.rejected + o.withdrawn;
  const kpis = [
    { l: "En venta ahora", n: s.onSale, ic: "tag" },
    { l: "Vendidas este mes", n: s.soldMonth, d: bs(s.soldMonthTotal), ic: "check" },
    { l: "Total vendido", n: Math.round(s.soldTotal), d: "Bs, desde el inicio", ic: "spark" },
    { l: "Ofertas pendientes", n: o.pending, d: `${total} ofertas en total`, ic: "msg" },
  ];
  return (
    <>
      <div className="kpis four">
        {kpis.map(k => (
          <div className="card kpi" key={k.l}>
            <span className="kic"><Icon n={k.ic} /></span>
            <b><Odometer value={k.n} /></b>
            <span className="kl">{k.l}</span>
            {k.d && <span className="kd mono">{k.d}</span>}
          </div>
        ))}
      </div>
      <div className="panels">
        <section className="card">
          <h3>Lo más vendido</h3>
          <Bars empty="Todavía no hay ventas marcadas." rows={s.soldByCat.map(x => ({ k: x.cat + x.sub, l: `${catShort(x.cat)} · ${x.sub}`, n: x.n, v: `${x.n}${x.avg != null ? ` · ${bs(x.avg)}` : ""}` }))} />
        </section>
        <section className="card">
          <h3>Precio promedio en venta</h3>
          <Bars empty="Nadie puso precio todavía." rows={s.avgPrice.map(x => ({ k: x.cat + x.sub, l: `${catShort(x.cat)} · ${x.sub}`, n: x.avg ?? 0, v: bs(x.avg ?? 0) }))} />
        </section>
        <section className="card">
          <h3>Ofertas</h3>
          <Bars empty="Todavía no hay ofertas." rows={total ? [
            { k: "p", l: "Pendientes", n: o.pending }, { k: "a", l: "Aceptadas", n: o.accepted },
            { k: "r", l: "Rechazadas", n: o.rejected }, { k: "w", l: "Retiradas", n: o.withdrawn },
          ] : []} />
          {o.posts_with_offers > 0 && <p className="mu note-sm">{Math.round((o.posts_sold / o.posts_with_offers) * 100)} % de las piezas con ofertas terminaron vendidas.</p>}
        </section>
        <section className="card">
          <h3>Lo más buscado</h3>
          {s.wanted.length ? (
            <ol className="toplist">
              {s.wanted.map((w, i) => (
                <li key={w.id}>
                  <span className="rank mono">{String(i + 1).padStart(2, "0")}</span>
                  <Link href={`/p/${w.id}`}><strong>{w.title}</strong><span className="mu">{catShort(w.cat)} · {w.sub}{w.on_sale ? " · en venta" : " · nadie la vende"}</span></Link>
                  <span className="mono grn">{w.n}</span>
                </li>
              ))}
            </ol>
          ) : <p className="mu">Nadie marcó «Busco» todavía.</p>}
        </section>
      </div>
    </>
  );
}

/* Registros por día: columnas chicas (14 días) */
function Signups({ days }: { days: Stats["signups"] }) {
  const max = Math.max(1, ...days.map(d => d.n));
  const last = days.length - 1;
  return (
    <div className="chart" role="img" aria-label={`Registros de los últimos ${days.length} días`}>
      <div className="cols14 short">
        {days.map((d, i) => (
          <div className="col" key={d.day} title={`${label(d.day)}: ${d.n} registros`}>
            <div className="pair"><i className="b" style={{ height: `${(d.n / max) * 100}%` }} /></div>
            <span>{i % 3 === last % 3 ? label(d.day) : ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* Pestaña Comunidad: registros, cuentas sin confirmar, activos, etiquetas, categorías y top publicaciones */
function CommunityTab({ s, m }: { s: Stats; m: Metrics }) {
  const maxCh = Math.max(1, ...m.channels.map(x => x.n));
  return (
    <>
      <div className="panels">
        <section className="card">
          <div className="chead"><h3>Registros por día</h3><span className="mono mu">14 días</span></div>
          <Signups days={s.signups} />
          <p className={`note-sm${s.unconfirmed ? " warnt" : " mu"}`}>
            {s.unconfirmed ? `${s.unconfirmed} cuenta${s.unconfirmed === 1 ? "" : "s"} sin confirmar el correo. Si son muchas, revisa que los correos estén llegando.` : "Todas las cuentas confirmaron su correo."}
          </p>
        </section>
        <section className="card">
          <h3>Coleccionistas más activos</h3>
          {s.topUsers.length ? (
            <ol className="toplist">
              {s.topUsers.map((u, i) => (
                <li key={u.id}>
                  <span className="rank mono">{String(i + 1).padStart(2, "0")}</span>
                  <Link href={`/u/${u.handle}`}><strong>{u.name}</strong><span className="mu">{u.posts} publ. · {u.comments} coment. · {u.sold} vendidas</span></Link>
                  <span className="mono grn">{u.score}</span>
                </li>
              ))}
            </ol>
          ) : <p className="mu">Sin actividad todavía.</p>}
        </section>
        <section className="card">
          <div className="chead"><h3>Etiquetas en tendencia</h3><span className="mono mu">esta semana · anterior</span></div>
          <Bars empty="Sin etiquetas en las últimas 2 semanas." rows={s.tags.map(t => ({ k: t.tag, l: `#${t.tag}`, n: t.now, v: `${t.now} · ${t.prev}` }))} />
        </section>
        <section className="card">
          <h3>Publicaciones por categoría</h3>
          <div className="bars">
            {m.channels.length ? m.channels.map(({ c, n }) => (
              <div className="bar" key={c}>
                <span>{catShort(c)}</span>
                <div className="track"><i style={{ width: `${(n / maxCh) * 100}%` }} /></div>
                <span>{n}</span>
              </div>
            )) : <p className="mu">Aún no hay publicaciones.</p>}
          </div>
        </section>
      </div>
      <section className="card">
        <h3>Top publicaciones</h3>
        {m.top.length ? (
          <ol className="toplist">
            {m.top.map((p, i) => (
              <li key={p.id}>
                <span className="rank mono">{String(i + 1).padStart(2, "0")}</span>
                <Link href={`/p/${p.id}`}><strong>{p.ti}</strong><span className="mu">{p.a} · {catShort(p.c)}</span></Link>
                <span className="mono grn">{p.score}</span>
              </li>
            ))}
          </ol>
        ) : <p className="mu">Aún no hay publicaciones.</p>}
      </section>
    </>
  );
}

const reasonLabel = (id: string) => REPORT_REASONS.find(r => r.id === id)?.label ?? id;

/* Pestaña Denuncias: abiertas agrupadas por publicación o usuario, con acciones */
function ReportsTab({ list, reload }: { list: ReportRec[] | null; reload: () => void }) {
  const { posts, users, deletePost, deleteUser } = useAuth();
  const [showDone, setShowDone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!list) return <i className="sk h220 w100p" />;
  const open = list.filter(r => r.status === "open");
  const groups = Object.values(open.reduce<Record<string, ReportRec[]>>((m, r) => { (m[r.postId ?? `u:${r.userId}`] ??= []).push(r); return m; }, {}))
    .sort((a, b) => b.length - a.length || b[0].created - a[0].created);
  const who = (id: string) => users.find(u => u.id === id);
  const act = async (rs: ReportRec[], status: ReportRec["status"], remove?: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    if (remove) await remove();
    await setReportsStatus(rs.map(r => r.id), status);
    setBusy(false);
    reload();
  };
  const done = list.filter(r => r.status !== "open");
  return (
    <>
      {groups.length === 0 ? <p className="empty">No hay denuncias pendientes.</p> : groups.map(g => {
        const r0 = g[0];
        const post = r0.postId ? posts.find(p => p.id === r0.postId) : undefined;
        const target = r0.userId ? who(r0.userId) : undefined;
        const counts = Object.entries(g.reduce<Record<string, number>>((m, r) => { m[r.reason] = (m[r.reason] || 0) + 1; return m; }, {}));
        return (
          <section className="card report" key={r0.id}>
            <div className="chead">
              <h3>{r0.postId
                ? (post ? <Link href={`/p/${post.id}`}>Publicación: {post.ti}</Link> : "Publicación (ya no existe)")
                : (target ? <Link href={`/u/${target.handle}`}>Usuario: {target.name} (@{target.handle})</Link> : "Usuario (ya no existe)")}</h3>
              <span className="mono org">{g.length} denuncia{g.length === 1 ? "" : "s"}</span>
            </div>
            {post && <p className="mu note-sm">de {post.a} {post.u}</p>}
            <div className="chips">{counts.map(([k, n]) => <span key={k} className="tag org">{reasonLabel(k)}{n > 1 ? ` ×${n}` : ""}</span>)}</div>
            <ul className="toplist rlist">
              {g.map(r => { const u = who(r.reporter); return (
                <li key={r.id}>
                  <span className="cell-user"><Avatar name={u?.name ?? "?"} src={u?.avatar} /></span>
                  <div><strong>{u ? `@${u.handle}` : "Alguien"}</strong> <span className="mu">{reasonLabel(r.reason)} · {ago(r.created)}</span>{r.details && <p>{r.details}</p>}</div>
                  <span />
                </li>
              ); })}
            </ul>
            <div className="oacts">
              {post && <Danger label="Quitar publicación" onRun={() => act(g, "resolved", () => deletePost(post.id))} />}
              {target && target.role !== "admin" && <Danger label="Suspender usuario" onRun={() => act(g, "resolved", () => deleteUser(target.id))} />}
              <button className="btn ghost sm" disabled={busy} onClick={() => act(g, "resolved")}><Icon n="check" />Resuelta</button>
              <button className="btn ghost sm" disabled={busy} onClick={() => act(g, "dismissed")}><Icon n="x" />Descartar</button>
            </div>
          </section>
        );
      })}
      {done.length > 0 && (
        <section className="card">
          <button className="link" onClick={() => setShowDone(!showDone)}>{showDone ? "Ocultar" : "Ver"} historial ({done.length})</button>
          {showDone && (
            <ul className="toplist">
              {done.map(r => (
                <li key={r.id}>
                  <span className="mono mu">{r.status === "resolved" ? "Resuelta" : "Descartada"}</span>
                  <span>{reasonLabel(r.reason)}{r.details ? ` — ${r.details.slice(0, 80)}` : ""}</span>
                  <span className="mu">{ago(r.created)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

/* Pestaña Papelera: lo quitado por el admin y por los usuarios, con días restantes y Restaurar.
   Al abrirla se borra para siempre lo que pasó los 30 días (y las fotos huérfanas). */
function TrashTab() {
  const { reload } = useAuth();
  const [t, setT] = useState<TrashRec | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (n === 0) {
          const p = await adminPurge();
          if (alive && (p.posts || p.users || p.files)) setNote(`Limpieza automática: ${p.posts} publicaciones, ${p.users} usuarios y ${p.files} fotos borradas para siempre.`);
        }
        const r = await adminTrash();
        if (alive) setT(r);
      } catch (e) { if (alive) setErr((e as Error).message); }
    })();
    return () => { alive = false; };
  }, [n]);
  if (err) return <section className="card dash-err" role="alert"><p className="err">{err}</p></section>;
  if (!t) return <i className="sk h220 w100p" />;
  const restore = async (f: () => Promise<string | null>) => { const e = await f(); if (!e) { setN(x => x + 1); reload(); } };
  const left = (d: string) => `${daysLeft(new Date(d).getTime())} días`;
  return (
    <>
      <div className="trashnote mu">
        <p>Lo que está aquí se borra para siempre a los 30 días.</p>
        {note && <p>{note}</p>}
      </div>
      <section className="card">
        <h3>Usuarios suspendidos</h3>
        {t.users.length ? (
          <ul className="toplist">
            {t.users.map(u => (
              <li key={u.id}>
                <span className="cell-user"><Avatar name={u.name} src={u.avatar_url ?? undefined} /></span>
                <div><strong>{u.name}</strong> <span className="mu">@{u.handle} · {u.posts} publ. · quedan {left(u.deleted_at)}</span></div>
                <button className="btn ghost sm" onClick={() => restore(() => suspendUser(u.id, true))}><Icon n="left" />Restaurar</button>
              </li>
            ))}
          </ul>
        ) : <p className="mu">Ninguno.</p>}
      </section>
      <section className="card">
        <h3>Publicaciones quitadas</h3>
        {t.posts.length ? (
          <ul className="toplist">
            {t.posts.map(p => (
              <li key={p.id}>
                <span className="cell-user"><Icon n={p.trashed_by === "owner" ? "user" : "flag"} /></span>
                <div><strong>{p.title}</strong> <span className="mu">{p.author} @{p.handle} · quitada por {p.trashed_by === "owner" ? "su dueño" : "el admin"} · quedan {left(p.deleted_at)}</span></div>
                <button className="btn ghost sm" onClick={() => restore(() => restorePost(p.id, true))}><Icon n="left" />Restaurar</button>
              </li>
            ))}
          </ul>
        ) : <p className="mu">Ninguna.</p>}
      </section>
    </>
  );
}

/* ───────── Calificaciones de la página ───────── */
function RatingsTab() {
  const [r, setR] = useState<Ratings | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    adminRatings().then(d => { if (alive) setR(d); }, (e: Error) => { if (alive) setErr(e.message); });
    return () => { alive = false; };
  }, [n]);
  if (err) return <section className="card dash-err" role="alert"><p className="err">{err}</p></section>;
  if (!r) return <i className="sk h220 w100p" />;
  if (!r.n) return <section className="card"><p className="mu">Todavía nadie calificó la página. Aparece al final del Inicio y en el pie de página.</p></section>;
  const avg = r.avg ?? 0;
  const max = Math.max(1, ...r.dist.map(d => d.n));
  const del = async (id: number) => { const e = await deleteRating(id); if (e) setErr(e); else setN(x => x + 1); };
  return (
    <>
      <div className="rgrid">
        <section className="card ravg">
          <b>{avg.toLocaleString("es-BO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b>
          <div className="stars ro" aria-label={`${avg} de 5`}>{[1, 2, 3, 4, 5].map(i => <Star key={i} on={i <= Math.round(avg)} />)}</div>
          <span className="mu">{r.n} {r.n === 1 ? "calificación" : "calificaciones"}</span>
        </section>
        <section className="card">
          <h3>Reparto</h3>
          <div className="bars">
            {r.dist.map(d => (
              <div className="bar wide" key={d.stars}>
                <span>{d.stars} ★</span>
                <div className="track"><i style={{ width: `${(d.n / max) * 100}%` }} /></div>
                <span>{d.n}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="card">
        <div className="chead"><h3>Últimas opiniones</h3><span className="mono mu">más recientes primero</span></div>
        <ul className="toplist oplist">
          {r.latest.map(x => (
            <li key={x.id}>
              <span className="rstars" aria-label={`${x.stars} de 5`}>{x.stars}★</span>
              <div><strong>{x.name}</strong> <span className="mu">· {ago(new Date(x.at).getTime())}</span>{x.comment && <p className="rcom">{x.comment}</p>}</div>
              <Danger label="Borrar" onRun={() => del(x.id)} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/* ───────── Velocidad (Core Web Vitals) ─────────
   Umbrales de Google: bueno / mejorable / malo. p75 = lo que logra el 75 % de las visitas. */
const VITALS: { k: VitalName; l: string; what: string; good: number; poor: number; fmt: (v: number) => string }[] = [
  { k: "LCP", l: "Carga", what: "lo principal se ve en", good: 2500, poor: 4000, fmt: v => `${(v / 1000).toLocaleString("es-BO", { maximumFractionDigits: 1 })} s` },
  { k: "INP", l: "Respuesta", what: "responde al tocar en", good: 200, poor: 500, fmt: v => `${Math.round(v)} ms` },
  { k: "CLS", l: "Estabilidad", what: "cuánto salta al cargar", good: 0.1, poor: 0.25, fmt: v => v.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
];
const rate = (k: VitalName, v: number) => { const d = VITALS.find(x => x.k === k)!; return v <= d.good ? "good" : v <= d.poor ? "mid" : "poor"; };
const RATE_L = { good: "Bueno", mid: "Mejorable", poor: "Lento" } as const;
const PAGE_L: Record<string, string> = { "/": "Inicio", "/p/[id]": "Publicación", "/u/[handle]": "Perfil", "/dashboard": "Dashboard", "/login": "Login", "/auth": "Correos (auth)" };

function VitalsTab() {
  const [days, setDays] = useState(7);
  const [v, setV] = useState<{ days: number; d: Vitals } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    adminVitals(days).then(d => { if (alive) { setV({ days, d }); setErr(null); } }, (e: Error) => { if (alive) setErr(e.message); });
    return () => { alive = false; };
  }, [days]);
  const pick = (
    <div className="chips" role="group" aria-label="Periodo">
      {[7, 30].map(n => <button key={n} className={`chip${days === n ? " on" : ""}`} aria-pressed={days === n} onClick={() => setDays(n)}>{n} días</button>)}
    </div>
  );
  if (err) return <section className="card dash-err" role="alert"><p className="err">{err}</p></section>;
  if (!v || v.days !== days) return <>{pick}<i className="sk h220 w100p" /></>;
  const { d } = v;
  if (!d.all.length) return <>{pick}<section className="card"><p className="mu">Aún no hay mediciones. Se anotan solas con cada visita a la web publicada.</p></section></>;
  const pages = [...new Set(d.pages.map(r => r.page!))]
    .map(pg => ({ pg, m: Object.fromEntries(d.pages.filter(r => r.page === pg).map(r => [r.name, r])) as Partial<Record<VitalName, (typeof d.pages)[number]>> }))
    .sort((a, b) => (b.m.LCP?.p75 ?? 0) - (a.m.LCP?.p75 ?? 0));
  return (
    <>
      {pick}
      <div className="kpis three">
        {VITALS.map(x => {
          const r = d.all.find(a => a.name === x.k);
          const dev = (w: "mobile" | "desktop") => d.device.find(a => a.name === x.k && a.device === w);
          const m = dev("mobile"), c = dev("desktop");
          return (
            <div className="card kpi vital" key={x.k}>
              <span className="kl">{x.l} <span className="mono">({x.k})</span></span>
              {r ? <>
                <b>{x.fmt(r.p75)}</b>
                <span className={`vrate ${rate(x.k, r.p75)}`}>{RATE_L[rate(x.k, r.p75)]}</span>
                <span className="kl">{x.what} · {r.n} mediciones</span>
                <span className="mono mu vdev">Celular {m ? x.fmt(m.p75) : "—"} · Compu {c ? x.fmt(c.p75) : "—"}</span>
              </> : <span className="mu">Sin datos aún</span>}
            </div>
          );
        })}
      </div>
      <section className="card">
        <div className="chead"><h3>Por página</h3><span className="mono mu">más lentas primero</span></div>
        <div className="tblwrap">
          <table>
            <thead><tr><th>Página</th>{VITALS.map(x => <th key={x.k}>{x.l}</th>)}<th>Mediciones</th></tr></thead>
            <tbody>
              {pages.map(({ pg, m }) => (
                <tr key={pg}>
                  <td>{PAGE_L[pg] ?? pg}</td>
                  {VITALS.map(x => { const r = m[x.k]; return <td key={x.k}>{r ? <span className={`vval ${rate(x.k, r.p75)}`}>{x.fmt(r.p75)}</span> : <span className="mu">—</span>}</td>; })}
                  <td className="mu">{Math.max(...Object.values(m).map(r => r!.n))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="mu vnote">Cada valor es el p75: lo que logra el 75 % de las visitas, como lo mide Google. Se guardan 30 días.</p>
    </>
  );
}

const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const TABS = [["res", "Resumen"], ["sales", "Ventas"], ["com", "Comunidad"], ["rep", "Denuncias"], ["admin", "Gestión"], ["rate", "Opiniones"], ["speed", "Velocidad"], ["trash", "Papelera"]] as const;

export default function Dashboard() {
  const { user, users, posts, deletePost, deleteUser } = useAuth();
  const [m, setM] = useState<Metrics | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [st, setSt] = useState<Stats | null>(null);
  const [stErr, setStErr] = useState<string | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("res");
  const [reps, setReps] = useState<ReportRec[] | null>(null);
  const [repErr, setRepErr] = useState<string | null>(null);
  const [repN, setRepN] = useState(0);
  const [qu, setQu] = useState(""), [qp, setQp] = useState("");
  const admin = user?.role === "admin";

  // Se recalcula al entrar, al reintentar y cuando el admin borra un post o un usuario
  useEffect(() => {
    if (!admin) return;
    let alive = true;
    adminMetrics()
      .then(r => { if (alive) { setM(r); setErr(null); } })
      .catch((e: Error) => { if (alive) setErr(e.message || "No se pudieron cargar las métricas."); });
    return () => { alive = false; };
  }, [admin, nonce, posts.length, users.length]);
  useEffect(() => {
    if (!admin) return;
    let alive = true;
    adminStats().then(r => { if (alive) { setSt(r); setStErr(null); } }, (e: Error) => { if (alive) setStErr(e.message); });
    return () => { alive = false; };
  }, [admin, nonce, posts.length]);
  useEffect(() => {
    if (!admin) return;
    let alive = true;
    listReports().then(r => { if (alive) { setReps(r); setRepErr(null); } }, (e: Error) => { if (alive) setRepErr(e.message); });
    return () => { alive = false; };
  }, [admin, nonce, repN, posts.length, users.length]);

  if (!admin) return null;

  const retry = () => { setErr(null); setM(null); setNonce(n => n + 1); };
  const countBy = (id: string) => posts.filter(p => p.uid === id).length;
  const recent = [...posts].sort((a, b) => b.created - a.created);

  const kpis: { l: string; n: number; d?: string; ic: string }[] = m ? [
    { l: "Usuarios", n: m.users, d: `+${m.newUsers} esta semana`, ic: "users" },
    { l: "Publicaciones", n: m.posts, d: `+${m.newPosts} esta semana`, ic: "image" },
    { l: "Activos esta semana", n: m.activeWeek, d: "con posts, Respect o comentarios", ic: "user" },
    { l: "Respect total", n: m.respects, ic: "spark" },
    { l: "Interacciones por post", n: m.posts ? Math.round((m.respects + m.comments) / m.posts) : 0, d: `${m.comments} comentarios`, ic: "msg" },
  ] : [];

  const needStats = tab === "sales" || tab === "com";
  return (
    <section className="dash">
      <div className="dhead">
        <div>
          <SplitText as="h1" text="Dashboard" />
        </div>
        <span className="live mono"><i className="dot" />En vivo</span>
      </div>

      {/* Pestañas: Resumen (lo diario) · Ventas · Comunidad · Gestión (borrar usuarios y publicaciones) */}
      <div className="gtabs dtabs" role="tablist">
        {TABS.map(([k, l]) => {
          const n = k === "rep" ? (reps ?? []).filter(r => r.status === "open").length : 0;
          return <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : undefined} onClick={() => setTab(k)}>{l}{n > 0 && <b className="tabn">{n}</b>}</button>;
        })}
      </div>

      {tab === "rep" && (repErr ? <section className="card dash-err" role="alert"><p className="err">{repErr}</p></section>
        : <ReportsTab list={reps} reload={() => setRepN(n => n + 1)} />)}

      {tab !== "admin" && tab !== "rep" && err && !m ? (
        <section className="card dash-err" role="alert">
          <p className="err">No se pudieron cargar las métricas: {err}</p>
          <button className="btn ghost sm" onClick={retry}>Reintentar</button>
        </section>
      ) : tab !== "admin" && tab !== "rep" && !m ? <MetricsSkeleton /> : null}

      {tab === "res" && m && (
        <>
          <div className="kpis">
            {kpis.map(k => (
              <div className="card kpi" key={k.l}>
                <span className="kic"><Icon n={k.ic} /></span>
                <b><Odometer value={k.n} /></b>
                <span className="kl">{k.l}</span>
                {k.d && <span className="kd mono">{k.d}</span>}
              </div>
            ))}
          </div>
          <UsagePanel />
          <section className="card">
            <div className="chead"><h3>Actividad</h3><span className="mono mu">Últimos {m.activity.length} días</span></div>
            <Activity days={m.activity} />
          </section>
        </>
      )}

      {needStats && m && (stErr ? (
        <section className="card dash-err" role="alert"><p className="err">{stErr}</p><button className="btn ghost sm" onClick={retry}>Reintentar</button></section>
      ) : !st ? <i className="sk h320 w100p" /> : tab === "sales" ? <SalesTab s={st} /> : <CommunityTab s={st} m={m} />)}

      {tab === "rate" && <RatingsTab />}
      {tab === "speed" && <VitalsTab />}
      {tab === "trash" && <TrashTab />}

      {tab === "admin" && (
        <>
          <section className="card">
            <div className="chead"><h3>Usuarios</h3>
              <label className="search mini"><Icon n="search" /><input type="search" value={qu} onChange={e => setQu(e.target.value)} placeholder="Buscar nombre o @usuario" aria-label="Buscar usuarios" /></label>
            </div>
            <div className="tblwrap">
              <table>
                <thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Pubs</th><th>Alta</th><th></th></tr></thead>
                <tbody>
                  {users.filter(u => !qu || flat(`${u.name} ${u.handle}`).includes(flat(qu.replace(/^@/, "")))).map(u => (
                    <tr key={u.id}>
                      <td><span className="cell-user"><Avatar name={u.name} src={u.avatar} />{u.name}</span></td>
                      <td><Link className="link" href={`/u/${u.handle}`}>@{u.handle}</Link></td>
                      <td><span className={`tag${u.role === "admin" ? " org" : ""}`}>{u.role === "admin" ? "Admin" : "Usuario"}</span></td>
                      <td>{countBy(u.id)}</td>
                      <td className="mu">{u.created ? ago(u.created) : "—"}</td>
                      <td>{u.role !== "admin" && <Danger label="Suspender" onRun={() => deleteUser(u.id)} />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <div className="chead"><h3>Publicaciones</h3>
              <label className="search mini"><Icon n="search" /><input type="search" value={qp} onChange={e => setQp(e.target.value)} placeholder="Buscar título, autor o categoría" aria-label="Buscar publicaciones" /></label>
            </div>
            <div className="tblwrap">
              <table>
                <thead><tr><th>Título</th><th>Autor</th><th>Categoría</th><th>Venta</th><th>Respect</th><th>Fecha</th><th></th></tr></thead>
                <tbody>
                  {recent.filter(p => !qp || flat(`${p.ti} ${p.a} ${p.u} ${catLabel(p.c)} ${p.sc} ${p.brand ?? ""}`).includes(flat(qp))).map(p => (
                    <tr key={p.id}>
                      <td><Link className="link" href={`/p/${p.id}`}>{p.ti}</Link></td><td>{p.a}</td><td>{catLabel(p.c)} · {p.sc}</td>
                      <td className="mu">{p.sold ? `Vendida${p.soldPrice != null ? ` · ${bs(p.soldPrice)}` : ""}` : p.sale ? "En venta" : "—"}</td>
                      <td>{p.r}</td><td className="mu">{ago(p.created)}</td>
                      <td><Danger label="Eliminar" onRun={() => deletePost(p.id)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </section>
  );
}
