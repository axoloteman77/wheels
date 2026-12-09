"use client";
import { useEffect, useRef, useState } from "react";
import { Avatar, Icon, Photo, Wheel } from "./ui";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { Odometer } from "./Odometer";
import { Magnetic } from "./Magnetic";
import { SplitText } from "./SplitText";

export function ShareModal() {
  const { shareOpen, setShareOpen, say } = useApp();
  const { user, owned, wish, items, posts } = useAuth();
  // Las 3 piezas más recientes de la colección (la foto sale de la pieza o de su post)
  const top = items.filter(i => i.kind === "owned").slice(0, 3)
    .map(i => ({ ...i, src: i.img || posts.find(p => p.id === i.postId)?.photo }));
  const [hero, ...pockets] = top;
  const year = user?.created ? new Date(user.created).getFullYear() : new Date().getFullYear();
  const name = user?.name ?? "Coleccionista";
  const ref = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (shareOpen && !d.open) d.showModal();
    if (!shareOpen && d.open) d.close();
  }, [shareOpen]);

  const copy = () => {
    const url = `${location.origin}/u/${user?.handle ?? ""}`;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
      .then(() => say("Enlace copiado."), () => say("No se pudo copiar. Copia la dirección desde el navegador."));
  };

  /* Exporta la card a PNG 1080×1350 (4:5). Se captura al tamaño en pantalla y se escala con pixelRatio. */
  const download = async () => {
    const el = card.current;
    if (!el || busy) return;
    setBusy(true);
    try {
      const { toCanvas } = await import("html-to-image");
      const W = 1080, H = 1350, w = el.offsetWidth, h = Math.round(w * H / W);
      const src = await toCanvas(el, {
        width: w, height: h, pixelRatio: W / w, cacheBust: true,
        backgroundColor: getComputedStyle(el).backgroundColor,
        style: { margin: "0", boxShadow: "none" },
      });
      // Redibuja en un lienzo exacto para evitar redondeos (1079 px, etc.).
      const out = document.createElement("canvas");
      out.width = W; out.height = H;
      out.getContext("2d")!.drawImage(src, 0, 0, W, H);
      const a = document.createElement("a");
      a.download = `collectorhub-${user?.handle ?? "card"}.png`;
      a.href = out.toDataURL("image/png");
      a.click();
      say("Card descargada.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : e instanceof Event ? "no se pudo cargar un recurso (¿fuentes?)" : String(e);
      say(`No se pudo generar el PNG: ${msg}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog ref={ref} aria-labelledby="sh-t" onClose={() => setShareOpen(false)} onClick={e => { if (e.target === e.currentTarget) setShareOpen(false); }}>
      <form method="dialog" className="mrail">
        <span className="mono grn">Generador de tarjetas / Unit 02</span>
        <button className="icon-btn" aria-label="Cerrar"><Icon n="x" /></button>
      </form>
      <SplitText key={shareOpen ? "o" : "c"} as="h2" id="sh-t" text="Tu colección merece su propia tarjeta." />
      <p className="mu">Lista para salir del garage. Comparte tus piezas, no una captura de pantalla.</p>

      <div className="stage">
        <p className="stagebar mono"><span>Tu tarjeta de coleccionista</span><span>4:5 / Vista previa</span></p>
        <article className="blister" ref={card}>
          <div className="hang"><i /></div>
          <div className="mast"><strong>CollectorHub</strong><span className="mono">Serie coleccionista / EVA-01</span></div>
          <div className="cbody">
            <div className="crow">
              <Avatar name={name} src={user?.avatar} />
              <div><strong>{name}</strong><span className="mono">@{user?.handle}</span></div>
              <Wheel c="sm grnw" />
            </div>
            {hero
              ? <Photo name={hero.name} h={hero.h} src={hero.src} cls="hero"><span className="plate">{[hero.name, hero.state, hero.meta].filter(Boolean).join(" / ")}</span></Photo>
              : <Photo name="Tu primera pieza" h={270} cls="hero"><span className="plate">Marca «¿Lo tienes?» en un post para llenar tu tarjeta</span></Photo>}
            {pockets.length > 0 && <div className="pockets">{pockets.map(p => <Photo key={p.id} name={p.name} h={p.h} src={p.src} />)}</div>}
            <div className="cstats">
              <dl className="stats"><div><dd><Odometer value={owned} /></dd><dt>Tengo</dt></div><div><dd><Odometer value={wish} /></dd><dt>Busco</dt></div></dl>
              <p className="mono">@{user?.handle}<br />Desde {year} / Vol. 01</p>
            </div>
          </div>
          <div className="cfoot"><b>{owned} pieza{owned === 1 ? "" : "s"}. Una sola obsesión.</b><span>collectorhub.club</span></div>
        </article>
      </div>

      <div className="cfg mono"><span>PNG / 1080 × 1350</span><span>Alta resolución · Sin marca de agua</span></div>
      <div className="acts">
        <button className="btn ghost" onClick={copy}><Icon n="link" />Copiar enlace</button>
        <Magnetic><button className="btn primary" onClick={download} disabled={busy} aria-busy={busy}><Icon n="down" />{busy ? "Generando…" : "Descargar PNG"}</button></Magnetic>
      </div>
    </dialog>
  );
}
