"use client";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setErr(mode === "in" ? login(handle, pass) : register(name, handle, pass));
  };
  const swap = (m: "in" | "up") => { setMode(m); setErr(null); };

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
          <label className="field">Usuario
            <input value={handle} onChange={e => setHandle(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} />
          </label>
          <label className="field">Contraseña
            <input type="password" value={pass} onChange={e => setPass(e.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} />
          </label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn primary" type="submit">{mode === "in" ? "Entrar" : "Crear cuenta"}</button>
        </form>
        <p className="mono note">Por ahora los datos se guardan solo en este navegador.</p>
      </div>
    </section>
  );
}
