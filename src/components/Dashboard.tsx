"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { Odometer } from "./Odometer";
import { SplitText } from "./SplitText";
import { Avatar, Icon } from "./ui";
import { LIMITS, adminMetrics, adminUsage, ago, type Metrics, type Usage } from "@/lib/store";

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

export default function Dashboard() {
  const { user, users, posts, deletePost, deleteUser } = useAuth();
  const [m, setM] = useState<Metrics | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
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
  const maxCh = Math.max(1, ...(m?.channels ?? []).map(x => x.n));

  return (
    <section className="dash">
      <div className="dhead">
        <div>
          <SplitText as="h1" text="Dashboard" />
          <p className="mu">Resumen de la comunidad, calculado en la base de datos.</p>
        </div>
        <span className="live mono"><i className="dot" />En vivo</span>
      </div>

      {err && !m ? (
        <section className="card dash-err" role="alert">
          <p className="err">No se pudieron cargar las métricas: {err}</p>
          <button className="btn ghost sm" onClick={retry}>Reintentar</button>
        </section>
      ) : !m ? <MetricsSkeleton /> : (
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

          <div className="panels">
            <section className="card">
              <h3>Publicaciones por canal</h3>
              <div className="bars">
                {m.channels.length ? m.channels.map(({ c, n }) => (
                  <div className="bar" key={c}>
                    <span>{c}</span>
                    <div className="track"><i style={{ width: `${(n / maxCh) * 100}%` }} /></div>
                    <span>{n}</span>
                  </div>
                )) : <p className="mu">Aún no hay publicaciones.</p>}
              </div>
            </section>

            <section className="card">
              <h3>Top publicaciones</h3>
              {m.top.length ? (
                <ol className="toplist">
                  {m.top.map((p, i) => (
                    <li key={p.id}>
                      <span className="rank mono">{String(i + 1).padStart(2, "0")}</span>
                      <Link href={`/p/${p.id}`}><strong>{p.ti}</strong><span className="mu">{p.a} · {p.c}</span></Link>
                      <span className="mono grn">{p.score}</span>
                    </li>
                  ))}
                </ol>
              ) : <p className="mu">Aún no hay publicaciones.</p>}
            </section>
          </div>
        </>
      )}

      <section className="card">
        <h3>Usuarios</h3>
        <div className="tblwrap">
          <table>
            <thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Pubs</th><th>Alta</th><th></th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td><span className="cell-user"><Avatar name={u.name} src={u.avatar} />{u.name}</span></td>
                  <td><Link className="link" href={`/u/${u.handle}`}>@{u.handle}</Link></td>
                  <td><span className={`tag${u.role === "admin" ? " org" : ""}`}>{u.role === "admin" ? "Admin" : "Usuario"}</span></td>
                  <td>{countBy(u.id)}</td>
                  <td className="mu">{u.created ? ago(u.created) : "—"}</td>
                  <td>{u.role !== "admin" && <Danger label="Eliminar" onRun={() => deleteUser(u.id)} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h3>Publicaciones</h3>
        <div className="tblwrap">
          <table>
            <thead><tr><th>Título</th><th>Autor</th><th>Canal</th><th>Respect</th><th>Fecha</th><th></th></tr></thead>
            <tbody>
              {recent.map(p => (
                <tr key={p.id}>
                  <td><Link className="link" href={`/p/${p.id}`}>{p.ti}</Link></td><td>{p.a}</td><td>{p.c}</td><td>{p.r}</td><td className="mu">{ago(p.created)}</td>
                  <td><Danger label="Eliminar" onRun={() => deletePost(p.id)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
