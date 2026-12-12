"use client";
import { Logo } from "./ui";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { requestPasswordReset } from "@/lib/store";

type Mode = "in" | "up" | "forgot";

const SENT = "Si el correo existe, te enviamos un enlace para cambiar la contraseña.";

export default function Login({ error }: { error?: string }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>("in");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState<string | null>(error ?? null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErr(null); setInfo(null);
    if (mode === "forgot") {
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr("Escribe un correo válido.");
      setBusy(true);
      const res = await requestPasswordReset(email);
      setBusy(false);
      // Mismo mensaje exista o no la cuenta; solo se muestran errores de red o de límite.
      if (res) setErr(res); else setInfo(SENT);
      return;
    }
    setBusy(true);
    const res = mode === "in" ? await login(email, pass) : await register(name, handle, email, pass);
    setBusy(false);
    if (res === "confirm") { setInfo("Te enviamos un correo para confirmar tu cuenta."); setMode("in"); setPass(""); }
    else setErr(res);
  };
  const swap = (m: Mode) => { setMode(m); setErr(null); setInfo(null); };

  const title = mode === "in" ? "Bienvenido" : mode === "up" ? "Crea tu cuenta" : "Recupera tu contraseña";
  const cta = mode === "in" ? "Entrar" : mode === "up" ? "Crear cuenta" : "Enviar enlace";

  return (
    <section className="authpage">
      <div className="card authcard">
        <div className="brand"><Logo /></div>
        <h1>{title}</h1>

        {mode !== "forgot" && (
          <div className="feedtabs" role="tablist">
            <button role="tab" aria-selected={mode === "in"} className={mode === "in" ? "on" : undefined} onClick={() => swap("in")}>Iniciar sesión</button>
            <button role="tab" aria-selected={mode === "up"} className={mode === "up" ? "on" : undefined} onClick={() => swap("up")}>Crear cuenta</button>
          </div>
        )}
        {mode === "forgot" && <p className="mu">Te mandamos un enlace a tu correo.</p>}

        <form onSubmit={submit} noValidate>
          {mode === "up" && (
            <label className="field">Nombre
              <input value={name} onChange={e => setName(e.target.value)} autoComplete="name" />
            </label>
          )}
          {mode === "up" && (
            <label className="field">Usuario
              <input value={handle} onChange={e => setHandle(e.target.value)} autoComplete="nickname" autoCapitalize="none" spellCheck={false} placeholder="tu.usuario" aria-describedby="h-hint" />
              <small id="h-hint" className="hint">3 a 20: letras, números, ñ, . - _</small>
            </label>
          )}
          <label className="field">Correo
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="tu@correo.com" />
          </label>
          {mode !== "forgot" && (
            <label className="field">Contraseña
              <input type="password" value={pass} onChange={e => setPass(e.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} />
            </label>
          )}
          {err && <p className="err" role="alert">{err}</p>}
          {info && <p className="mu" role="status">{info}</p>}
          <button className="btn primary" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? "Un momento…" : cta}
          </button>
        </form>

        {mode === "in" && <button type="button" className="link forgot" onClick={() => swap("forgot")}>¿Olvidaste tu contraseña?</button>}
        {mode === "forgot" && <button type="button" className="link forgot" onClick={() => swap("in")}>Volver a iniciar sesión</button>}
      </div>
    </section>
  );
}
