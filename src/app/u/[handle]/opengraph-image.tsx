import { normHandle } from "@/lib/validate";
import { ImageResponse } from "next/og";
import { OG_SIZE, OgCard } from "@/lib/og/card";
import { clip, ogPhoto, ogProfile } from "@/lib/og/data";

export const alt = "Perfil en CollectorHub";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const u = await ogProfile(normHandle(decodeURIComponent(handle)));
  return new ImageResponse(
    u ? <OgCard kicker="Coleccionista" title={clip(u.name, 40)} sub={`@${u.handle} · ${u.posts} publicaci${u.posts === 1 ? "ón" : "ones"}`} photo={ogPhoto(u.avatar?.split("?")[0])} />
      : <OgCard kicker="Perfil" title="Un coleccionista en CollectorHub" sub="La red de coleccionistas" />,
    size,
  );
}
