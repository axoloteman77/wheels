import { describe, expect, it } from "vitest";
import { checkEmail, checkHandle, checkName, checkPassword, checkSignup, normHandle, normPhone, safeNext } from "@/lib/validate";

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
    expect(checkHandle("Ñandú")).not.toBeNull(); // la ú lleva tilde
    expect(checkHandle("  Mijael.C  ")).toBeNull(); // se normaliza a minúsculas y sin espacios
    expect(normHandle("  Mijael.C ")).toBe("mijael.c");
  });
  it("acepta ñ, guion y guion bajo; normaliza la ñ compuesta", () => {
    expect(checkHandle("muñeco-77")).toBeNull();
    expect(checkHandle("ESPAÑA_hw")).toBeNull();
    expect(normHandle("mun\u0303eco")).toBe("muñeco"); // n + tilde combinada → ñ
    expect(checkHandle("mun\u0303eco")).toBeNull();
  });
  it("dice qué carácter no se permite", () => {
    expect(checkHandle("mi usuario")).toMatch(/espacio/);
    expect(checkHandle("josé")).toMatch(/«é».*sin tilde/);
    expect(checkHandle("a@b")).toMatch(/«@»/);
    expect(checkHandle("ab")).toMatch(/al menos 3/);
    expect(checkHandle("a".repeat(21))).toMatch(/hasta 20/);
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

describe("normPhone", () => {
  it("agrega +591 a un celular boliviano de 8 dígitos", () => {
    expect(normPhone("7000 0000")).toBe("+59170000000");
    expect(normPhone("70-000-000")).toBe("+59170000000");
  });
  it("respeta el código de país", () => {
    expect(normPhone("+54 9 11 1234 5678")).toBe("+5491112345678");
    expect(normPhone("0059170000000")).toBe("+59170000000");
  });
  it("rechaza lo que no es un número", () => {
    expect(normPhone("hola")).toBeNull();
    expect(normPhone("123")).toBeNull();
  });
});
