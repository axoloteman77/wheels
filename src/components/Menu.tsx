"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/* Popover simple: se cierra al hacer clic fuera o con Escape. */
export function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); };
  }, [open]);
  return { open, setOpen, ref };
}

export function Menu({ trigger, label, children, align = "right" }: {
  trigger: ReactNode; label: string; children: (close: () => void) => ReactNode; align?: "left" | "right";
}) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div className="pop" ref={ref}>
      <button className={`icon-btn${open ? " on" : ""}`} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {trigger}
      </button>
      {open && <div className={`popbox menu ${align}`} role="menu">{children(() => setOpen(false))}</div>}
    </div>
  );
}
