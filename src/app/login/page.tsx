import Login from "@/components/Login";

export const metadata = { title: "CollectorHub · Entrar" };

/* ?error=... llega desde /auth/confirm cuando el enlace del correo no sirve */
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error } = await searchParams;
  return <Login error={typeof error === "string" ? error.slice(0, 200) : undefined} />;
}
