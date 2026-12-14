/* Paletas de color. Se guardan en profiles.theme como "eva00" | "eva01" | "eva02" | "eva08"
   o como paleta propia "#principal,#acento" (2 colores; el resto se calcula con contraste asegurado). */

export type Vars = Record<"--bg" | "--s1" | "--s2" | "--s3" | "--line" | "--pur" | "--lav" | "--grn" | "--org" | "--on-pur", string>;

export const PRESETS = {
  eva01: { name: "EVA-01", vars: { "--bg": "#0b0914", "--s1": "#141020", "--s2": "#1b1429", "--s3": "#2d1f3d", "--line": "#3a2a52", "--pur": "#6b2d9c", "--lav": "#cfb0f2", "--grn": "#39ff14", "--org": "#ff7a1a", "--on-pur": "#ffffff" } },
  eva00: { name: "EVA-00", vars: { "--bg": "#070b14", "--s1": "#0e1524", "--s2": "#131c2f", "--s3": "#1c2b45", "--line": "#2a3d60", "--pur": "#2f5fb3", "--lav": "#b8d4ff", "--grn": "#ffd23f", "--org": "#ff7a1a", "--on-pur": "#ffffff" } },
  eva02: { name: "EVA-02", vars: { "--bg": "#110608", "--s1": "#1c0c0f", "--s2": "#251115", "--s3": "#3a1a1f", "--line": "#57262c", "--pur": "#b3202e", "--lav": "#ffb8ad", "--grn": "#ffa31a", "--org": "#ffd23f", "--on-pur": "#ffffff" } },
  eva08: { name: "EVA-08", vars: { "--bg": "#100a10", "--s1": "#1a1019", "--s2": "#221521", "--s3": "#351f33", "--line": "#4d2c49", "--pur": "#c2417f", "--lav": "#ffb8dc", "--grn": "#7cf26a", "--org": "#ff7a1a", "--on-pur": "#ffffff" } },
} satisfies Record<string, { name: string; vars: Vars }>;

export type PresetId = keyof typeof PRESETS;
export const DEFAULT_THEME: PresetId = "eva01";
export const THEME_RE = /^(eva00|eva01|eva02|eva08|#[0-9a-f]{6},#[0-9a-f]{6})$/;

const HEX = /^#[0-9a-f]{6}$/i;
type RGB = [number, number, number];

const toRgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
const toHex = (c: RGB) => "#" + c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
const mix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k) as RGB;

/* Luminancia y contraste WCAG */
const lum = (c: RGB) => {
  const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(toRgb(a)), lum(toRgb(b))].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/* Acerca un color a blanco (o a negro) hasta cumplir el contraste pedido contra `against` */
function ensure(c: RGB, against: string, min: number, toward: RGB): string {
  for (let k = 0; k <= 1.0001; k += 0.05) {
    const h = toHex(mix(c, toward, k));
    if (contrast(h, against) >= min) return h;
  }
  return toHex(toward);
}

/* Paleta a partir de 2 colores: fondos oscuros teñidos con el principal; acento legible sobre el fondo
   y con texto oscuro encima (los botones principales usan el acento de fondo). */
export function customVars(main: string, accent: string): Vars {
  const m = toRgb(main), a = toRgb(accent), black: RGB = [0, 0, 0], white: RGB = [255, 255, 255];
  const bg = toHex(mix(m, black, 0.93));
  const s1 = toHex(mix(m, black, 0.88));
  const s2 = toHex(mix(m, black, 0.84));
  const s3 = toHex(mix(m, black, 0.74));
  const line = toHex(mix(m, black, 0.62));
  const pur = contrast(main, bg) >= 1.8 ? main : ensure(m, bg, 1.8, white); // bordes visibles sobre el fondo
  return {
    "--bg": bg, "--s1": s1, "--s2": s2, "--s3": s3, "--line": line,
    "--pur": pur,
    "--lav": ensure(mix(m, white, 0.6), s3, 4.5, white),  // texto de etiquetas sobre --s3
    "--grn": ensure(a, "#0b0914", 7, white),               // botón principal con texto oscuro
    "--org": "#ff7a1a",
    "--on-pur": contrast(pur, "#ffffff") >= contrast(pur, "#0b0914") ? "#ffffff" : "#0b0914", // texto sobre --pur
  };
}

export function parseTheme(t?: string | null): { preset: PresetId | "custom"; main: string; accent: string } {
  if (t && t in PRESETS) return { preset: t as PresetId, main: PRESETS[t as PresetId].vars["--pur"], accent: PRESETS[t as PresetId].vars["--grn"] };
  const [main, accent] = (t ?? "").split(",");
  if (HEX.test(main ?? "") && HEX.test(accent ?? "")) return { preset: "custom", main: main.toLowerCase(), accent: accent.toLowerCase() };
  return { preset: DEFAULT_THEME, main: PRESETS.eva01.vars["--pur"], accent: PRESETS.eva01.vars["--grn"] };
}

export function themeVars(t?: string | null): Vars {
  const p = parseTheme(t);
  return p.preset === "custom" ? customVars(p.main, p.accent) : PRESETS[p.preset].vars;
}

export const themeName = (t?: string | null) => {
  const p = parseTheme(t);
  return p.preset === "custom" ? "Propia" : PRESETS[p.preset].name;
};

/* Aplica la paleta a <html> (la app entera) */
export function applyTheme(t?: string | null) {
  if (typeof document === "undefined") return;
  const s = document.documentElement.style;
  const vars = themeVars(t);
  for (const [k, v] of Object.entries(vars)) s.setProperty(k, v);
  try { localStorage.setItem("ch_theme", JSON.stringify(vars)); } catch {}
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeVars(t)["--bg"]);
}
