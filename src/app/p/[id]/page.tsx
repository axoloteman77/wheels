import type { Metadata } from "next";
import PostDetail from "@/components/PostDetail";
import { clip, ogPhoto } from "@/lib/og/data";
import { jsonLd, ssrPost } from "@/lib/ssr";
import { SITE } from "@/lib/site";
import { catLabel, catShort, describe } from "@/lib/categories";

export const revalidate = 60; // el HTML armado se guarda 60 s (lo que cambia después lo trae la app al instante)
/* Ninguna se arma al compilar: cada una se arma en la primera visita y queda guardada (ISR) */
export async function generateStaticParams() { return []; }

type Props = { params: Promise<{ id: string }> };

/* Título y descripción para buscadores y vistas previas (la imagen sale de opengraph-image.tsx) */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const d = await ssrPost(decodeURIComponent(id));
  if (!d) return { title: "CollectorHub · Publicación", robots: { index: false } };
  const p = d.post, handle = p.u.replace(/^@/, "");
  const title = `${p.ti} · ${catShort(p.c)} ${p.sc} · CollectorHub`;
  const description = clip(p.d || `${describe(p)} — por ${p.a} (@${handle})`, 160);
  return {
    title, description, alternates: { canonical: `/p/${p.id}` },
    openGraph: { title, description, type: "article" }, twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const d = await ssrPost(decodeURIComponent(id));
  const p = d?.post;
  const handle = p?.u.replace(/^@/, "");
  return (
    <>
      {p && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({
        "@context": "https://schema.org", "@type": "SocialMediaPosting",
        headline: p.ti, articleBody: p.d || undefined, datePublished: new Date(p.created).toISOString(),
        url: `${SITE}/p/${p.id}`, image: ogPhoto(p.photo) ?? undefined, keywords: [catLabel(p.c), p.sc, p.brand, ...p.tags].filter(Boolean).join(", "),
        author: { "@type": "Person", name: p.a, alternateName: `@${handle}`, url: `${SITE}/u/${handle}` },
        interactionStatistic: [
          { "@type": "InteractionCounter", interactionType: "https://schema.org/LikeAction", userInteractionCount: p.r },
          { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: p.m },
        ],
      })} />}
      <PostDetail id={decodeURIComponent(id)} initial={p} />
    </>
  );
}
