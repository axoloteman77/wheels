"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { useApp } from "@/context/AppContext";
import { rateSite } from "@/lib/store";
import { Icon } from "./ui";

/* Calificar CollectorHub (1 a 5 estrellas) sin necesidad de cuenta. La base deja una calificación por persona;
   en este navegador se recuerda lo que pusiste para mostrarlo y poder cambiarlo. */

const KEY = "ch_rated";
const WORDS = ["", "Mala", "Regular", "Buena", "Muy buena", "Excelente"];

export const Star = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={`star${on ? " on" : ""}`}><path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" /></svg>
);

type Saved = { name: string; stars: number; comment: string };
const readSaved = (): Saved | null => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };

/* Fila de 5 estrellas elegibles (radio buttons: se usan con teclado y lector de pantalla) */
function Stars({ value, onPick, name }: { value: number; onPick: (n: number) => void; name: string }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="stars" role="radiogroup" aria-label="Estrellas" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map(n => (
        <label key={n} onMouseEnter={() => setHover(n)} title={WORDS[n]}>
          <input type="radio" name={name} value={n} checked={value === n} onChange={() => onPick(n)} aria-label={`${n} de 5 · ${WORDS[n]}`} />
          <Star on={n <= shown} />
        </label>
      ))}
    </div>
  );
}

function RateDialog({ first, onClose, onDone }: { first: number; onClose: () => void; onDone: (s: Saved) => void }) {
  const { user } = useAuth();
  const { say } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const prev = readSaved();
  const [name, setName] = useState(prev?.name ?? user?.name ?? "");
  const [stars, setStars] = useState(first || prev?.stars || 0);
  const [comment, setComment] = useState(prev?.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (name.trim().length < 2) { setErr("Escribe tu nombre."); return; }
    if (!stars) { setErr("Elige cuántas estrellas."); return; }
    setBusy(true); setErr(null);
    const r = await rateSite(name.trim(), stars, comment.trim());
    setBusy(false);
    if (r.err) { setErr(r.err); return; }
    const s = { name: name.trim(), stars, comment: comment.trim() };
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
    say(r.updated ? "Listo, actualizamos tu calificación." : "¡Gracias por calificarnos!");
    onDone(s);
  };

  return (
    <dialog ref={ref} className="postdlg" aria-labelledby="rt-t" onClose={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form method="dialog" className="mrail">
        <h2 id="rt-t">Califica CollectorHub</h2>
        <button className="icon-btn" aria-label="Cerrar"><Icon n="x" /></button>
      </form>
      <form className="pform" onSubmit={send} noValidate>
        <div className="field">
          <span>¿Qué te parece la página?</span>
          <Stars value={stars} onPick={setStars} name="rate-dlg" />
          <span className="mu rword" aria-live="polite">{WORDS[stars] || " "}</span>
        </div>
        <label className="field">Tu nombre
          <input value={name} maxLength={40} onChange={e => setName(e.target.value)} autoComplete="name" required />
        </label>
        <label className="field">Comentario
          <textarea value={comment} maxLength={280} onChange={e => setComment(e.target.value)} placeholder="Opcional: qué te gusta o qué mejorarías" />
        </label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Enviando…" : prev ? "Actualizar calificación" : "Enviar"}</button>
        <p className="mu note-sm">No necesitas cuenta. Una calificación por persona: si vuelves a calificar, se cambia la anterior.</p>
      </form>
    </dialog>
  );
}

/* Tarjeta al final del Inicio (celular y compu) */
export function RateCard() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [open, setOpen] = useState(0); // 0 = cerrado; 1..5 = abrir con esas estrellas; -1 = abrir sin elegir
  useEffect(() => { setSaved(readSaved()); }, []); // eslint-disable-line react-hooks/set-state-in-effect -- localStorage solo existe en el navegador
  return (
    <section className="card ratecard" aria-label="Califica la página">
      {saved ? (
        <>
          <div><strong>¡Gracias, {saved.name.split(" ")[0]}!</strong><span className="mu"> Le diste {saved.stars} de 5.</span></div>
          <button className="btn ghost sm" onClick={() => setOpen(-1)}>Cambiar</button>
        </>
      ) : (
        <>
          <div><strong>¿Qué te parece CollectorHub?</strong><span className="mu"> Tu opinión nos ayuda a mejorar.</span></div>
          <Stars value={0} onPick={n => setOpen(n)} name="rate-card" />
        </>
      )}
      {open !== 0 && <RateDialog first={open > 0 ? open : 0} onClose={() => setOpen(0)} onDone={s => { setSaved(s); setOpen(0); }} />}
    </section>
  );
}

/* Enlace del footer */
export function RateLink() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="flink" onClick={() => setOpen(true)}>Califica la página</button>
      {open && <RateDialog first={0} onClose={() => setOpen(false)} onDone={() => setOpen(false)} />}
    </>
  );
}
