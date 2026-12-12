"use client";
import type { CSSProperties, ReactNode } from "react";

export const initials = (n: string) => n.split(" ").map(w => w[0]).join("");
export const slug = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const Icon = ({ n }: { n: string }) => (
  <svg className="ico"><use href={`#i-${n}`} /></svg>
);
export const Wheel = ({ c = "" }: { c?: string }) => (
  <svg className={`wheel ${c}`} aria-hidden="true"><use href="#wheel" /></svg>
);
/* Avatar: la rueda EVA con la foto (si hay) o las iniciales en el centro */
export const Avatar = ({ name, c = "", src }: { name: string; c?: string; src?: string }) => (
  <span className={`avatar ${c}`} aria-hidden="true">
    <Wheel />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {src && <img src={src} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = "none"; (e.currentTarget.nextElementSibling as HTMLElement | null)?.removeAttribute("hidden"); }} />}
    <b hidden={!!src}>{initials(name)}</b>
  </span>
);

/* Foto: gradiente de respaldo. Si guardas public/img/<nombre-en-minusculas>.jpg se muestra sola. */
export const Photo = ({ name, h, cls = "", src, children }: { name: string; h: number; cls?: string; src?: string; children?: ReactNode }) => (
  <div className={`photo ${cls}`} style={{ "--h": h } as CSSProperties} role="img" aria-label={name}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={src ?? `/img/${slug(name)}.jpg`} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = "none"; }} />
    {children}
  </div>
);

export function spin(el: Element | null) {
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  el.animate([{ transform: "rotate(0)" }, { transform: "rotate(360deg)" }], { duration: 650, easing: "cubic-bezier(.2,.7,.2,1)" });
}

/* Logo: insignia con un rin de 5 rayos (el "hub" de CollectorHub). Toma los colores de la paleta activa. */
export const Logo = () => (
  <span className="brand-in">
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" style={{ fill: "var(--pur)" }} />
      <circle cx="16" cy="16" r="10" style={{ fill: "none", stroke: "var(--on-pur,#fff)", strokeWidth: 2.4 }} />
      <g style={{ stroke: "var(--on-pur,#fff)", strokeWidth: 2.4, strokeLinecap: "round" }}>
        {[0, 72, 144, 216, 288].map(a => <line key={a} x1="16" y1="13" x2="16" y2="7.5" transform={`rotate(${a} 16 16)`} />)}
      </g>
      <circle cx="16" cy="16" r="3.2" style={{ fill: "var(--grn)" }} />
    </svg>
    <span>Collector<b>Hub</b></span>
  </span>
);
