import { ImageResponse } from "next/og";
import { OG_SIZE, OgCard } from "@/lib/og/card";

export const alt = "CollectorHub · La red social para coleccionistas de die-cast y LEGO";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <OgCard kicker="Tu obsesión. Tu lugar." title="La red de coleccionistas de die-cast y LEGO" sub="Hallazgos reales. Colecciones únicas." />,
    size,
  );
}
