import { describe, expect, it } from "vitest";
import { checkEmail, checkHandle, checkName, checkPassword, checkSignup, normHandle, safeNext } from "@/lib/validate";

describe("registro", () => {
  it("acepta datos válidos", () => {
    expect(checkSignup("Mijael", "mijael_77", "m@correo.com", "secreta")).toBeNull();
  });
  it("pide nombre de al menos 2 letras", () => {
    expect(checkName(" a ")).toMatch(/mínimo 2/);
    expect(checkName("x".repeat(61))).toMatch(/60/);
  });
  it("valida el usuario (3-20, a-z 0-9 . _)", () => {
    expect(checkHandle("ab")).not.toBeNull();
    expect(checkHandle("con espacio")).not.toBeNull();
    expect(checkHandle("Ñandú")).not.toBeNull();
    expect(checkHandle("  Mijael.C  ")).toBeNull(); // se normaliza a minúsculas y sin espacios
    expect(normHandle("  Mijael.C ")).toBe("mijael.c");
  });
  it("valida correo y contraseña", () => {
    expect(checkEmail("sin-arroba")).not.toBeNull();
    expect(checkEmail(" a@b.co ")).toBeNull();
    expect(checkPassword("12345")).not.toBeNull();
    expect(checkPassword("123456")).toBeNull();
  });
  it("devuelve el primer error en orden", () => {
    expect(checkSignup("", "x", "y", "z")).toMatch(/nombre/);
  });
});

describe("safeNext (evita redirigir a otros sitios)", () => {
  it("acepta rutas internas", () => {
    expect(safeNext("/p/123")).toBe("/p/123");
    expect(safeNext("/auth/reset")).toBe("/auth/reset");
  });
  it("rechaza enlaces externos o raros", () => {
    expect(safeNext("https://malo.com")).toBeNull();
    expect(safeNext("//malo.com")).toBeNull();
    expect(safeNext("/\\malo.com")).toBeNull();
    expect(safeNext("")).toBeNull();
    expect(safeNext(null)).toBeNull();
  });
});
