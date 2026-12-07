"use client";
import { useEffect, useRef } from "react";

/* Rueda decorativa de fondo que gira con el scroll. */
export function ScrollWheel() {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const tick = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (ref.current) ref.current.style.transform = `rotate(${window.scrollY * 0.18}deg)`;
      });
    };
    addEventListener("scroll", tick, { passive: true });
    tick();
    return () => { removeEventListener("scroll", tick); cancelAnimationFrame(raf); };
  }, []);
  return <svg ref={ref} className="bgwheel" aria-hidden="true"><use href="#wheel" /></svg>;
}
