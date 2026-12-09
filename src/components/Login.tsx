"use client";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr(null); setInfo(null);
    const res = mode === "in" ? await login(email, pass) : await register(name, handle, email, pass);
    setBusy(false);
    if (res === "confirm") { setInfo("Cuenta creada. Te enviamos un correo para confirmarla; después inicia sesión."); setMode("in"); }
    else setErr(res);
  };
  const swap = (m: "in" | "up") => { setMode(m); setErr(null); setInfo(null); };

  return (
    <section className="authpage">
      <div className="card authcard">
        <div className="brand"><span className="brick" aria-hidden="true"><i /><i /></span>CollectorHub</div>
        <h1>{mode === "in" ? "Entra a tu vitrina" : "Crea tu cuenta"}</h1>

        <div className="feedtabs" role="tablist">
          <button role="tab" aria-selected={mode === "in"} className={mode === "in" ? "on" : undefined} onClick={() => swap("in")}>Iniciar sesión</button>
          <button role="tab" aria-selected={mode === "up"} className={mode === "up" ? "on" : undefined} onClick={() => swap("up")}>Crear cuenta</button>
        </div>

        <form onSubmit={submit} noValidate>
          {mode === "up" && (
            <label className="field">Nombre
              <input value={name} onChange={e => setName(e.target.value)} autoComplete="name" />
            </label>
          )}
          {mode === "up" && (
            <label className="field">Usuario
              <input value={handle} onChange={e => setHandle(e.target.value)} autoComplete="nickname" autoCapitalize="none" spellCheck={false} placeholder="tu.usuario" />
            </label>
          )}
          <label className="field">Correo
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="tu@correo.com" />
          </label>
          <label className="field">Contraseña
            <input type="password" value={pass} onChange={e => setPass(e.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} />
          </label>
          {err && <p className="err" role="alert">{err}</p>}
          {info && <p className="mu" role="status">{info}</p>}
          <button className="btn primary" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? "Un momento…" : mode === "in" ? "Entrar" : "Crear cuenta"}
          </button>
        </form>
        <p className="mono note">Tu cuenta y tu colección se guardan en la nube.</p>
      </div>
    </section>
  );
}
