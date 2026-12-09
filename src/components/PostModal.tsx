"use client";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { Icon } from "./ui";
import { IMAGE_ACCEPT, imageErrorMsg, isImageFile, resizeImage } from "@/lib/image";

const CHANNELS = ["r/HotWheels", "r/Customs", "r/LEGO", "r/JDM"];
const SERIES = ["Diecast / 1:64", "Diecast / 1:43", "LEGO Icons / 1:16", "LEGO Technic", "Otro"];
const hue = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);

export function PostModal() {
  const { postOpen, setPostOpen, addPost } = useAuth();
  const { say } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const [ti, setTi] = useState("");
  const [d, setD] = useState("");
  const [c, setC] = useState(CHANNELS[0]);
  const [sc, setSc] = useState(SERIES[0]);
  const [tags, setTags] = useState("");
  const [file, setFile] = useState<Blob | undefined>();
  // Vista previa local de la foto ya reducida; la URL se libera al cambiarla o cerrar
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : undefined), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (postOpen && !dlg.open) dlg.showModal();
    if (!postOpen && dlg.open) dlg.close();
  }, [postOpen]);

  const pickFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = ""; // permite volver a elegir el mismo archivo
    if (!f) return;
    if (!isImageFile(f)) { setErr("El archivo debe ser una imagen (JPG, PNG, WebP o GIF)."); return; }
    setBusy(true);
    setErr(null);
    try { setFile(await resizeImage(f)); } catch (x) { setErr(imageErrorMsg(x)); }
    setBusy(false);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (ti.trim().length < 3) { setErr("Escribe un título de al menos 3 caracteres."); return; }
    const tg = tags.split(",").map(t => t.replace(/^#/, "").trim()).filter(Boolean).slice(0, 4);
    setBusy(true);
    const res = await addPost({ ti: ti.trim(), d: d.trim(), c, sc, tags: tg.length ? tg : ["Hallazgo"], h: hue(ti), img: ti.trim() }, file);
    setBusy(false);
    if (res) { setErr(res); return; }
    say("Publicación subida.");
    setTi(""); setD(""); setTags(""); setFile(undefined); setErr(null);
    setPostOpen(false);
  };

  return (
    <dialog ref={ref} className="postdlg" aria-labelledby="np-t" onClose={() => setPostOpen(false)}>
      <form method="dialog" className="mrail">
        <span className="mono grn">Nuevo hallazgo / Unit 01</span>
        <button className="icon-btn" aria-label="Cerrar"><Icon n="x" /></button>
      </form>
      <h2 id="np-t">Comparte tu hallazgo</h2>

      <form className="pform" onSubmit={submit} noValidate>
        <label className="field">Título
          <input value={ti} maxLength={60} onChange={e => setTi(e.target.value)} placeholder="Midnight Purple. Ahora en 1:64." />
        </label>
        <label className="field">Descripción
          <textarea value={d} maxLength={280} onChange={e => setD(e.target.value)} placeholder="Cuéntanos la historia de la pieza." />
        </label>
        <div className="row2">
          <label className="field">Canal
            <select value={c} onChange={e => setC(e.target.value)}>{CHANNELS.map(x => <option key={x}>{x}</option>)}</select>
          </label>
          <label className="field">Serie / escala
            <select value={sc} onChange={e => setSc(e.target.value)}>{SERIES.map(x => <option key={x}>{x}</option>)}</select>
          </label>
        </div>
        <label className="field">Etiquetas (separadas por coma)
          <input value={tags} onChange={e => setTags(e.target.value)} placeholder="Custom, JDM, Hot Wheels" />
        </label>
        <label className="drop">
          {preview
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={preview} alt="Vista previa de tu foto" />
            : <span>{busy ? "Procesando foto…" : <>Toca para elegir una foto (opcional)<small>JPG, PNG, WebP o GIF animado · máx. 5 MB</small></>}</span>}
          <input type="file" accept={IMAGE_ACCEPT} onChange={pickFile} />
        </label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Publicando…" : "Publicar"}</button>
      </form>
    </dialog>
  );
}
