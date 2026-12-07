"use client";
import { useRef, type PointerEvent, type ReactNode } from "react";

/* Envuelve un botón: se acerca al cursor. Solo con mouse y sin "reducir movimiento". */
export function Magnetic({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const kid = () => ref.current?.firstElementChild as HTMLElement | null;

  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current, k = kid();
    if (!el || !k) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - (r.left + r.width / 2)) * 0.35;
    const y = (e.clientY - (r.top + r.height / 2)) * 0.35;
    k.style.transform = `translate(${x}px, ${y}px)`;
  };
  const leave = () => { const k = kid(); if (k) k.style.transform = ""; };

  return <span ref={ref} className="mag" onPointerMove={move} onPointerLeave={leave}>{children}</span>;
}
