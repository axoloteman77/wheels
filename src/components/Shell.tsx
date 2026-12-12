"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

/* Pantalla de carga: se queda mientras llegan la sesión y las primeras publicaciones (nada de esperas fijas).
   La primera vez en la pestaña dura al menos 0,4 s para que la animación no parpadee. */
export function Loader() {
  const { ready } = useAuth();
  const [min, setMin] = useState(false);
  const [late, setLate] = useState(false);
  useEffect(() => {
    const first = !sessionStorage.getItem("ch_seen");
    sessionStorage.setItem("ch_seen", "1");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = setTimeout(() => setMin(true), first && !reduce ? 400 : 0);
    const b = setTimeout(() => setLate(true), 6000); // si el servidor no responde, no tapar la app para siempre
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  const off = (ready && min) || late;
  useEffect(() => { if (off) document.documentElement.dataset.ready = "1"; }, [off]);
  return (
    <div className={`loader${off ? " off" : ""}`} aria-hidden={off}>
      <svg className="wheel big spin-loop" aria-hidden="true"><use href="#wheel" /></svg>
    </div>
  );
}

export function Toast() {
  const { toast } = useApp();
  return <div className={`toast${toast.show ? " show" : ""}`} role="status">{toast.msg}</div>;
}

/* Esqueleto mientras se lee la sesión: misma silueta que la app para que no "salte" al cargar. */
export function Skeleton() {
  return (
    <div className="skel" aria-busy="true" aria-label="Cargando">
      <div className="sk-top"><i className="sk w160" /><i className="sk w280 hide-m" /><i className="sk w120" /></div>
      <div className="sk-body">
        <i className="sk w40p h12" />
        <i className="sk w60p h40" />
        <i className="sk w100p h52" />
        <div className="sk-grid">
          {[0, 1, 2].map(i => <i key={i} className="sk h180" />)}
        </div>
        <i className="sk w100p h320" />
      </div>
    </div>
  );
}
