import Profile from "@/components/Profile";

export const metadata = { title: "CollectorHub · Perfil" };

export default async function Page({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  return <Profile handle={decodeURIComponent(handle).toLowerCase()} />;
}
