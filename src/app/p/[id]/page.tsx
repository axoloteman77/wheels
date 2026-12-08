import PostDetail from "@/components/PostDetail";

export const metadata = { title: "CollectorHub · Publicación" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PostDetail id={decodeURIComponent(id)} />;
}
