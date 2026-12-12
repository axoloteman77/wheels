"use client";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { Icon } from "./ui";
import { Cropper } from "./Cropper";
import { IMAGE_ACCEPT, isImageFile } from "@/lib/image";
import type { PostRec } from "@/lib/store";
import { BRANDS, CATS, cat } from "@/lib/categories";

const hue = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const ASPECTS = [{ label: "4:3", r: 4 / 3 }, { label: "Cuadrada", r: 1 }, { label: "Original", r: 0 }];

/* Publicar o editar un hallazgo (postOpen = true para uno nuevo, o la publicación a editar) */
export function PostModal() {
  const { postOpen, setPostOpen } = useAuth();
  const ref = useRef<HTMLDialogElement>(null);
  const editing = typeof postOpen === "object" ? postOpen : null;

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (postOpen && !dlg.open) dlg.showModal();
    if (!postOpen && dlg.open) dlg.close();
  }, [postOpen]);

  return (
    <dialog ref={ref} className="postdlg" aria-labelledby="np-t" onClose={() => setPostOpen(false)}>
      <form method="dialog" className="mrail">
        <h2 id="np-t">{editing ? "Editar publicación" : "Nuevo hallazgo"}</h2>
        <button className="icon-btn" aria-label="Cerrar"><Icon n="x" /></button>
      </form>
      {/* key: al editar otra publicación el formulario arranca de cero; el borrador de una nueva se conserva */}
      <PostForm key={editing?.id ?? "new"} editing={editing} />
    </dialog>
  );
}

function PostForm({ editing }: { editing: PostRec | null }) {
  const { setPostOpen, addPost, editPost } = useAuth();
  const { say } = useApp();
  const [ti, setTi] = useState(editing?.ti ?? "");
  const [d, setD] = useState(editing?.d ?? "");
  const [c, setC] = useState(cat(editing?.c ?? "") ? editing!.c : CATS[0].id);
  const [sc, setSc] = useState(editing?.sc ?? CATS[0].subs[0]);
  const [brand, setBrand] = useState(editing?.brand ?? "");
  const subs = cat(c)?.subs ?? [];
  // Al cambiar de categoría, la subcategoría pasa a la primera de esa categoría
  const pickCat = (v: string) => { setC(v); setSc(cat(v)?.subs[0] ?? "Otro"); if (v !== "autos") setBrand(""); };
  const [tags, setTags] = useState(editing?.tags.join(", ") ?? "");
  const [sale, setSale] = useState(editing?.sale ?? false);
  const [price, setPrice] = useState(editing?.price != null ? String(editing.price) : "");
  const [sold, setSold] = useState(editing?.sold ?? false);
  const [file, setFile] = useState<Blob | undefined>();
  const [crop, setCrop] = useState<File | null>(null);
  // Vista previa local de la foto ya recortada; la URL se libera al cambiarla o cerrar
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : undefined), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = ""; // permite volver a elegir el mismo archivo
    if (!f) return;
    if (!isImageFile(f)) { setErr("El archivo debe ser una imagen (JPG, PNG o WebP)."); return; }
    setErr(null);
    setCrop(f); // todas pasan por el recortador y se guardan como JPG (un GIF queda en su primer cuadro)
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (ti.trim().length < 3) { setErr("Escribe un título de al menos 3 caracteres."); return; }
    const p = price.trim().replace(",", ".");
    const amount = p ? Number(p) : null;
    if (sale && amount !== null && !(amount >= 0 && amount < 1e8)) { setErr("Escribe un precio válido (solo números)."); return; }
    const tg = [...new Set(tags.split(",").map(t => t.replace(/^#/, "").trim()).filter(Boolean))].slice(0, 3);
    const b = c === "autos" && brand ? brand : null;
    setBusy(true);
    const res = editing
      ? await editPost(editing.id, { ti: ti.trim(), d: d.trim(), c, sc, tags: tg, brand: b, sale, price: sale ? amount : null, sold: sale && sold }, file)
      : await addPost({ ti: ti.trim(), d: d.trim(), c, sc, tags: tg, brand: b, h: hue(ti), img: ti.trim(), sale, price: sale ? amount : null }, file);
    setBusy(false);
    if (res) { setErr(res); return; }
    say(editing ? "Cambios guardados." : "Publicación subida.");
    if (!editing) { setTi(""); setD(""); setTags(""); setSale(false); setPrice(""); }
    setFile(undefined); setErr(null);
    setPostOpen(false);
  };

  const shown = preview ?? editing?.photo;

  if (crop) return (
    <Cropper file={crop} aspects={ASPECTS} out={1280} onCancel={() => setCrop(null)}
      onDone={b => { setFile(b); setCrop(null); }} />
  );

  return (
    <form className="pform" onSubmit={submit} noValidate>
      <label className="drop">
        {shown
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={shown} alt="Vista previa de tu foto" />
          : <span>Agregar foto<small>JPG, PNG o WebP</small></span>}
        <input type="file" accept={IMAGE_ACCEPT} onChange={pickFile} aria-label={shown ? "Cambiar foto" : "Agregar foto"} />
      </label>
      <label className="field">Título
        <input value={ti} maxLength={60} onChange={e => setTi(e.target.value)} placeholder="Nissan Skyline 1:64" />
      </label>
      <label className="field">Descripción
        <textarea value={d} maxLength={280} onChange={e => setD(e.target.value)} placeholder="Opcional" />
      </label>
      <div className="row2">
        <label className="field">Categoría
          <select value={c} onChange={e => pickCat(e.target.value)}>{CATS.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
        </label>
        <label className="field">{c === "autos" ? "Escala" : "Tipo"}
          <select value={sc} onChange={e => setSc(e.target.value)}>
            {(subs.includes(sc) ? subs : [sc, ...subs]).map(x => <option key={x}>{x}</option>)}
          </select>
        </label>
      </div>
      {c === "autos" && (
        <label className="field">Marca
          <select value={brand} onChange={e => setBrand(e.target.value)}>
            <option value="">Sin marca</option>{BRANDS.map(x => <option key={x}>{x}</option>)}
          </select>
        </label>
      )}
      <label className="field">Etiquetas
        <input value={tags} onChange={e => setTags(e.target.value)} placeholder="Opcional: Custom, JDM (máx. 3)" />
      </label>
      <div className="salebox">
        <label className="switch"><input type="checkbox" checked={sale} onChange={e => setSale(e.target.checked)} /><span>La vendo</span></label>
        {sale && (
          <label className="field price">Precio (Bs)
            <input inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} placeholder="Opcional" />
          </label>
        )}
        {sale && editing && (
          <label className="switch"><input type="checkbox" checked={sold} onChange={e => setSold(e.target.checked)} /><span>Ya se vendió</span></label>
        )}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn primary" type="submit" disabled={busy} aria-busy={busy}>
        {busy ? (editing ? "Guardando…" : "Publicando…") : editing ? "Guardar cambios" : "Publicar"}
      </button>
    </form>
  );
}
