"use client";
import { useEffect, useRef, useState, type CSSProperties, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { IMAGE_ACCEPT, isAnimated, isImageFile } from "@/lib/image";
import { Cropper } from "./Cropper";
import { PRESETS, parseTheme, themeVars, type PresetId } from "@/lib/theme";
import { Avatar, Icon } from "./ui";

/* Diálogo para editar mi perfil: foto, portada, nombre, usuario y colores.
   La paleta elegida se ve al instante en el propio diálogo. */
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
  const [bFile, setBFile] = useState<Blob | null | undefined>(undefined);
  const [bPreview, setBPreview] = useState<string | undefined>(user?.banner);
  const start = parseTheme(user?.theme);
  const [preset, setPreset] = useState<PresetId | "custom">(start.preset);
  const [main, setMain] = useState(start.main);
  const [accent, setAccent] = useState(start.accent);
  const theme = preset === "custom" ? `${main},${accent}` : preset;
  const [err, setErr] = useState<string | null>(null);
  const [crop, setCrop] = useState<{ file: File; banner: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Libera la vista previa local cuando cambia o se cierra
  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => () => { if (bPreview?.startsWith("blob:")) URL.revokeObjectURL(bPreview); }, [bPreview]);

  if (!user) return null;

  const pick = (banner: boolean) => async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!isImageFile(f)) { setErr("El archivo debe ser una imagen (JPG, PNG, WebP o GIF)."); return; }
    setErr(null);
    if (isAnimated(f)) { // los GIF se suben tal cual (recortarlos rompería la animación)
      if (f.size > 5 * 1024 * 1024) { setErr("El GIF pesa más de 5 MB. Prueba con uno más chico."); return; }
      use(banner, f);
    } else setCrop({ file: f, banner });
  };
  const use = (banner: boolean, b: Blob) => {
    if (banner) { setBFile(b); setBPreview(URL.createObjectURL(b)); }
    else { setFile(b); setPreview(URL.createObjectURL(b)); }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const res = await saveProfile({ name, handle, avatar: file, banner: bFile, theme: theme === (user.theme ?? "eva01") ? undefined : theme });
    setBusy(false);
    if (res) { setErr(res); return; }
    say("Perfil actualizado.");
    setFile(undefined); setBFile(undefined);
    onClose();
    const h = handle.trim().toLowerCase();
    if (h !== user.handle) router.replace(`/u/${h}`);
  };

  return (
    <dialog ref={ref} className="postdlg" aria-labelledby="pe-t" onClose={onClose} style={themeVars(theme) as CSSProperties}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form method="dialog" className="mrail">
        <h2 id="pe-t">Editar perfil</h2>
        <button className="icon-btn" aria-label="Cerrar"><Icon n="x" /></button>
      </form>

      {crop && (
        <Cropper file={crop.file} round={!crop.banner} out={crop.banner ? 1500 : 320}
          aspects={crop.banner ? [{ label: "3:1", r: 3 }] : [{ label: "1:1", r: 1 }]}
          onCancel={() => setCrop(null)} onDone={b => { use(crop.banner, b); setCrop(null); }} />
      )}
      <form className="pform" onSubmit={submit} noValidate hidden={!!crop}>
        <div className="bnedit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="pcover">{bPreview && <img src={bPreview} alt="" />}</div>
          <div className="avbtns">
            <label className="btn ghost sm">
              <Icon n="image" />{bPreview ? "Cambiar portada" : "Subir portada"}
              <input type="file" accept={IMAGE_ACCEPT} onChange={pick(true)} className="sr-only" />
            </label>
            {bPreview && (
              <button type="button" className="btn ghost sm" onClick={() => { setBFile(null); setBPreview(undefined); }}>
                <Icon n="trash" />Quitar
              </button>
            )}
          </div>
        </div>
        <div className="avedit">
          <Avatar name={name || user.name} c="xl" src={preview} />
          <div className="avbtns">
            <label className="btn ghost sm">
              <Icon n="image" />{preview ? "Cambiar foto" : "Subir foto"}
              <input type="file" accept={IMAGE_ACCEPT} onChange={pick(false)} className="sr-only" />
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
          <small id="pe-h-hint" className="hint">3 a 20: letras, números, ñ, . - _</small>
        </label>
        {handle.trim().toLowerCase() !== user.handle && (
          <p className="mu note-sm">Tu enlace cambiará a /u/{handle.trim().toLowerCase() || "…"}</p>
        )}
        <fieldset className="field themes">
          <legend>Colores</legend>
          <div className="swatches" role="radiogroup" aria-label="Paleta">
            {(Object.keys(PRESETS) as PresetId[]).sort().map(id => (
              <button key={id} type="button" role="radio" aria-checked={preset === id} className={preset === id ? "on" : undefined} onClick={() => setPreset(id)}>
                <i style={{ background: `linear-gradient(135deg, ${PRESETS[id].vars["--pur"]} 50%, ${PRESETS[id].vars["--grn"]} 50%)` }} />{PRESETS[id].name}
              </button>
            ))}
            <button type="button" role="radio" aria-checked={preset === "custom"} className={preset === "custom" ? "on" : undefined} onClick={() => setPreset("custom")}>
              <i style={{ background: `linear-gradient(135deg, ${main} 50%, ${accent} 50%)` }} />Propia
            </button>
          </div>
          {preset === "custom" && (
            <div className="row2 picks">
              <label>Principal<input type="color" value={main} onChange={e => setMain(e.target.value.toLowerCase())} /></label>
              <label>Acento<input type="color" value={accent} onChange={e => setAccent(e.target.value.toLowerCase())} /></label>
            </div>
          )}
        </fieldset>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Guardando…" : "Guardar cambios"}</button>
      </form>
    </dialog>
  );
}
