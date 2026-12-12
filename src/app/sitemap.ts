import type { MetadataRoute } from "next";
import { supabasePublic } from "@/lib/supabase/public";
import { SITE } from "@/lib/site";

export const revalidate = 3600; // se rehace cada hora

/* Inicio + cada perfil + cada publicación (lo público) */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const out: MetadataRoute.Sitemap = [{ url: `${SITE}/`, changeFrequency: "hourly", priority: 1 }];
  const sb = supabasePublic();
  if (!sb) return out;
  try {
    const [{ data: us }, { data: ps }] = await Promise.all([
      sb.from("profiles").select("handle, created_at").limit(5000),
      sb.from("posts").select("id, created_at").order("created_at", { ascending: false }).limit(20000),
    ]);
    for (const u of us ?? []) out.push({ url: `${SITE}/u/${encodeURIComponent(u.handle)}`, lastModified: u.created_at, changeFrequency: "daily", priority: 0.6 });
    for (const p of ps ?? []) out.push({ url: `${SITE}/p/${p.id}`, lastModified: p.created_at, changeFrequency: "weekly", priority: 0.8 });
  } catch { /* sin conexión: solo el inicio */ }
  return out;
}
