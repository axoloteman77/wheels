import { ImageResponse } from "next/og";
import { OG_SIZE, OgCard } from "@/lib/og/card";
import { clip, ogPhoto, ogPost } from "@/lib/og/data";
import { catLabel } from "@/lib/categories";

export const alt = "Publicación en CollectorHub";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await ogPost(decodeURIComponent(id));
  return new ImageResponse(
    p ? <OgCard kicker={`${catLabel(p.channel)} · ${p.scale}`} title={clip(p.title, 70)} sub={`por ${p.author} · @${p.handle}`} photo={ogPhoto(p.photo)} hue={p.hue} />
      : <OgCard kicker="Publicación" title="Un hallazgo en CollectorHub" sub="La red de coleccionistas" />,
    size,
  );
}
