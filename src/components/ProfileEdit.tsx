"use client";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { IMAGE_ACCEPT, imageErrorMsg, isImageFile, resizeImage } from "@/lib/image";
import { Avatar, Icon } from "./ui";

/* Diálogo para editar mi perfil: nombre, usuario y foto (avatar). */
export function ProfileEdit({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, saveProfile } = useAuth();
  const { say } = useApp();
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(user?.name ?? "");
  const [handle, setHandle] = useState(user?.handle ?? "");
  // undefined = sin cambios · Blob = foto nueva · null = quitar la foto
  const [file, setFile] = useState<Blob | null | undefined>(undefined);
  const [preview, setPreview] = useState<string | undefined>(user?.avatar);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Libera la vista previa local cuando cambia o se cierra
  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  if (!user) return null;

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!isImageFile(f)) { setErr("El archivo debe ser una imagen (JPG, PNG, WebP o GIF)."); return; }
    setErr(null);
    try {
      const b = await resizeImage(f, 256, 0.85);
      setFile(b);
      setPreview(URL.createObjectURL(b));
    } catch (x) { setErr(imageErrorMsg(x)); }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const res = await saveProfile({ name, handle, avatar: file });
    setBusy(false);
    if (res) { setErr(res); return; }
    say("Perfil actualizado.");
    setFile(undefined);
    onClose();
    const h = handle.trim().toLowerCase();
    if (h !== user.handle) router.replace(`/u/${h}`);
  };

  return (
    <dialog ref={ref} className="postdlg" aria-labelledby="pe-t" onClose={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form method="dialog" className="mrail">
        <span className="mono grn">Perfil / Unit 03</span>
        <button className="icon-btn" aria-label="Cerrar"><Icon n="x" /></button>
      </form>
      <h2 id="pe-t">Editar perfil</h2>

      <form className="pform" onSubmit={submit} noValidate>
        <div className="avedit">
          <Avatar name={name || user.name} c="xl" src={preview} />
          <div className="avbtns">
            <label className="btn ghost sm">
              <Icon n="image" />{preview ? "Cambiar foto" : "Subir foto"}
              <input type="file" accept={IMAGE_ACCEPT} onChange={pick} className="sr-only" />
            </label>
            {preview && (
              <button type="button" className="btn ghost sm" onClick={() => { setFile(null); setPreview(undefined); }}>
                <Icon n="trash" />Quitar
              </button>
            )}
          </div>
        </div>
        <label className="field">Nombre
          <input value={name} maxLength={60} onChange={e => setName(e.target.value)} autoComplete="name" />
        </label>
        <label className="field">Usuario
          <input value={handle} maxLength={20} onChange={e => setHandle(e.target.value)} autoCapitalize="none" spellCheck={false} aria-describedby="pe-h-hint" />
          <small id="pe-h-hint" className="hint">Letras, números, ñ, punto, guion o guion bajo · 3 a 20</small>
        </label>
        {handle.trim().toLowerCase() !== user.handle && (
          <p className="mu note-sm">Tu perfil pasará a estar en /u/{handle.trim().toLowerCase() || "…"}. Los enlaces viejos dejarán de funcionar.</p>
        )}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Guardando…" : "Guardar cambios"}</button>
      </form>
    </dialog>
  );
}
