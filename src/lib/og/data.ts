/* Datos mínimos para la vista previa al compartir (título, autor, foto). Nunca lanzan error:
   si no hay conexión o no existe, devuelven null y se usa la vista previa genérica. */
import { supabasePublic } from "@/lib/supabase/public";
import { HANDLE_RE } from "@/lib/validate";

export type OgPost = { title: string; body: string; author: string; handle: string; channel: string; scale: string; photo: string | null; hue: number };
export type OgProfile = { name: string; handle: string; avatar: string | null; posts: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function ogPost(id: string): Promise<OgPost | null> {
  const sb = supabasePublic();
  if (!sb || !UUID.test(id)) return null;
  try {
    const { data } = await sb.from("posts")
      .select("title, body, channel, scale, photo, hue, author_name, author_handle, author:profiles!posts_user_id_fkey(name, handle)")
      .eq("id", id).maybeSingle();
    if (!data) return null;
    const a = data.author as unknown as { name: string; handle: string } | null;
    return {
      title: data.title, body: data.body ?? "", channel: data.channel, scale: data.scale, photo: data.photo, hue: data.hue ?? 270,
      author: a?.name ?? data.author_name ?? "Coleccionista", handle: a?.handle ?? data.author_handle ?? "anon",
    };
  } catch { return null; }
}

export async function ogProfile(handle: string): Promise<OgProfile | null> {
  const sb = supabasePublic();
  if (!sb || !HANDLE_RE.test(handle)) return null;
  try {
    const { data } = await sb.from("profiles").select("id, name, handle, avatar_url").eq("handle", handle).maybeSingle();
    if (!data) return null;
    const { count } = await sb.from("posts").select("id", { count: "exact", head: true }).eq("user_id", data.id);
    return { name: data.name, handle: data.handle, avatar: data.avatar_url, posts: count ?? 0 };
  } catch { return null; }
}

/* La imagen de vista previa (next/og) no anima GIF ni lee base64 pesados: en esos casos va sin foto */
export const ogPhoto = (u: string | null | undefined) => (u && /^https:\/\//.test(u) && !/\.gif(\?|$)/i.test(u) ? u : null);

export const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
