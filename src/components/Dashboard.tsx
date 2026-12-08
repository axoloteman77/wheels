"use client";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Odometer } from "./Odometer";
import { SplitText } from "./SplitText";
import { ago } from "@/lib/store";

/* Botón de dos pasos: primero "Eliminar", luego "¿Seguro?" */
function Danger({ label, onRun }: { label: string; onRun: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button className={`btn ghost sm${armed ? " danger" : ""}`} onClick={() => (armed ? onRun() : setArmed(true))} onBlur={() => setArmed(false)}>
      {armed ? "¿Seguro?" : label}
    </button>
  );
}

export default function Dashboard() {
  const { user, users, posts, deletePost, deleteUser } = useAuth();
  if (user?.role !== "admin") return null;

  const respect = posts.reduce((s, p) => s + p.r, 0);
  const comments = posts.reduce((s, p) => s + p.m, 0);
  const byChannel = Object.entries(
    posts.reduce<Record<string, number>>((m, p) => { m[p.c] = (m[p.c] || 0) + 1; return m; }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...byChannel.map(([, n]) => n));
  const countBy = (id: string) => posts.filter(p => p.uid === id).length;
  const recent = [...posts].sort((a, b) => b.created - a.created);

  const kpis: [string, number][] = [["Usuarios", users.length], ["Publicaciones", posts.length], ["Respect total", respect], ["Comentarios", comments]];

  return (
    <section className="dash">
      <p className="eyebrow">Admin / Unit 00</p>
      <SplitText as="h1" text="Dashboard" />
      <p className="mu">Resumen de la comunidad. Todo se guarda en este navegador.</p>

      <div className="kpis">
        {kpis.map(([l, n]) => (
          <div className="card kpi" key={l}><b><Odometer value={n} /></b><span>{l}</span></div>
        ))}
      </div>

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
          <h3>Usuarios</h3>
          <div className="tblwrap">
            <table>
              <thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Pubs</th><th></th></tr></thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td>{u.name}</td><td>@{u.handle}</td>
                    <td><span className={`tag${u.role === "admin" ? " org" : ""}`}>{u.role === "admin" ? "Admin" : "Usuario"}</span></td>
                    <td>{countBy(u.id)}</td>
                    <td>{u.role !== "admin" && <Danger label="Eliminar" onRun={() => deleteUser(u.id)} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="card">
        <h3>Publicaciones</h3>
        <div className="tblwrap">
          <table>
            <thead><tr><th>Título</th><th>Autor</th><th>Canal</th><th>Respect</th><th>Fecha</th><th></th></tr></thead>
            <tbody>
              {recent.map(p => (
                <tr key={p.id}>
                  <td>{p.ti}</td><td>{p.a}</td><td>{p.c}</td><td>{p.r}</td><td>{ago(p.created)}</td>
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
