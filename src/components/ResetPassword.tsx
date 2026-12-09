"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updatePassword } from "@/lib/store";

/* /auth/reset: se llega desde el correo "Reset password" (pasando por /auth/confirm, que abre la sesión de recuperación) */
export default function ResetPassword() {
  const router = useRouter();
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (pass.length < 6) return setErr("La contraseña debe tener al menos 6 caracteres.");
    if (pass !== pass2) return setErr("Las contraseñas no coinciden.");
    setBusy(true); setErr(null);
    const res = await updatePassword(pass);
    setBusy(false);
    if (res) return setErr(res);
    router.replace("/");
  };

  return (
    <section className="authpage">
      <div className="card authcard">
        <div className="brand"><span className="brick" aria-hidden="true"><i /><i /></span>CollectorHub</div>
        <h1>Nueva contraseña</h1>
        <form onSubmit={submit} noValidate>
          <label className="field">Nueva contraseña
            <input type="password" value={pass} onChange={e => setPass(e.target.value)} autoComplete="new-password" minLength={6} aria-describedby="pass-hint" />
          </label>
          <label className="field">Repite la contraseña
            <input type="password" value={pass2} onChange={e => setPass2(e.target.value)} autoComplete="new-password" minLength={6} />
          </label>
          <p id="pass-hint" className="mu">Mínimo 6 caracteres.</p>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn primary" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? "Un momento…" : "Guardar contraseña"}
          </button>
        </form>
        <p className="note"><Link className="link" href="/">Cancelar</Link></p>
      </div>
    </section>
  );
}
