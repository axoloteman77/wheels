import { describe, expect, it } from "vitest";
import { contrast, customVars, parseTheme, themeVars, THEME_RE, PRESETS } from "@/lib/theme";

describe("paletas", () => {
  it("lee presets, paleta propia y valores inválidos", () => {
    expect(parseTheme("eva02").preset).toBe("eva02");
    expect(parseTheme("#112233,#ffeeaa")).toEqual({ preset: "custom", main: "#112233", accent: "#ffeeaa" });
    expect(parseTheme("hola").preset).toBe("eva01");
    expect(parseTheme(null).preset).toBe("eva01");
  });
  it("el formato coincide con el check de la base", () => {
    for (const k of Object.keys(PRESETS)) expect(THEME_RE.test(k)).toBe(true);
    expect(THEME_RE.test("#112233,#ffeeaa")).toBe(true);
    expect(THEME_RE.test("red,blue")).toBe(false);
  });
  it("la paleta propia siempre es legible", () => {
    for (const [m, a] of [["#000000", "#000000"], ["#ffffff", "#ffffff"], ["#123456", "#0000ff"], ["#ff00aa", "#222222"]]) {
      const v = customVars(m, a);
      expect(contrast(v["--grn"], "#0b0914")).toBeGreaterThanOrEqual(7);     // botón principal
      expect(contrast(v["--lav"], v["--s3"])).toBeGreaterThanOrEqual(4.5);   // etiquetas
      expect(contrast(v["--on-pur"], v["--pur"])).toBeGreaterThanOrEqual(3); // cabecera de la tarjeta
    }
  });
  it("presets devuelven sus colores", () => {
    expect(themeVars("eva00")["--pur"]).toBe("#2f5fb3");
  });
});
