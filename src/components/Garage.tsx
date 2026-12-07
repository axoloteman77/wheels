"use client";
import { useState } from "react";
import { PIECES } from "@/data/data";
import { Avatar, Icon, Photo } from "./ui";
import { useApp } from "@/context/AppContext";
import { Magnetic } from "./Magnetic";
import { Odometer } from "./Odometer";
import { SplitText } from "./SplitText";

export default function Garage() {
  const { owned, wish, setShareOpen } = useApp();
  const [tab, setTab] = useState<"own" | "wish" | "cards">("own");
  const list = PIECES.filter(p => (tab === "own" ? !p.w : tab === "wish" ? !!p.w : false));

  return (
    <section className="view garage on">
      <div className="gwrap">
        <div className="gtitle">
          <div>
            <p className="eyebrow">Archivo / Mi Garage</p>
            <SplitText as="h1" text="Mi Garage" delay={200} />
            <p className="mu">Tu colección, ordenada pieza por pieza.</p>
          </div>
          <Magnetic>
            <button className="btn primary" onClick={() => setShareOpen(true)}><Icon n="share" />Share Collection Card</button>
          </Magnetic>
        </div>

        <div className="card plate">
          <div className="who">
            <Avatar name="Alex Ríos" c="xl" />
            <div><strong className="big">Alex Ríos</strong><span className="mu">@axle.01 · CDMX, México</span></div>
          </div>
          <dl className="stats three">
            <div><dd><Odometer value={owned} /></dd><dt>Owned</dt></div>
            <div><dd><Odometer value={wish} /></dd><dt>Wishlist</dt></div>
            <div><dd className="grn">2.4k</dd><dt>Respect</dt></div>
          </dl>
        </div>

        <div className="gtabs" role="tablist">
          {([["own", "Colección"], ["wish", "Wishlist"], ["cards", "Mis cards"]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : undefined} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>

        <div className="ggrid">
          {list.length ? list.map(p => (
            <article key={p.n} className="card piece">
              <Photo name={p.n} h={p.h} />
              <div><strong>{p.n}</strong><span className="mu">{p.m}</span></div>
              <footer><span className={`tag${/Custom|MOC/.test(p.e) ? " org" : ""}`}>{p.e}</span></footer>
            </article>
          )) : <p className="empty" style={{ gridColumn: "1/-1" }}>Aún no generaste ninguna card. Usa «Share Collection Card» y aparecerá aquí.</p>}
        </div>
      </div>
    </section>
  );
}