#!/usr/bin/env node
/* Script de un solo uso: pasa las fotos viejas guardadas como base64 en posts.photo
   al bucket "posts" de Storage ({user_id ó "seed"}/{post_id}.jpg) y guarda la URL pública.

   Uso (desde la carpeta del proyecto):
     node --env-file=.env.local scripts/migrate-photos.mjs --dry-run   ← solo muestra qué haría
     node --env-file=.env.local scripts/migrate-photos.mjs             ← lo hace de verdad

   Necesita en .env.local: NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.
   ⚠ La service role salta todas las reglas: NUNCA con prefijo NEXT_PUBLIC_ ni en Vercel.
     Pégala solo para correr esto y bórrala de .env.local al terminar.
   Se puede correr varias veces: solo toca posts cuya foto todavía empieza con "data:". */
import { createClient } from "@supabase/supabase-js";

const DRY = process.argv.includes("--dry-run");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: posts, error } = await db.from("posts").select("id, user_id, photo").like("photo", "data:%");
if (error) { console.error("No se pudieron leer los posts:", error.message); process.exit(1); }
if (!posts.length) { console.log("✓ No hay fotos en base64. Nada que migrar."); process.exit(0); }

console.log(`${DRY ? "[prueba] " : ""}${posts.length} foto(s) en base64 para pasar a Storage\n`);
let ok = 0, fail = 0;
for (const [i, p] of posts.entries()) {
  const tag = `[${i + 1}/${posts.length}] ${p.id}`;
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/s.exec(p.photo);
  if (!m) { console.warn(`${tag}  ✗ formato desconocido, se salta`); fail++; continue; }
  if (m[1] !== "image/jpeg") { console.warn(`${tag}  ✗ es ${m[1]} y el bucket solo acepta JPEG, se salta`); fail++; continue; }
  const buf = Buffer.from(m[2], "base64");
  const path = `${p.user_id ?? "seed"}/${p.id}.jpg`;
  if (DRY) { console.log(`${tag}  → ${path} (${Math.round(buf.length / 1024)} KB)`); ok++; continue; }

  const up = await db.storage.from("posts").upload(path, buf, { contentType: "image/jpeg", upsert: true });
  if (up.error) { console.warn(`${tag}  ✗ no se pudo subir: ${up.error.message}`); fail++; continue; }
  const pub = db.storage.from("posts").getPublicUrl(path).data.publicUrl;
  // Solo si sigue en base64 (por si alguien la cambió mientras tanto)
  const upd = await db.from("posts").update({ photo: pub }).eq("id", p.id).like("photo", "data:%");
  if (upd.error) { console.warn(`${tag}  ✗ subida, pero no se pudo actualizar el post: ${upd.error.message}`); fail++; continue; }
  console.log(`${tag}  ✓ ${path}`);
  ok++;
}
console.log(`\n${DRY ? "Se migrarían" : "Migradas"}: ${ok} · Con problemas: ${fail}`);
if (DRY) console.log("Si todo se ve bien, vuelve a correrlo sin --dry-run.");
