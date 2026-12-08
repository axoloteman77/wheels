"use client";
import { useEffect, useRef } from "react";
import { Avatar, Icon, Photo, Wheel } from "./ui";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { Odometer } from "./Odometer";
import { Magnetic } from "./Magnetic";
import { SplitText } from "./SplitText";

export function ShareModal() {
  const { owned, wish, shareOpen, setShareOpen, say } = useApp();
  const { user } = useAuth();
  const name = user?.name ?? "Coleccionista";
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (shareOpen && !d.open) d.showModal();
    if (!shareOpen && d.open) d.close();
  }, [shareOpen]);

  const copy = () => {
    const url = `${location.origin}/garage`;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
      .then(() => say("Enlace copiado."), () => say("No se pudo copiar. Copia la dirección desde el navegador."));
  };

  return (
    <dialog ref={ref} aria-labelledby="sh-t" onClose={() => setShareOpen(false)} onClick={e => { if (e.target === e.currentTarget) setShareOpen(false); }}>
      <form method="dialog" className="mrail">
        <span className="mono grn">Card generator / Snap-in module</span>
        <button className="icon-btn" aria-label="Cerrar"><Icon n="x" /></button>
      </form>
      <SplitText key={shareOpen ? "o" : "c"} as="h2" id="sh-t" text="Tu colección merece su propia card." />
      <p className="mu">Lista para salir del garage. Comparte tus piezas, no una captura de pantalla.</p>

      <div className="stage">
        <p className="stagebar mono"><span>Your collector card</span><span>4:5 / Preview</span></p>
        <article className="blister">
          <div className="hang"><i /></div>
          <div className="mast"><strong>CollectorHub</strong><span className="mono">The collector series / EVA-01</span></div>
          <div className="cbody">
            <div className="crow">
              <Avatar name={name} />
              <div><strong>{name}</strong><span className="mono">@{user?.handle}</span></div>
              <Wheel c="sm grnw" />
            </div>
            <Photo name="Nissan Skyline GT-R R34" h={270} cls="hero"><span className="plate">Nissan Skyline GT-R R34 / Custom / 1:64</span></Photo>
            <div className="pockets"><Photo name="Porsche 911 Turbo" h={28} /><Photo name="Datsun Bluebird 510" h={350} /></div>
            <div className="cstats">
              <dl className="stats"><div><dd><Odometer value={owned} /></dd><dt>Owned</dt></div><div><dd><Odometer value={wish} /></dd><dt>Wishlist</dt></div></dl>
              <p className="mono">CH-000124<br />Est. 2021 / Vol. 01</p>
            </div>
          </div>
          <div className="cfoot"><b>{owned} piezas. Una sola obsesión.</b><span>collectorhub.club</span></div>
        </article>
      </div>

      <div className="cfg mono"><span>PNG / 1080 × 1350</span><span>Alta resolución · Sin marca de agua</span></div>
      <div className="acts">
        <button className="btn ghost" onClick={copy}><Icon n="link" />Copiar enlace</button>
        <Magnetic><button className="btn primary" onClick={() => say("La descarga en PNG se activa en la siguiente fase.")}><Icon n="down" />Descargar PNG</button></Magnetic>
      </div>
    </dialog>
  );
}
