import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ago, errMsg } from "@/lib/store";
import { clip } from "@/lib/og/data";

describe("errMsg traduce los errores de Supabase", () => {
  it("sin error devuelve null", () => {
    expect(errMsg(null)).toBeNull();
  });
  it("login incorrecto", () => {
    expect(errMsg({ message: "Invalid login credentials" })).toBe("Correo o contraseña incorrectos.");
  });
  it("RLS / permisos", () => {
    expect(errMsg({ message: "new row violates row-level security policy" })).toMatch(/permiso/);
    expect(errMsg({ code: "42501", message: "x" })).toMatch(/permiso/);
  });
  it("duplicado", () => {
    expect(errMsg({ code: "23505", message: "duplicate key" })).toBe("Eso ya existe.");
  });
  it("sin conexión", () => {
    expect(errMsg({ message: "TypeError: Failed to fetch" })).toMatch(/conexión/);
  });
});

describe("ago", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-09T12:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  const now = new Date("2026-12-09T12:00:00Z").getTime();
  it("formatea minutos, horas y días", () => {
    expect(ago(now)).toBe("hace un momento");
    expect(ago(now - 5 * 60000)).toBe("hace 5 min");
    expect(ago(now - 3 * 3600000)).toBe("hace 3 h");
    expect(ago(now - 2 * 86400000)).toBe("hace 2 d");
  });
  it("una fecha futura no da negativos", () => {
    expect(ago(now + 60000)).toBe("hace un momento");
  });
});

describe("clip (textos de la vista previa)", () => {
  it("recorta con puntos suspensivos", () => {
    expect(clip("hola", 10)).toBe("hola");
    expect(clip("una frase bastante larga", 10)).toBe("una frase…");
  });
});

describe("registro con un correo que ya existe", () => {
  afterEach(() => { vi.resetModules(); vi.doUnmock("@/lib/supabase/client"); });
  const setup = async (signUpResult: unknown) => {
    vi.resetModules();
    vi.doMock("@/lib/supabase/client", () => ({
      supabase: () => ({
        from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
        auth: { signUp: async () => signUpResult },
      }),
    }));
    vi.stubGlobal("location", { origin: "https://x.test" });
    return (await import("@/lib/store")).signUp;
  };
  it("Supabase devuelve un usuario sin identidades: avisa que ya existe", async () => {
    const signUp = await setup({ data: { user: { id: "u", identities: [] }, session: null }, error: null });
    expect(await signUp("Ana", "ana", "ana@x.com", "123456")).toMatch(/Ya hay una cuenta/);
  });
  it("correo nuevo: pide confirmar", async () => {
    const signUp = await setup({ data: { user: { id: "u", identities: [{}] }, session: null }, error: null });
    expect(await signUp("Ana", "ana", "ana@x.com", "123456")).toBe("confirm");
  });
  it("error user_already_exists", () => {
    expect(errMsg({ code: "user_already_exists", message: "User already registered" })).toMatch(/Ya hay una cuenta/);
  });
});

describe("límite de correos", () => {
  it("pide escribir al correo de soporte", () => {
    expect(errMsg({ message: "email rate limit exceeded", code: "over_email_send_rate_limit" })).toMatch(/canamanimijael@gmail\.com/);
    expect(errMsg({ message: "Error sending confirmation email" })).toMatch(/canamanimijael@gmail\.com/);
  });
  it("otros límites siguen pidiendo esperar", () => {
    expect(errMsg({ message: "Request rate limit reached" })).toMatch(/Espera/);
  });
});
