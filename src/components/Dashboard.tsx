"use client";
import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { Odometer } from "./Odometer";
import { SplitText } from "./SplitText";
import { Avatar, Icon } from "./ui";
import { ago } from "@/lib/store";

const DAY = 86400000;
const DAYS = 14;

/* Botón de dos pasos: primero "Eliminar", luego "¿Seguro?" */
function Danger({ label, onRun }: { label: string; onRun: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button className={`btn ghost sm${armed ? " danger" : ""}`} onClick={() => (armed ? onRun() : setArmed(true))} onBlur={() => setArmed(false)}>
      {armed ? "¿Seguro?" : label}
    </button>
  );
}

/* Cuenta cuántas fechas caen en cada uno de los últimos DAYS días (el último es hoy). */
function perDay(times: number[], now: number) {
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const first = start.getTime() - (DAYS - 1) * DAY;
  const out = Array.from({ length: DAYS }, (_, i) => ({ t: first + i * DAY, n: 0 }));
  for (const t of times) {
    const i = Math.floor((t - first) / DAY);
    if (i >= 0 && i < DAYS) out[i].n++;
  }
  return out;
}

const label = (t: number) => new Date(t).toLocaleDateString("es", { day: "numeric", month: "short" });

function Activity({ posts, users }: { posts: number[]; users: number[] }) {
  const [now] = useState(() => Date.now());
  const p = perDay(posts, now), u = perDay(users, now);
  const max = Math.max(1, ...p.map(d => d.n), ...u.map(d => d.n));
  return (
    <div className="chart" role="img" aria-label={`Actividad de los últimos ${DAYS} días`}>
      <div className="cols14">
        {p.map((d, i) => (
          <div className="col" key={d.t} title={`${label(d.t)}: ${d.n} publicaciones, ${u[i].n} registros`}>
            <div className="pair">
              <i className="a" style={{ height: `${(d.n / max) * 100}%` }} />
              <i className="b" style={{ height: `${(u[i].n / max) * 100}%` }} />
            </div>
            <span>{i % 2 === (DAYS - 1) % 2 ? label(d.t) : ""}</span>
          </div>
        ))}
      </div>
      <div className="legend mono"><span><i className="a" />Publicaciones</span><span><i className="b" />Registros</span></div>
    </div>
  );
}

export default function Dashboard() {
  const { user, users, posts, deletePost, deleteUser } = useAuth();
  const [now] = useState(() => Date.now());
  if (user?.role !== "admin") return null;

  const week = now - 7 * DAY;
  const respect = posts.reduce((s, p) => s + p.r, 0);
  const comments = posts.reduce((s, p) => s + p.m, 0);
  const newUsers = users.filter(u => u.created > week).length;
  const newPosts = posts.filter(p => p.created > week).length;
  const engagement = posts.length ? Math.round((respect + comments) / posts.length) : 0;

  const byChannel = Object.entries(
    posts.reduce<Record<string, number>>((m, p) => { m[p.c] = (m[p.c] || 0) + 1; return m; }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...byChannel.map(([, n]) => n));
  const countBy = (id: string) => posts.filter(p => p.uid === id).length;
  const recent = [...posts].sort((a, b) => b.created - a.created);
  const top = [...posts].sort((a, b) => b.r + b.m - (a.r + a.m)).slice(0, 5);

  const kpis: { l: string; n: number; d?: string; ic: string }[] = [
    { l: "Usuarios", n: users.length, d: `+${newUsers} esta semana`, ic: "users" },
    { l: "Publicaciones", n: posts.length, d: `+${newPosts} esta semana`, ic: "image" },
    { l: "Respect total", n: respect, ic: "spark" },
    { l: "Interacciones por post", n: engagement, d: `${comments} comentarios`, ic: "msg" },
  ];

  return (
    <section className="dash">
      <div className="dhead">
        <div>
          <p className="eyebrow">Admin / Unit 00</p>
          <SplitText as="h1" text="Dashboard" />
          <p className="mu">Resumen de la comunidad. Por ahora los datos viven en este navegador.</p>
        </div>
        <span className="live mono"><i className="dot" />En vivo</span>
      </div>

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

      <section className="card">
        <div className="chead"><h3>Actividad</h3><span className="mono mu">Últimos {DAYS} días</span></div>
        <Activity posts={posts.map(p => p.created)} users={users.filter(u => u.created > 0).map(u => u.created)} />
      </section>

      <div className="panels">
        <section className="card">
          <h3>Publicaciones por canal</h3>
          <div className="bars">
            {byChannel.length ? byChannel.map(([c, n]) => (
              <div className="bar" key={c}>
                <span>{c}</span>
                <div className="track"><i style={{ width: `${(n / max) * 100}%` }} /></div>
                <span>{n}</span>
              </div>
            )) : <p className="mu">Aún no hay publicaciones.</p>}
          </div>
        </section>

        <section className="card">
          <h3>Top publicaciones</h3>
          {top.length ? (
            <ol className="toplist">
              {top.map((p, i) => (
                <li key={p.id}>
                  <span className="rank mono">{String(i + 1).padStart(2, "0")}</span>
                  <Link href={`/p/${p.id}`}><strong>{p.ti}</strong><span className="mu">{p.a} · {p.c}</span></Link>
                  <span className="mono grn">{p.r + p.m}</span>
                </li>
              ))}
            </ol>
          ) : <p className="mu">Aún no hay publicaciones.</p>}
        </section>
      </div>

      <section className="card">
        <h3>Usuarios</h3>
        <div className="tblwrap">
          <table>
            <thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Pubs</th><th>Alta</th><th></th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td><span className="cell-user"><Avatar name={u.name} />{u.name}</span></td>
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
