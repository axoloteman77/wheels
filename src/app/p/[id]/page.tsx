import type { Metadata } from "next";
import PostDetail from "@/components/PostDetail";
import { clip, ogPost } from "@/lib/og/data";

type Props = { params: Promise<{ id: string }> };

/* Título y descripción para la vista previa al compartir (la imagen sale de opengraph-image.tsx) */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const p = await ogPost(decodeURIComponent(id));
  if (!p) return { title: "CollectorHub · Publicación" };
  const title = `${p.title} · CollectorHub`;
  const description = clip(p.body || `${p.channel} · ${p.scale} — por ${p.author} (@${p.handle})`, 160);
  return { title, description, openGraph: { title, description, type: "article" }, twitter: { card: "summary_large_image", title, description } };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return <PostDetail id={decodeURIComponent(id)} />;
}
