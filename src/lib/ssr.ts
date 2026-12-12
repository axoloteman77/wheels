/* Datos que el servidor mete en el HTML de las páginas públicas (/, /p/[id], /u/[handle]).
   Así Google (y quien abre un enlace) ve el contenido sin esperar a JavaScript.
   Solo lee lo público (cliente anon). Nunca lanza error: sin datos, la página se arma en el navegador como antes. */
import { cache } from "react";
import { supabasePublic } from "@/lib/supabase/public";
import { POST_SEL, toPost, toUser, type PostRec, type PostRow, type ProfileRow, type UserRec } from "@/lib/store";
import { HANDLE_RE } from "@/lib/validate";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function ssrFeed(limit = 20): Promise<PostRec[]> {
  const sb = supabasePublic();
  if (!sb) return [];
  try {
    const { data } = await sb.from("posts").select(POST_SEL).order("created_at", { ascending: false }).limit(limit);
    return ((data ?? []) as unknown as PostRow[]).map(toPost);
  } catch { return []; }
}

/* cache(): el título (generateMetadata) y la página usan la misma consulta en vez de hacer dos */
export const ssrPost = cache(async (id: string): Promise<{ post: PostRec } | null> => {
  const sb = supabasePublic();
  if (!sb || !UUID.test(id)) return null;
  try {
    const { data } = await sb.from("posts").select(POST_SEL).eq("id", id).maybeSingle();
    if (!data) return null;
    return { post: toPost(data as unknown as PostRow) };
  } catch { return null; }
});

export const ssrProfile = cache(async (handle: string): Promise<{ user: UserRec; posts: PostRec[] } | null> => {
  const sb = supabasePublic();
  if (!sb || !HANDLE_RE.test(handle)) return null;
  try {
    const { data } = await sb.from("profiles").select("*").eq("handle", handle).maybeSingle();
    if (!data) return null;
    const user = toUser(data as ProfileRow);
    const { data: ps } = await sb.from("posts").select(POST_SEL).eq("user_id", user.id).order("created_at", { ascending: false });
    return { user, posts: ((ps ?? []) as unknown as PostRow[]).map(toPost) };
  } catch { return null; }
});

/* JSON-LD seguro para meter en <script> */
export const jsonLd = (o: unknown) => ({ __html: JSON.stringify(o).replace(/</g, "\\u003c") });
