/* Imagen de vista previa (1200×630) con el estilo EVA-01, para next/og. Solo estilos en línea (Satori). */
export const OG_SIZE = { width: 1200, height: 630 };
const BG = "#0b0914", S1 = "#141020", PUR = "#6b2d9c", LAV = "#cfb0f2", GRN = "#39ff14", TX = "#f1ecf8", MU = "#b9accb";

export function OgCard({ kicker, title, sub, photo, hue = 270 }: { kicker: string; title: string; sub: string; photo?: string | null; hue?: number }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: BG, color: TX, fontFamily: "sans-serif", position: "relative" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 12, height: "100%", background: GRN }} />
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 56px 56px 72px", flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 700 }}>
          <div style={{ width: 34, height: 30, background: LAV, borderRadius: 6 }} />
          CollectorHub
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 22, color: GRN, letterSpacing: 3, textTransform: "uppercase" }}>{kicker}</div>
          <div style={{ fontSize: title.length > 40 ? 56 : 68, fontWeight: 800, lineHeight: 1.05 }}>{title}</div>
          <div style={{ fontSize: 28, color: MU }}>{sub}</div>
        </div>
        <div style={{ fontSize: 20, color: MU, letterSpacing: 2 }}>LA RED DE COLECCIONISTAS / UNIT 01</div>
      </div>
      <div style={{ width: 460, display: "flex", padding: 40 }}>
        <div style={{
          flex: 1, display: "flex", borderRadius: 28, overflow: "hidden", border: `4px solid ${PUR}`,
          background: `linear-gradient(135deg, hsl(${hue} 45% 26%), hsl(${hue + 40} 50% 10%))`,
        }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={photo} width={372} height={542} style={{ objectFit: "cover", width: "100%", height: "100%" }} alt="" />
            : <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: 170, height: 170, borderRadius: 999, border: `18px solid ${LAV}`, background: S1, display: "flex" }} />
              </div>}
        </div>
      </div>
    </div>
  );
}
