"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { Icon } from "./ui";

/* "Volver": si llegaste navegando dentro de la app, hace lo mismo que el botón atrás del navegador
   (vuelves al mismo lugar del feed o perfil). Si entraste directo con un enlace compartido, va al inicio. */
export function BackLink() {
  const router = useRouter();
  const go = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey) return;
    if (sessionStorage.getItem("ch_nav") === "1" && history.length > 1) { e.preventDefault(); router.back(); }
  };
  return <Link className="back link" href="/" onClick={go}><Icon n="left" />Volver</Link>;
}
