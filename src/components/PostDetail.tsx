"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { useApp } from "@/context/AppContext";
import { addComment, ago, errMsg, listComments, removeComment, type CommentRec, type PostRec } from "@/lib/store";
import { Post } from "./Vault";
import { Offers } from "./Offers";
import { BackLink } from "./BackLink";
import { Avatar, Icon, Photo } from "./ui";
import { catLabel } from "@/lib/categories";

/* Comentarios reales (tabla comments). El contador viene de comments(count) del post. */
function Comments({ p }: { p: PostRec }) {
  const { user, bumpComments, avatarOf } = useAuth();
  const { say } = useApp();
  const [list, setList] = useState<CommentRec[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    listComments(p.id)
      .then(c => { if (live) { setList(c); setFailed(null); } })
      .catch(e => { if (live) setFailed(errMsg(e) ?? "No se pudieron cargar los comentarios."); });
    return () => { live = false; };
  }, [p.id]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || busy) return;
    const text = body.trim();
    if (!text) { setErr("Escribe algo antes de comentar."); return; }
    setBusy(true); setErr(null);
    const rec = await addComment(user.id, p.id, text);
    setBusy(false);
    if (typeof rec === "string") { setErr(rec); return; }
    setList(l => [...(l ?? []), rec]);
    bumpComments(p.id, 1);
    setBody("");
  };

  // Optimista: desaparece al instante y vuelve si el servidor dice que no
  const del = async (c: CommentRec) => {
    setList(l => l?.filter(x => x.id !== c.id) ?? l);
    bumpComments(p.id, -1);
    const e = await removeComment(c.id);
    if (e) {
      setList(l => l ? [...l, c].sort((a, b) => a.created - b.created) : l);
      bumpComments(p.id, 1);
      say(e);
    } else say("Comentario borrado.");
  };

  const admin = user?.role === "admin";

  return (
    <section className="card" id="comentarios" aria-busy={list === null && !failed}>
      <h3>Comentarios · {p.m}</h3>
      {failed ? <p className="err" role="alert">{failed}</p>
        : list === null ? <div className="minis" aria-label="Cargando comentarios"><span className="sk h40 w100p" /><span className="sk h40 w60p" /></div>
        : list.length === 0 ? <p className="mu">Sin comentarios todavía.</p>
        : (
          <ul className="toplist cmts">
            {list.map(c => (
              <li key={c.id}>
                <span className="cell-user"><Avatar name={c.a} src={avatarOf(c.uid)} /></span>
                <div>
                  <strong><Link href={`/u/${c.u.replace(/^@/, "")}`}>{c.a}</Link></strong>{" "}
                  <span className="mu">{ago(c.created)}</span>
                  <p>{c.body}</p>
                </div>
                {user && (c.uid === user.id || admin) ? (
                  <button className="icon-btn" onClick={() => del(c)} aria-label={`Borrar comentario de ${c.a}`} title="Borrar">
                    <Icon n="trash" />
                  </button>
                ) : <span />}
              </li>
            ))}
          </ul>
        )}
      {user ? (
        <form className="cform" onSubmit={send}>
          <label className="field">
            <textarea value={body} maxLength={1000} placeholder="Escribe un comentario…" aria-label="Escribe un comentario"
              onChange={e => { setBody(e.target.value); if (err) setErr(null); }} aria-invalid={!!err} />
          </label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn primary sm" type="submit" disabled={busy || !body.trim()} aria-busy={busy}>
            <Icon n="msg" />{busy ? "Enviando…" : "Comentar"}
          </button>
        </form>
      ) : (
        <p className="mu"><Link className="link" href={`/login?next=${encodeURIComponent(`/p/${p.id}`)}`}>Inicia sesión</Link> para comentar.</p>
      )}
    </section>
  );
}

/* initial: la publicación que manda el servidor (se ve al instante y la lee Google) */
export default function PostDetail({ id, initial }: { id: string; initial?: PostRec }) {
  const { posts, ready, allPosts } = useAuth();
  const p = posts.find(x => x.id === id) ?? (!ready || !allPosts ? initial : undefined);

  if (!p && (!ready || !allPosts)) return <section className="detail"><div className="sk h320 w100p" aria-label="Cargando" /></section>;
  if (!p) return (
    <section className="detail">
      <div className="empty">
        <p>Esta publicación ya no existe o fue eliminada.</p>
        <Link className="link" href="/">Volver al inicio<Icon n="right" /></Link>
      </div>
    </section>
  );

  const more = posts.filter(x => x.u === p.u && x.id !== p.id).slice(0, 3);
  const handle = p.u.replace(/^@/, "");

  return (
    <section className="detail">
      <BackLink />
      <div className="dgrid">
        <Post p={p} full />
        <aside className="dside">
          <section className="card">
                        {p.d && <p className="desc">{p.d}</p>}
            <dl className="facts">
              <div><dt>Categoría</dt><dd>{catLabel(p.c)}</dd></div>
              <div><dt>{p.c === "autos" ? "Escala" : "Tipo"}</dt><dd>{p.sc}</dd></div>
              {p.brand && <div><dt>Marca</dt><dd>{p.brand}</dd></div>}
              <div><dt>Respect</dt><dd className="grn">{p.r}</dd></div>
            </dl>
          </section>
          <Offers p={p} />
          <Comments p={p} />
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
