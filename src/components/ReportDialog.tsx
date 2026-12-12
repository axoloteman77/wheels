"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { useApp } from "@/context/AppContext";
import { REPORT_REASONS, reportContent, type ReportReason } from "@/lib/store";
import { Icon } from "./ui";

/* Denunciar una publicación o un usuario: motivo + detalle opcional. Solo lo ve el admin. */
export function ReportDialog({ target, what, onClose }: { target: { postId?: string; userId?: string }; what: string; onClose: () => void }) {
  const { user } = useAuth();
  const { say } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || busy) return;
    if (!reason) { setErr("Elige un motivo."); return; }
    setBusy(true); setErr(null);
    const res = await reportContent(user.id, target, reason, details);
    setBusy(false);
    if (res) { setErr(res); return; }
    say("Gracias. Lo vamos a revisar.");
    onClose();
  };

  return (
    <dialog ref={ref} className="postdlg" aria-labelledby="rp-t" onClose={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form method="dialog" className="mrail">
        <h2 id="rp-t">Denunciar {what}</h2>
        <button className="icon-btn" aria-label="Cerrar"><Icon n="x" /></button>
      </form>
      <form className="pform" onSubmit={send} noValidate>
        <fieldset className="field reasons">
          <legend>Motivo</legend>
          {REPORT_REASONS.map(r => (
            <label key={r.id} className="switch"><input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} /><span>{r.label}</span></label>
          ))}
        </fieldset>
        <label className="field">Detalle
          <textarea value={details} maxLength={500} onChange={e => setDetails(e.target.value)} placeholder="Opcional: cuéntanos qué pasó" />
        </label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Enviando…" : "Enviar denuncia"}</button>
        <p className="mu note-sm">Solo el equipo de CollectorHub ve las denuncias.</p>
      </form>
    </dialog>
  );
}
