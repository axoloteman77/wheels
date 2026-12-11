import { normHandle } from "@/lib/validate";
import type { Metadata } from "next";
import Profile from "@/components/Profile";
import { ogProfile } from "@/lib/og/data";

type Props = { params: Promise<{ handle: string }> };

/* Título y descripción para la vista previa al compartir (la imagen sale de opengraph-image.tsx) */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const u = await ogProfile(normHandle(decodeURIComponent(handle)));
  if (!u) return { title: "CollectorHub · Perfil" };
  const title = `${u.name} (@${u.handle}) · CollectorHub`;
  const description = `${u.posts} publicaci${u.posts === 1 ? "ón" : "ones"} en CollectorHub, la red de coleccionistas de die-cast y LEGO.`;
  return { title, description, openGraph: { title, description, type: "profile" }, twitter: { card: "summary_large_image", title, description } };
}

export default async function Page({ params }: Props) {
  const { handle } = await params;
  return <Profile handle={normHandle(decodeURIComponent(handle))} />;
}
