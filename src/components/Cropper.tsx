"use client";
import { useEffect, useRef, useState, type PointerEvent as RPE } from "react";
import { cropToBlob, imageErrorMsg, loadForCrop } from "@/lib/image";
import { Icon } from "./ui";

/* Encuadrar una foto: se arrastra para moverla y se acerca con la barra, la rueda o pellizcando.
   aspects: proporciones a elegir (ancho/alto). 0 = la original de la foto. round = vista en círculo (avatar). */
export type Aspect = { label: string; r: number };

export function Cropper({ file, aspects, round = false, out, onDone, onCancel }: {
  file: File; aspects: Aspect[]; round?: boolean; out: number;
  onDone: (b: Blob) => void; onCancel: () => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ai, setAi] = useState(0);
  const [z, setZ] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 }); // desplazamiento desde el centro, en px de la vista
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const [fw, setFw] = useState(0);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);

  useEffect(() => {
    let live = true;
    let url = "";
    loadForCrop(file).then(i => { url = i.src; if (live) setImg(i); else URL.revokeObjectURL(url); }, e => { if (live) setErr(imageErrorMsg(e)); });
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [file]);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFw(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [img]);

  const iw = img?.naturalWidth ?? 1, ih = img?.naturalHeight ?? 1;
  const r = aspects[ai].r || iw / ih;
  const fh = fw / r;
  const s0 = Math.max(fw / iw, fh / ih); // escala para cubrir el marco
  const s = s0 * z;
  // Límites para que la foto siempre cubra el marco
  const mx = Math.max(0, (iw * s - fw) / 2), my = Math.max(0, (ih * s - fh) / 2);
  const clamp = (o: { x: number; y: number }) => ({ x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) });
  const o = clamp(off);

  const down = (e: RPE) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const move = (e: RPE) => {
    const prev = pts.current.get(e.pointerId);
    if (!prev) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) { // pellizcar
      const [a, b] = [...pts.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (!pinch.current) pinch.current = { d, z };
      else setZ(Math.min(4, Math.max(1, pinch.current.z * d / pinch.current.d)));
      return;
    }
    setOff(c => clamp({ x: clamp(c).x + e.clientX - prev.x, y: clamp(c).y + e.clientY - prev.y }));
  };
  const up = (e: RPE) => { pts.current.delete(e.pointerId); if (pts.current.size < 2) pinch.current = null; };

  const done = async () => {
    if (!img || busy) return;
    setBusy(true);
    try {
      // Rectángulo visible, en píxeles de la foto original
      const sw = fw / s, sh = fh / s;
      const sx = (iw - sw) / 2 - o.x / s, sy = (ih - sh) / 2 - o.y / s;
      const k = Math.min(1, out / Math.max(sw, sh));
      onDone(await cropToBlob(img, [sx, sy, sw, sh], sw * k, sh * k, 0.85));
    } catch (x) { setErr(imageErrorMsg(x)); setBusy(false); }
  };

  return (
    <div className="cropper">
      {err ? <p className="err" role="alert">{err}</p> : (
        <>
          <div ref={frame} className={`cframe${round ? " round" : ""}`} style={{ aspectRatio: String(r) }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            onWheel={e => setZ(v => Math.min(4, Math.max(1, v - e.deltaY / 400)))}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {img && fw > 0 && <img src={img.src} alt="" draggable={false} style={{
              width: iw * s, height: ih * s, transform: `translate(calc(-50% + ${o.x}px), calc(-50% + ${o.y}px))`,
            }} />}
          </div>
          <p className="mu chint">Arrastra para encuadrar</p>
          <label className="czoom"><Icon n="search" /><span className="sr-only">Zoom</span>
            <input type="range" min={1} max={4} step={0.01} value={z} onChange={e => setZ(Number(e.target.value))} />
          </label>
          {aspects.length > 1 && (
            <div className="chips" role="radiogroup" aria-label="Proporción">
              {aspects.map((a, i) => (
                <button key={a.label} type="button" role="radio" aria-checked={ai === i} className={`chip${ai === i ? " on" : ""}`}
                  onClick={() => { setAi(i); setOff({ x: 0, y: 0 }); }}>{a.label}</button>
              ))}
            </div>
          )}
        </>
      )}
      <div className="cacts">
        <button type="button" className="btn ghost" onClick={onCancel}>Cancelar</button>
        {!err && <button type="button" className="btn primary" onClick={done} disabled={!img || busy}>{busy ? "Listo…" : "Usar foto"}</button>}
      </div>
    </div>
  );
}
