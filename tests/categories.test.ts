import { describe as d, expect, it } from "vitest";
import { CATS, catLabel, catShort, describe } from "@/lib/categories";

d("categorías", () => {
  it("coinciden con el check de la base", () => {
    expect(CATS.map(c => c.id)).toEqual(["autos", "lego", "figuras", "gunpla", "cartas", "otros"]);
  });
  it("etiquetas legibles y desconocidas tal cual", () => {
    expect(catLabel("autos")).toBe("Autos a escala");
    expect(catShort("gunpla")).toBe("Gunpla");
    expect(catLabel("r/HotWheels")).toBe("r/HotWheels");
  });
  it("describe arma categoría · subcategoría · marca", () => {
    expect(describe({ c: "autos", sc: "1:64", brand: "Hot Wheels" })).toBe("Autos a escala · 1:64 · Hot Wheels");
    expect(describe({ c: "lego", sc: "Technic" })).toBe("LEGO · Technic");
  });
  it("cada categoría tiene subcategorías y termina en Otro/Otra", () => {
    for (const c of CATS) expect(c.subs.at(-1)).toMatch(/^Otr[oa]$/);
  });
});
