"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useApp } from "@/context/AppContext";
import { createOffer, getMyPhone, listOffers, offerPhone, saveMyPhone, setOfferStatus, type OfferRec, type PostRec } from "@/lib/store";
import { normPhone } from "@/lib/validate";
import { Avatar, Icon } from "./ui";
import { price } from "./Vault";

const STATUS: Record<OfferRec["status"], string> = { pending: "Pendiente", accepted: "Aceptada", rejected: "Rechazada", withdrawn: "Retirada" };

/* Ofertas de una pieza en venta.
   Vendedor: ve todas, acepta o rechaza; al aceptar recibe el número del comprador y le escribe por WhatsApp.
   Comprador: hace una oferta (con su número, que queda privado) y puede retirarla. */
export function Offers({ p }: { p: PostRec }) {
  const { user, users, editPost } = useAuth();
  const { say } = useApp();
  const [list, setList] = useState<OfferRec[] | null>(null);
  const [failed, setFailed] = useState(false);
  const mine = !!user && user.id === p.uid;
  const uid = user?.id;

  useEffect(() => {
    if (!uid || !p.sale) return;
    let live = true;
    listOffers(p.id).then(o => { if (live) setList(o); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [uid, p.id, p.sale]);

  if (!p.sale) return null;
  if (!user) return p.sold ? null : (
    <section className="card" id="ofertas">
      <h3>En venta{p.price != null ? ` · ${price(p.price)}` : ""}</h3>
      <p className="mu"><Link className="link" href={`/login?next=${encodeURIComponent(`/p/${p.id}`)}`}>Inicia sesión</Link> para hacer una oferta.</p>
    </section>
  );
  if (failed) return null; // sin la migración de ventas

  const set = async (o: OfferRec, status: OfferRec["status"]) => {
    const e = await setOfferStatus(o.id, status);
    if (e) { say(e); return; }
    setList(l => l?.map(x => x.id === o.id ? { ...x, status } : x) ?? l);
    if (status === "accepted") say("Oferta aceptada. Escríbele por WhatsApp.");
  };

  const chat = async (o: OfferRec) => {
    const phone = await offerPhone(o.id);
    if (!phone) { say("No se pudo obtener el número."); return; }
    const who = users.find(u => u.id === o.buyer)?.name.split(" ")[0] ?? "";
    const text = `Hola ${who}, acepté tu oferta de ${price(o.amount)} por «${p.ti}» en CollectorHub.`;
    window.open(`https://wa.me/${phone.replace(/^\+/, "")}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };

  const markSold = async () => {
    const e = await editPost(p.id, { ...p, price: p.price ?? null, sold: true });
    say(e ?? "Marcada como vendida.");
  };

  return (
    <section className="card" id="ofertas">
      <h3>{p.sold ? "Vendido" : `En venta${p.price != null ? ` · ${price(p.price)}` : ""}`}</h3>
      {list === null ? <div className="sk h40 w100p" aria-label="Cargando ofertas" />
        : mine ? (
          <>
            {list.length === 0 ? <p className="mu">Todavía no hay ofertas.</p> : (
              <ul className="toplist offers">
                {list.map(o => {
                  const b = users.find(u => u.id === o.buyer);
                  return (
                    <li key={o.id}>
                      <span className="cell-user"><Avatar name={b?.name ?? "?"} src={b?.avatar} /></span>
                      <div>
                        <strong>{price(o.amount)}</strong> <span className="mu">{b ? <Link href={`/u/${b.handle}`}>@{b.handle}</Link> : ""} · {STATUS[o.status]}</span>
                        {o.message && <p>{o.message}</p>}
                        {o.status === "pending" && !p.sold && (
                          <div className="oacts">
                            <button className="btn primary sm" onClick={() => set(o, "accepted")}><Icon n="check" />Aceptar</button>
                            <button className="btn ghost sm" onClick={() => set(o, "rejected")}><Icon n="x" />Rechazar</button>
                          </div>
                        )}
                        {o.status === "accepted" && (
                          <div className="oacts">
                            <button className="btn primary sm" onClick={() => chat(o)}><Icon n="msg" />WhatsApp</button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {!p.sold && <button className="btn ghost sm" onClick={markSold}><Icon n="check" />Marcar como vendida</button>}
          </>
        ) : <BuyerSide p={p} list={list} setList={setList} />}
    </section>
  );
}

function BuyerSide({ p, list, setList }: { p: PostRec; list: OfferRec[]; setList: (f: (l: OfferRec[] | null) => OfferRec[] | null) => void }) {
  const { user } = useAuth();
  const { say } = useApp();
  const open = list.find(o => o.status === "pending" || o.status === "accepted");
  const last = list[0];
  const [form, setForm] = useState(false);
  const [amount, setAmount] = useState(p.price != null ? String(p.price) : "");
  const [msg, setMsg] = useState("");
  const [phone, setPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const uid = user?.id;

  useEffect(() => {
    if (!form || !uid || phone !== null) return;
    let live = true;
    getMyPhone(uid).then(v => { if (live) setPhone(v ?? "+591 "); }, () => { if (live) setPhone("+591 "); });
    return () => { live = false; };
  }, [form, uid, phone]);

  if (!user) return null;
  if (p.sold) return <p className="mu">Esta pieza ya se vendió.</p>;

  if (open) return (
    <div className="myoffer">
      <p>Tu oferta: <strong>{price(open.amount)}</strong> · {STATUS[open.status]}</p>
      {open.status === "accepted"
        ? <p className="mu">El vendedor aceptó. Te escribirá por WhatsApp.</p>
        : <button className="btn ghost sm" onClick={async () => {
            const e = await setOfferStatus(open.id, "withdrawn");
            if (e) say(e); else setList(l => l?.map(x => x.id === open.id ? { ...x, status: "withdrawn" } : x) ?? l);
          }}>Retirar oferta</button>}
    </div>
  );

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const n = Number(amount.trim().replace(",", "."));
    if (!(n > 0 && n < 1e8)) { setErr("Escribe cuánto ofreces (solo números)."); return; }
    const ph = normPhone(phone ?? "");
    if (!ph) { setErr("Escribe tu número de WhatsApp, por ejemplo +591 70000000."); return; }
    setBusy(true); setErr(null);
    const e1 = await saveMyPhone(user.id, ph);
    if (e1) { setBusy(false); setErr(e1); return; }
    const rec = await createOffer(user.id, p, n, msg.trim());
    setBusy(false);
    if (typeof rec === "string") { setErr(rec); return; }
    setList(l => [rec, ...(l ?? [])]);
    setForm(false);
    say("Oferta enviada.");
  };

  if (!form) return (
    <>
      {last?.status === "rejected" && <p className="mu">El vendedor rechazó tu oferta anterior.</p>}
      <button className="btn primary" onClick={() => setForm(true)}><Icon n="tag" />Hacer una oferta</button>
    </>
  );

  return (
    <form className="cform" onSubmit={send} noValidate>
      <label className="field">Tu oferta (Bs)
        <input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} autoFocus />
      </label>
      <label className="field">Mensaje
        <input value={msg} maxLength={300} onChange={e => setMsg(e.target.value)} placeholder="Opcional" />
      </label>
      <label className="field">Tu WhatsApp
        <input type="tel" inputMode="tel" autoComplete="tel" value={phone ?? ""} onChange={e => setPhone(e.target.value)} aria-describedby="ph-hint" />
        <small id="ph-hint" className="hint">Solo lo verá el vendedor si acepta tu oferta.</small>
      </label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="oacts">
        <button type="button" className="btn ghost sm" onClick={() => setForm(false)}>Cancelar</button>
        <button className="btn primary sm" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Enviando…" : "Enviar oferta"}</button>
      </div>
    </form>
  );
}

