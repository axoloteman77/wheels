"use client";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { Post } from "./Vault";
import { Icon, Photo } from "./ui";

export default function PostDetail({ id }: { id: string }) {
  const { posts } = useAuth();
  const p = posts.find(x => x.id === id);

  if (!p) return (
    <section className="detail">
      <div className="empty">
        <p>Esta publicación ya no existe o fue eliminada.</p>
        <Link className="link" href="/">Volver al Vault<Icon n="right" /></Link>
      </div>
    </section>
  );

  const more = posts.filter(x => x.u === p.u && x.id !== p.id).slice(0, 3);
  const handle = p.u.replace(/^@/, "");

  return (
    <section className="detail">
      <Link className="back link" href="/"><Icon n="left" />Volver al Vault</Link>
      <div className="dgrid">
        <Post p={p} full />
        <aside className="dside">
          <section className="card">
            <p className="mono">Sobre la pieza</p>
            {p.d ? <p className="desc">{p.d}</p> : <p className="mu">El autor no agregó descripción.</p>}
            <dl className="facts">
              <div><dt>Canal</dt><dd>{p.c}</dd></div>
              <div><dt>Serie / escala</dt><dd>{p.sc}</dd></div>
              <div><dt>Respect</dt><dd className="grn">{p.r}</dd></div>
            </dl>
          </section>
          <section className="card" id="comentarios">
            <h3>Comentarios · {p.m}</h3>
            <p className="mu">Los comentarios se podrán leer y escribir cuando conectemos la base de datos.</p>
          </section>
          {more.length > 0 && (
            <section className="card">
              <div className="chead"><h3>Más de {p.a.split(" ")[0]}</h3><Link className="link" href={`/u/${handle}`}>Ver perfil</Link></div>
              <div className="minis">
                {more.map(x => (
                  <Link key={x.id} href={`/p/${x.id}`} className="mini">
                    <Photo name={x.img} h={x.h} src={x.photo} />
                    <span>{x.ti}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </section>
  );
}
