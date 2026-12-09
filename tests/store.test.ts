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
