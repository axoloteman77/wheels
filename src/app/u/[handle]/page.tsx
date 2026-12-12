import { normHandle } from "@/lib/validate";
import type { Metadata } from "next";
import Profile from "@/components/Profile";
import { jsonLd, ssrProfile } from "@/lib/ssr";
import { SITE } from "@/lib/site";

export const revalidate = 60; // el HTML armado se guarda 60 s (lo que cambia después lo trae la app al instante)
/* Ninguna se arma al compilar: cada una se arma en la primera visita y queda guardada (ISR) */
export async function generateStaticParams() { return []; }

type Props = { params: Promise<{ handle: string }> };

/* Título y descripción para buscadores y vistas previas (la imagen sale de opengraph-image.tsx) */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const d = await ssrProfile(normHandle(decodeURIComponent(handle)));
  if (!d) return { title: "CollectorHub · Perfil", robots: { index: false } };
  const u = d.user, n = d.posts.length;
  const title = `${u.name} (@${u.handle}) · CollectorHub`;
  const description = `${n} publicaci${n === 1 ? "ón" : "ones"} de ${u.name} en CollectorHub, la red de coleccionistas de die-cast y LEGO.`;
  return {
    title, description, alternates: { canonical: `/u/${u.handle}` },
    openGraph: { title, description, type: "profile" }, twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Page({ params }: Props) {
  const { handle } = await params;
  const h = normHandle(decodeURIComponent(handle));
  const d = await ssrProfile(h);
  return (
    <>
      {d && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({
        "@context": "https://schema.org", "@type": "ProfilePage", url: `${SITE}/u/${d.user.handle}`,
        mainEntity: {
          "@type": "Person", name: d.user.name, alternateName: `@${d.user.handle}`, image: d.user.avatar,
          interactionStatistic: { "@type": "InteractionCounter", interactionType: "https://schema.org/WriteAction", userInteractionCount: d.posts.length },
        },
      })} />}
      <Profile handle={h} initial={d ?? undefined} />
    </>
  );
}
