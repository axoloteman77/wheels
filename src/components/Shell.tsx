"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";

export function Loader() {
  const [off, setOff] = useState(false);
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => {
      setOff(true);
      document.documentElement.dataset.ready = "1";
    }, reduce ? 0 : 700);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={`loader${off ? " off" : ""}`} aria-live="polite">
      <svg className="wheel big spin-loop" aria-hidden="true"><use href="#wheel" /></svg>
      <h2>Abriendo tu vitrina…</h2>
      <p className="mono">Pieza por pieza. Ya casi estamos.</p>
    </div>
  );
}

export function Toast() {
  const { toast } = useApp();
  return <div className={`toast${toast.show ? " show" : ""}`} role="status">{toast.msg}</div>;
}