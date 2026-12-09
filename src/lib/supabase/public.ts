/* Cliente de Supabase sin sesión (rol anon), para el servidor: metadatos e imágenes de vista previa.
   Solo lee lo que las RLS dejan ver a cualquiera (posts y perfiles). No usa cookies. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

export function supabasePublic(): SupabaseClient | null {
  if (client === undefined) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    client = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  }
  return client;
}
