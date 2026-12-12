import type { Metadata } from "next";
import Vault from "../components/Vault";
import { ssrFeed } from "@/lib/ssr";

export const revalidate = 60; // el HTML del inicio se rehace como mucho cada minuto

export const metadata: Metadata = {
  title: "CollectorHub · Red social de coleccionistas de Hot Wheels, die-cast y LEGO",
  description: "Comparte tus hallazgos de Hot Wheels, Matchbox, die-cast y LEGO, arma tu colección y encuentra las piezas que buscas.",
  alternates: { canonical: "/" },
};

export default async function Page() {
  return <Vault initial={await ssrFeed(10)} />;
}
