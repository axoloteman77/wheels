"use client";
import { useReportWebVitals } from "next/web-vitals";

/* Mide la velocidad real de cada visita (LCP, INP, CLS) y la anota en Supabase (tabla vitals).
   Solo en producción. Se envía con keepalive para que llegue aunque el usuario cierre la pestaña.
   Las rutas se agrupan (/p/abc -> /p/[id]) para ver qué TIPO de página es lenta. */

const KEEP = new Set(["LCP", "INP", "CLS"]);

export const pageOf = (path: string) =>
  path.replace(/^\/p\/[^/]+/, "/p/[id]").replace(/^\/u\/[^/]+/, "/u/[handle]").replace(/^\/auth\/.*/, "/auth").toLowerCase().slice(0, 40) || "/";

export function WebVitals() {
  useReportWebVitals(m => {
    if (process.env.NODE_ENV !== "production" || !KEEP.has(m.name)) return;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    const row = {
      name: m.name,
      value: Math.min(60000, Math.max(0, m.value)),
      page: pageOf(location.pathname),
      device: matchMedia("(max-width: 768px), (pointer: coarse)").matches ? "mobile" : "desktop",
    };
    fetch(`${url}/rest/v1/vitals`, {
      method: "POST",
      keepalive: true,
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(row),
    }).catch(() => {});
  });
  return null;
}
