/* ÚNICA capa de datos: Supabase (Auth + Postgres con RLS).
   Los componentes no hablan con Supabase directamente: todo pasa por aquí o por AuthContext. */
import { supabase } from "@/lib/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { storedType } from "@/lib/image";
import { SUPPORT_EMAIL } from "@/lib/site";

export type Role = "admin" | "user";
export type UserRec = { id: string; name: string; handle: string; role: Role; created: number; avatar?: string; pub: boolean; banner?: string; theme?: string; suspended?: boolean };
export type PostRec = {
  id: string; uid: string; a: string; u: string; c: string; sc: string; tags: string[];
  ti: string; d: string; r: number; m: number; h: number; img: string; created: number; photo?: string;
  /* Venta: en venta, precio en Bs (opcional) y vendido */
  sale: boolean; price?: number; sold: boolean;
  /* c = categoría (autos, lego…), sc = subcategoría (1:64, Technic…), brand = marca opcional */
  brand?: string; soldAt?: number; soldPrice?: number;
  deletedAt?: number; // en la papelera desde (solo lo ve el dueño o el admin)
};
export type NewPost = Pick<PostRec, "ti" | "d" | "c" | "sc" | "tags" | "h" | "img" | "photo"> & { sale?: boolean; price?: number | null; brand?: string | null };
export type PostPatch = Pick<PostRec, "ti" | "d" | "c" | "sc" | "tags"> & { sale: boolean; price: number | null; sold: boolean; brand?: string | null };

/* Resultado de una operación: null = todo bien, texto = mensaje de error para mostrar */
export type Result = string | null;

const t = (iso: string) => new Date(iso).getTime();

/* Traduce los errores de Supabase/Postgres a algo que se pueda mostrar */
export function errMsg(e: { message?: string; code?: string } | null | undefined): Result {
  if (!e) return null;
  const m = e.message ?? "";
  // Se acabaron los correos del día (Brevo gratis: 300/día) o de la hora (Supabase): que escriban al soporte
  if (/email rate limit|over_email_send_rate_limit|error sending .*email/i.test(m) || e.code === "over_email_send_rate_limit")
    return `No pudimos enviarte el correo: llegamos al límite de envíos por hoy. Escríbenos a ${SUPPORT_EMAIL} y te ayudamos.`;
  if (/Invalid login credentials/i.test(m)) return "Correo o contraseña incorrectos.";
  if (/Email not confirmed/i.test(m)) return "Confirma tu correo antes de entrar (revisa tu bandeja).";
  if (/already registered|already been registered|already exists/i.test(m) || e.code === "user_already_exists" || e.code === "email_exists") return "Ya hay una cuenta con ese correo.";
  if (/Password should be/i.test(m)) return "La contraseña debe tener al menos 6 caracteres.";
  if (/should be different from the old/i.test(m) || e.code === "same_password") return "La nueva contraseña tiene que ser distinta de la anterior.";
  if (/Auth session missing|session_not_found/i.test(m)) return "El enlace expiró o ya se usó. Pide uno nuevo desde Iniciar sesión.";
  if (/banner_url|theme/i.test(m) && /column|schema cache/i.test(m)) return "Falta correr la migración de portada y colores en Supabase.";
  if (/Bucket not found/i.test(m)) return "Falta configurar el almacenamiento de fotos en Supabase (migración de Storage).";
  if (/mime type|not supported|invalid_mime/i.test(m)) return "Ese formato de imagen no está permitido. Usa JPG, PNG o WebP.";
  if (/exceeded|too large|payload/i.test(m)) return "La foto pesa demasiado (máximo 5 MB).";
  if (/rate limit/i.test(m)) return "Demasiados intentos. Espera un momento y prueba otra vez.";
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Sin conexión con el servidor. Revisa tu internet.";
  if (e.code === "23505") return "Eso ya existe.";
  if (e.code === "42501" || /row-level security/i.test(m)) return "No tienes permiso para hacer eso.";
  return m || "Algo salió mal. Prueba otra vez.";
}

/* ───────── Auth ───────── */

export const onAuth = (cb: (uid: string | null) => void) => {
  const { data } = supabase().auth.onAuthStateChange((_e, s) => cb(s?.user.id ?? null));
  return () => data.subscription.unsubscribe();
};

export async function signIn(email: string, pass: string): Promise<Result> {
  const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password: pass });
  return errMsg(error);
}

/* Devuelve "confirm" si Supabase pide confirmar el correo antes de entrar */
export async function signUp(name: string, handle: string, email: string, pass: string): Promise<Result | "confirm"> {
  if (await handleTaken(handle)) return "Ese usuario ya existe.";
  const { data, error } = await supabase().auth.signUp({
    email: email.trim(), password: pass,
    options: { data: { name, handle }, emailRedirectTo: `${location.origin}/auth/confirm?next=/` },
  });
  if (error) return /Database error/i.test(error.message) ? "Ese usuario ya existe." : errMsg(error);
  // Con "Confirm email" activo, Supabase no da error si el correo ya está registrado: devuelve un usuario
  // falso sin identidades (y no manda ningún correo). Lo detectamos para avisar en vez de decir "revisa tu correo".
  if (data.user && !data.session && data.user.identities?.length === 0) return "Ya hay una cuenta con ese correo. Inicia sesión o recupera tu contraseña.";
  return data.session ? null : "confirm";
}

export async function signOut() { await supabase().auth.signOut(); }

/* Envía el correo para restablecer la contraseña. Solo devuelve errores de red o de límite:
   nunca dice si la cuenta existe (Supabase tampoco lo revela). */
export async function requestPasswordReset(email: string): Promise<Result> {
  const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${location.origin}/auth/confirm?next=/auth/reset`,
  });
  if (!error) return null;
  return /rate limit|error sending|Failed to fetch|NetworkError|Load failed/i.test(error.message) ? errMsg(error) : null;
}

/* Cambia la contraseña del usuario con sesión (la de recuperación que abre /auth/confirm) */
export async function updatePassword(pass: string): Promise<Result> {
  const { error } = await supabase().auth.updateUser({ password: pass });
  return errMsg(error);
}

export async function handleTaken(h: string) {
  const { data } = await supabase().from("profiles").select("id").eq("handle", h).maybeSingle();
  return !!data;
}

/* ───────── Perfiles ───────── */

export type ProfileRow = { id: string; name: string; handle: string; role: Role; avatar_url: string | null; created_at: string; collection_public?: boolean; banner_url?: string | null; theme?: string | null; deleted_at?: string | null };
export const toUser = (r: ProfileRow): UserRec => ({
  id: r.id, name: r.name, handle: r.handle, role: r.role, created: t(r.created_at), avatar: r.avatar_url ?? undefined,
  pub: r.collection_public ?? true, // sin la migración de privacidad, todas son públicas
  banner: r.banner_url ?? undefined, theme: r.theme ?? undefined, suspended: !!r.deleted_at,
});

export async function listProfiles(sb: SupabaseClient = supabase()): Promise<UserRec[]> {
  const { data, error } = await sb.from("profiles").select("*").order("created_at");
  if (error) throw error;
  return (data as ProfileRow[]).map(toUser);
}

/* Sube una imagen del perfil a {uid}/{name}.jpg|gif en el bucket "posts" (cada uno escribe en su carpeta).
   ?v= evita que el navegador muestre la foto vieja. */
async function uploadProfileImage(uid: string, name: "avatar" | "banner", b: Blob): Promise<string | { err: string }> {
  const { ext, type } = storedType(b);
  const path = `${uid}/${name}.${ext}`;
  const up = await supabase().storage.from("posts").upload(path, b, { contentType: type, upsert: true });
  if (up.error) return { err: errMsg(up.error)! };
  // Si antes era .jpg y ahora .gif (o al revés), el archivo viejo sobra
  await supabase().storage.from("posts").remove([`${uid}/${name}.${ext === "gif" ? "jpg" : "gif"}`]).catch(() => null);
  return `${supabase().storage.from("posts").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
}

/* Edita nombre, usuario y (opcional) avatar, portada y paleta.
   Imágenes: Blob = nueva · null = quitar · undefined = sin cambios. theme: undefined = sin cambios. */
export type ProfilePatch = { name: string; handle: string; avatar?: Blob | null; banner?: Blob | null; theme?: string };
export async function updateProfile(uid: string, d: ProfilePatch): Promise<Partial<UserRec> | string> {
  const patch: { name: string; handle: string; avatar_url?: string | null; banner_url?: string | null; theme?: string } = { name: d.name, handle: d.handle };
  for (const k of ["avatar", "banner"] as const) {
    const v = d[k];
    if (v) {
      const url = await uploadProfileImage(uid, k, v);
      if (typeof url !== "string") return url.err;
      patch[`${k}_url`] = url;
    } else if (v === null) patch[`${k}_url`] = null; // el archivo puede quedar; se sobrescribe la próxima vez
  }
  if (d.theme !== undefined) patch.theme = d.theme;
  const { error } = await supabase().from("profiles").update(patch).eq("id", uid);
  if (error) return error.code === "23505" ? "Ese usuario ya existe." : errMsg(error)!;
  const out: Partial<UserRec> = { name: d.name, handle: d.handle };
  if (patch.avatar_url !== undefined) out.avatar = patch.avatar_url ?? undefined;
  if (patch.banner_url !== undefined) out.banner = patch.banner_url ?? undefined;
  if (patch.theme !== undefined) out.theme = patch.theme;
  return out;
}

/* Colección pública o privada (la RLS de collection_items la respeta) */
export async function setCollectionPublic(uid: string, pub: boolean): Promise<Result> {
  const { error } = await supabase().from("profiles").update({ collection_public: pub }).eq("id", uid);
  return errMsg(error);
}

export async function adminDeleteUser(id: string): Promise<Result> {
  const { error } = await supabase().rpc("admin_delete_user", { target: id });
  return errMsg(error);
}

/* ───────── Métricas del dashboard (RPC admin_metrics, solo admin) ───────── */

export type Metrics = {
  users: number; posts: number; respects: number; comments: number;
  newUsers: number; newPosts: number; activeWeek: number;
  activity: { day: string; posts: number; users: number }[]; // 14 días, el último es hoy (YYYY-MM-DD)
  top: { id: string; ti: string; c: string; a: string; score: number }[];
  channels: { c: string; n: number }[];
};
type MetricsRow = {
  users: number; posts: number; respects: number; comments: number;
  new_users: number; new_posts: number; active_week: number;
  activity: { day: string; posts: number; users: number }[] | null;
  top: { id: string; title: string; channel: string; author: string; score: number }[];
  channels: { channel: string; n: number }[];
};

/* Estadísticas del dashboard (solo admin): ventas, mercado, ofertas, lo más buscado, etiquetas, registros, top */
type CatN = { cat: string; sub: string; n: number; avg: number | null };
export type Stats = {
  soldByCat: CatN[]; onSale: number; soldMonth: number; soldTotal: number; soldMonthTotal: number; avgPrice: CatN[];
  offers: { pending: number; accepted: number; rejected: number; withdrawn: number; posts_with_offers: number; posts_sold: number };
  wanted: { id: string; title: string; cat: string; sub: string; n: number; on_sale: boolean }[];
  wantedByCat: { cat: string; n: number }[];
  tags: { tag: string; now: number; prev: number }[];
  signups: { day: string; n: number }[]; unconfirmed: number;
  topUsers: { id: string; name: string; handle: string; posts: number; comments: number; sold: number; score: number }[];
};
export async function adminStats(): Promise<Stats> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const { data, error } = await supabase().rpc("admin_stats", { tz });
  if (error) throw new Error(/admin_stats/.test(error.message) && /function|schema cache/i.test(error.message) ? "Falta correr la migración de categorías y ventas en Supabase." : errMsg(error)!);
  const r = data as Record<string, unknown>;
  const num = (v: unknown) => Number(v ?? 0);
  return {
    soldByCat: r.sold_by_cat as CatN[], onSale: num(r.on_sale), soldMonth: num(r.sold_month),
    soldTotal: num(r.sold_total), soldMonthTotal: num(r.sold_month_total), avgPrice: r.avg_price as CatN[],
    offers: r.offers as Stats["offers"], wanted: r.wanted as Stats["wanted"], wantedByCat: r.wanted_by_cat as Stats["wantedByCat"],
    tags: r.tags as Stats["tags"], signups: r.signups as Stats["signups"], unconfirmed: num(r.unconfirmed), topUsers: r.top_users as Stats["topUsers"],
  };
}

/* Uso del plan gratis (solo admin). Límites del plan Free de Supabase y de Brevo. */
export type Usage = { dbBytes: number; storageBytes: number; files: number; users: number; mau: number; emailsToday: number; emailsHour: number };
export const LIMITS = { dbBytes: 500 * 1024 ** 2, storageBytes: 1024 ** 3, mau: 50000, emailsDay: 300, emailsHour: 30 };
export async function adminUsage(): Promise<Usage> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const { data, error } = await supabase().rpc("admin_usage", { tz });
  if (error) throw new Error(/admin_usage/.test(error.message) && /function|schema cache/i.test(error.message) ? "Falta correr la migración de uso en Supabase." : errMsg(error)!);
  const r = data as Record<string, number>;
  return { dbBytes: r.db_bytes, storageBytes: r.storage_bytes, files: r.storage_files, users: r.users, mau: r.mau, emailsToday: r.emails_today, emailsHour: r.emails_hour };
}

/* ───────── Calificación de la página (sin cuenta; una por persona) ───────── */
export async function rateSite(name: string, stars: number, comment: string): Promise<{ err: Result; updated?: boolean }> {
  const { data, error } = await supabase().rpc("rate_site", { p_name: name, p_stars: stars, p_comment: comment });
  if (error) return { err: /rate_site/.test(error.message) && /function|schema cache/i.test(error.message) ? "Las calificaciones todavía no están activas." : errMsg(error) };
  return { err: null, updated: data === "updated" };
}
export type RatingRec = { id: number; name: string; stars: number; comment: string | null; at: string };
export type Ratings = { avg: number | null; n: number; dist: { stars: number; n: number }[]; latest: RatingRec[] };
export async function adminRatings(): Promise<Ratings> {
  const { data, error } = await supabase().rpc("admin_ratings");
  if (error) throw new Error(/admin_ratings/.test(error.message) && /function|schema cache/i.test(error.message) ? "Falta correr la migración de calificaciones en Supabase." : errMsg(error)!);
  const d = data as Ratings;
  return { avg: d.avg == null ? null : Number(d.avg), n: Number(d.n), dist: d.dist.map(x => ({ stars: x.stars, n: Number(x.n) })), latest: d.latest };
}
export async function deleteRating(id: number): Promise<Result> {
  const { error } = await supabase().rpc("admin_delete_rating", { target: id });
  return errMsg(error);
}

/* Velocidad real (Core Web Vitals): p75 por métrica, por dispositivo y por tipo de página */
export type VitalName = "LCP" | "INP" | "CLS";
export type VitalRow = { name: VitalName; p75: number; n: number; device?: "mobile" | "desktop"; page?: string };
export type Vitals = { all: VitalRow[]; device: VitalRow[]; pages: VitalRow[] };
export async function adminVitals(days = 7): Promise<Vitals> {
  const { data, error } = await supabase().rpc("admin_vitals", { days });
  if (error) throw new Error(/admin_vitals/.test(error.message) && /function|schema cache/i.test(error.message) ? "Falta correr la migración de velocidad en Supabase." : errMsg(error)!);
  const d = data as Vitals;
  const num = (r: VitalRow) => ({ ...r, p75: Number(r.p75), n: Number(r.n) });
  return { all: d.all.map(num), device: d.device.map(num), pages: d.pages.map(num) };
}

/* Se pasa la zona horaria del navegador para que "hoy" y los días del gráfico sean los del admin */
export async function adminMetrics(): Promise<Metrics> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const { data, error } = await supabase().rpc("admin_metrics", { tz });
  if (error) throw new Error(errMsg(error)!);
  const r = data as MetricsRow;
  return {
    users: r.users, posts: r.posts, respects: r.respects, comments: r.comments,
    newUsers: r.new_users, newPosts: r.new_posts, activeWeek: r.active_week,
    activity: r.activity ?? [],
    top: r.top.map(t => ({ id: t.id, ti: t.title, c: t.channel, a: t.author, score: t.score })),
    channels: r.channels.map(x => ({ c: x.channel, n: x.n })),
  };
}

/* ───────── Publicaciones ───────── */

export const POST_SEL = "*, author:profiles!posts_user_id_fkey(name, handle), respects(count), comments(count)";
export type PostRow = {
  id: string; user_id: string | null; author_name: string | null; author_handle: string | null;
  channel: string; scale: string; tags: string[]; title: string; body: string; hue: number; img: string;
  photo: string | null; created_at: string;
  for_sale?: boolean; price?: number | string | null; sold?: boolean; // sin la migración de ventas no vienen
  brand?: string | null; sold_at?: string | null; sold_price?: number | string | null; deleted_at?: string | null;
  author: { name: string; handle: string } | null;
  respects: { count: number }[]; comments: { count: number }[];
};
export const toPost = (r: PostRow): PostRec => ({
  id: r.id, uid: r.user_id ?? "seed",
  a: r.author?.name ?? r.author_name ?? "Coleccionista",
  u: `@${r.author?.handle ?? r.author_handle ?? "anon"}`,
  c: r.channel, sc: r.scale, tags: r.tags, ti: r.title, d: r.body, h: r.hue, img: r.img,
  photo: r.photo ?? undefined, created: t(r.created_at),
  r: r.respects[0]?.count ?? 0, m: r.comments[0]?.count ?? 0,
  sale: !!r.for_sale, price: r.price == null ? undefined : Number(r.price), sold: !!r.sold,
  brand: r.brand ?? undefined, soldAt: r.sold_at ? t(r.sold_at) : undefined, soldPrice: r.sold_price == null ? undefined : Number(r.sold_price),
  deletedAt: r.deleted_at ? t(r.deleted_at) : undefined,
});

/* Publicaciones, de la más nueva a la más vieja. limit = solo las primeras (carga rápida inicial). */
export async function listPosts(limit?: number, sb: SupabaseClient = supabase()): Promise<PostRec[]> {
  let q = sb.from("posts").select(POST_SEL).is("deleted_at", null).order("created_at", { ascending: false });
  if (limit) q = q.limit(limit);
  const { data, error } = await q;
  if (error) throw error;
  return (data as unknown as PostRow[]).map(toPost);
}

/* ───────── Fotos en Storage ─────────
   Bucket público "posts", ruta {user_id}/{post_id}.jpg (o .gif si es animado); posts.photo guarda la URL pública.
   Las fotos viejas siguen en posts.photo como base64 (data:...) y se muestran igual. */
const BUCKET = "posts";
const PUB = `/storage/v1/object/public/${BUCKET}/`;

/* Ruta dentro del bucket a partir de la URL pública (null si es base64 u otra URL) */
function photoPath(photo: string | null | undefined): string | null {
  const i = photo?.indexOf(PUB) ?? -1;
  return i < 0 ? null : decodeURIComponent(photo!.slice(i + PUB.length).split("?")[0]);
}

export async function createPost(uid: string, p: NewPost, file?: Blob): Promise<PostRec | string> {
  const id = crypto.randomUUID();
  let photo = p.photo ?? null;
  let path: string | null = null;
  if (file) {
    const { ext, type } = storedType(file);
    path = `${uid}/${id}.${ext}`;
    const up = await supabase().storage.from(BUCKET).upload(path, file, { contentType: type, upsert: false });
    if (up.error) return errMsg(up.error)!;
    photo = supabase().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }
  const { data, error } = await supabase().from("posts").insert({
    id, user_id: uid, channel: p.c, scale: p.sc, tags: p.tags, title: p.ti, body: p.d, hue: p.h, img: p.img, photo,
    ...(p.sale ? { for_sale: true, price: p.price ?? null } : {}), // así publicar sigue andando sin la migración de ventas
    ...(p.brand ? { brand: p.brand } : {}),
  }).select(POST_SEL).single();
  if (error) {
    // Sin post no tiene sentido dejar la foto huérfana
    if (path) await supabase().storage.from(BUCKET).remove([path]);
    return errMsg(error)!;
  }
  return toPost(data as unknown as PostRow);
}

/* Edita una publicación propia. file: foto nueva (reemplaza la anterior en Storage). */
export async function updatePost(uid: string, id: string, p: PostPatch, file?: Blob): Promise<PostRec | string> {
  const patch: Record<string, unknown> = { title: p.ti, body: p.d, channel: p.c, scale: p.sc, tags: p.tags, for_sale: p.sale, price: p.sale ? p.price : null, sold: p.sale && p.sold };
  if (p.brand !== undefined) patch.brand = p.brand;
  if (file) {
    const { ext, type } = storedType(file);
    const path = `${uid}/${id}.${ext}`;
    const up = await supabase().storage.from(BUCKET).upload(path, file, { contentType: type, upsert: true });
    if (up.error) return errMsg(up.error)!;
    await supabase().storage.from(BUCKET).remove([`${uid}/${id}.${ext === "gif" ? "jpg" : "gif"}`]).catch(() => null);
    patch.photo = `${supabase().storage.from(BUCKET).getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
  }
  const { data, error } = await supabase().from("posts").update(patch).eq("id", id).select(POST_SEL).maybeSingle();
  if (error) return /for_sale|price|sold|brand|posts_category_check/.test(error.message) && /column|schema cache/i.test(error.message)
    ? "Falta correr la migración de categorías y ventas en Supabase." : errMsg(error)!;
  if (!data) return "No tienes permiso para editarla.";
  return toPost(data as unknown as PostRow);
}

/* ───────── Contacto (WhatsApp) y ofertas ─────────
   contacts es privado (solo el dueño). El vendedor recibe el número del comprador con offer_phone() al aceptar. */
export async function getMyPhone(uid: string): Promise<string | null> {
  const { data } = await supabase().from("contacts").select("phone").eq("user_id", uid).maybeSingle();
  return (data as { phone: string } | null)?.phone ?? null;
}
export async function saveMyPhone(uid: string, phone: string): Promise<Result> {
  const { error } = await supabase().from("contacts").upsert({ user_id: uid, phone, updated_at: new Date().toISOString() });
  return errMsg(error);
}

export type OfferStatus = "pending" | "accepted" | "rejected" | "withdrawn";
export type OfferRec = { id: string; postId: string; buyer: string; seller: string; amount: number; message: string; status: OfferStatus; created: number };
type OfferRow = { id: string; post_id: string; buyer_id: string; seller_id: string; amount: number | string; message: string; status: OfferStatus; created_at: string };
const toOffer = (r: OfferRow): OfferRec => ({ id: r.id, postId: r.post_id, buyer: r.buyer_id, seller: r.seller_id, amount: Number(r.amount), message: r.message, status: r.status, created: t(r.created_at) });

/* Ofertas de una publicación (la RLS devuelve todas si soy el vendedor, o solo las mías si soy comprador) */
export async function listOffers(postId: string): Promise<OfferRec[]> {
  const { data, error } = await supabase().from("offers").select("*").eq("post_id", postId).order("created_at", { ascending: false });
  if (error) throw error;
  return (data as OfferRow[]).map(toOffer);
}
export async function createOffer(uid: string, p: PostRec, amount: number, message: string): Promise<OfferRec | string> {
  const { data, error } = await supabase().from("offers")
    .insert({ post_id: p.id, buyer_id: uid, seller_id: p.uid, amount, message }).select("*").single();
  if (error) return error.code === "23505" ? "Ya tienes una oferta abierta por esta pieza." : errMsg(error)!;
  return toOffer(data as OfferRow);
}
export async function setOfferStatus(id: string, status: OfferStatus): Promise<Result> {
  const { error } = await supabase().from("offers").update({ status }).eq("id", id);
  return errMsg(error);
}
export async function offerPhone(id: string): Promise<string | null> {
  const { data } = await supabase().rpc("offer_phone", { offer: id });
  return (data as string | null) ?? null;
}

/* ───────── Papelera (30 días) ─────────
   Borrar una publicación propia la manda a la papelera; el dueño la restaura desde su perfil.
   El admin manda a la papelera publicaciones ajenas y suspende usuarios; pasados 30 días se borran para siempre. */
export const TRASH_DAYS = 30;
export const daysLeft = (deletedAt: number) => Math.max(0, TRASH_DAYS - Math.floor((Date.now() - deletedAt) / 86400000));

const trashErr = (e: { message?: string } | null) =>
  e && /trash_my_post|admin_trash|admin_suspend|admin_purge|deleted_at/.test(e.message ?? "") && /function|column|schema cache/i.test(e.message ?? "")
    ? "Falta correr la migración de la papelera en Supabase." : errMsg(e);

export async function removePost(id: string, asAdmin = false): Promise<Result> {
  const { error } = asAdmin
    ? await supabase().rpc("admin_trash_post", { target: id })
    : await supabase().rpc("trash_my_post", { target: id });
  return trashErr(error);
}
export async function restorePost(id: string, asAdmin = false): Promise<Result> {
  const { error } = asAdmin
    ? await supabase().rpc("admin_trash_post", { target: id, restore: true })
    : await supabase().rpc("trash_my_post", { target: id, restore: true });
  return trashErr(error);
}
/* Mi papelera: lo que borré yo (lo que quitó el equipo no se puede restaurar) */
export async function listMyTrash(uid: string): Promise<PostRec[]> {
  const { data, error } = await supabase().from("posts").select(POST_SEL)
    .eq("user_id", uid).eq("trashed_by", "owner").not("deleted_at", "is", null).order("deleted_at", { ascending: false });
  if (error) return [];
  return (data as unknown as PostRow[]).map(toPost);
}
export async function suspendUser(id: string, restore = false): Promise<Result> {
  const { error } = await supabase().rpc("admin_suspend_user", { target: id, restore });
  return trashErr(error);
}
export type TrashRec = {
  posts: { id: string; title: string; photo: string | null; deleted_at: string; trashed_by: string | null; author: string; handle: string }[];
  users: { id: string; name: string; handle: string; avatar_url: string | null; deleted_at: string; posts: number }[];
};
export async function adminTrash(): Promise<TrashRec> {
  const { data, error } = await supabase().rpc("admin_trash");
  if (error) throw new Error(trashErr(error)!);
  return data as TrashRec;
}
/* Borra para siempre lo vencido y sus fotos de Storage. Devuelve cuántas cosas borró. */
export async function adminPurge(): Promise<{ posts: number; users: number; files: number }> {
  const { data, error } = await supabase().rpc("admin_purge", { days: TRASH_DAYS });
  if (error) throw new Error(trashErr(error)!);
  const r = data as { photos: string[]; orphans?: string[]; posts: number; users: number };
  const paths = [...r.photos.map(photoPath).filter((x): x is string => !!x), ...(r.orphans ?? [])];
  if (paths.length) await supabase().storage.from(BUCKET).remove(paths);
  return { posts: r.posts, users: r.users, files: paths.length };
}

/* ───────── Respect ───────── */

/* Ids de los posts a los que el usuario ya dio Respect */
export async function listMyRespects(uid: string): Promise<string[]> {
  const { data, error } = await supabase().from("respects").select("post_id").eq("user_id", uid);
  if (error) throw error;
  return (data as { post_id: string }[]).map(r => r.post_id);
}

export async function giveRespect(uid: string, postId: string): Promise<Result> {
  const { error } = await supabase().from("respects").insert({ user_id: uid, post_id: postId });
  // 23505 = ya estaba marcado (p. ej. desde otra pestaña): el resultado es el mismo
  return error?.code === "23505" ? null : errMsg(error);
}

export async function removeRespect(uid: string, postId: string): Promise<Result> {
  const { error } = await supabase().from("respects").delete().eq("user_id", uid).eq("post_id", postId);
  return errMsg(error);
}

/* ───────── Comentarios ───────── */

export type CommentRec = { id: string; postId: string; uid: string; a: string; u: string; body: string; created: number };
const COMMENT_SEL = "id, post_id, user_id, body, created_at, author:profiles!comments_user_id_fkey(name, handle)";
type CommentRow = {
  id: string; post_id: string; user_id: string; body: string; created_at: string;
  author: { name: string; handle: string } | null;
};
const toComment = (r: CommentRow): CommentRec => ({
  id: r.id, postId: r.post_id, uid: r.user_id, body: r.body, created: t(r.created_at),
  a: r.author?.name ?? "Coleccionista", u: `@${r.author?.handle ?? "anon"}`,
});

/* Comentarios de un post, del más antiguo al más nuevo */
export async function listComments(postId: string): Promise<CommentRec[]> {
  const { data, error } = await supabase().from("comments").select(COMMENT_SEL).eq("post_id", postId).order("created_at");
  if (error) throw error;
  return (data as unknown as CommentRow[]).map(toComment);
}

export async function addComment(uid: string, postId: string, body: string): Promise<CommentRec | string> {
  const { data, error } = await supabase().from("comments").insert({ user_id: uid, post_id: postId, body: body.trim() })
    .select(COMMENT_SEL).single();
  if (error) return errMsg(error)!;
  return toComment(data as unknown as CommentRow);
}

export async function removeComment(id: string): Promise<Result> {
  const { error, count } = await supabase().from("comments").delete({ count: "exact" }).eq("id", id);
  return error ? errMsg(error) : count === 0 ? "No tienes permiso para borrar ese comentario." : null;
}

/* ───────── Seguir ───────── */

/* Ids de los perfiles que sigue el usuario */
export async function listMyFollows(uid: string): Promise<string[]> {
  const { data, error } = await supabase().from("follows").select("following_id").eq("follower_id", uid);
  if (error) throw error;
  return (data as { following_id: string }[]).map(r => r.following_id);
}

export async function follow(uid: string, target: string): Promise<Result> {
  const { error } = await supabase().from("follows").insert({ follower_id: uid, following_id: target });
  // 23505 = ya lo seguía (p. ej. desde otra pestaña): el resultado es el mismo
  return error?.code === "23505" ? null : errMsg(error);
}

export async function unfollow(uid: string, target: string): Promise<Result> {
  const { error } = await supabase().from("follows").delete().eq("follower_id", uid).eq("following_id", target);
  return errMsg(error);
}

/* Seguidores y seguidos de un perfil. Los seguidores no cuentan a `viewer`:
   la interfaz suma el follow propio desde el estado optimista. */
export async function followCounts(id: string, viewer: string | null): Promise<{ followers: number; following: number }> {
  const db = supabase();
  let fq = db.from("follows").select("*", { count: "exact", head: true }).eq("following_id", id);
  if (viewer) fq = fq.neq("follower_id", viewer);
  const [a, b] = await Promise.all([fq, db.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", id)]);
  if (a.error) throw a.error;
  if (b.error) throw b.error;
  return { followers: a.count ?? 0, following: b.count ?? 0 };
}

/* ───────── Colección (lo tengo / wishlist) ───────── */

export type Kind = "owned" | "wishlist";
/* Pieza de la colección. name/meta/state/hue/img son una copia del post: la pieza sigue aunque el post se borre */
export type ItemRec = {
  id: string; kind: Kind; postId: string | null; name: string; meta: string; state: string; h: number; img: string; created: number;
};
type ItemRow = {
  id: string; kind: Kind; post_id: string | null; name: string; meta: string; state: string; hue: number; img: string; created_at: string;
};
const toItem = (r: ItemRow): ItemRec => ({
  id: r.id, kind: r.kind, postId: r.post_id, name: r.name, meta: r.meta, state: r.state, h: r.hue, img: r.img, created: t(r.created_at),
});

/* Copia de un post como pieza de colección (sin id ni fecha, que pone la base) */
export const itemFromPost = (p: PostRec, kind: Kind): Omit<ItemRec, "id" | "created"> => ({
  kind, postId: p.id, name: (p.img || p.ti).slice(0, 120), meta: p.sc, state: p.tags[0] ?? "", h: p.h,
  // Solo URLs: una foto en base64 se lee del post para no duplicarla
  img: p.photo && /^https?:/.test(p.photo) ? p.photo : "",
});

export async function listMyItems(uid: string): Promise<ItemRec[]> {
  const { data, error } = await supabase().from("collection_items").select("*").eq("user_id", uid).order("created_at", { ascending: false });
  if (error) throw error;
  return (data as ItemRow[]).map(toItem);
}

/* Colección de otro usuario: si es privada, la RLS devuelve una lista vacía */
export async function listItemsOf(uid: string): Promise<ItemRec[]> {
  return listMyItems(uid);
}

export async function addItem(uid: string, it: Omit<ItemRec, "id" | "created">): Promise<ItemRec | string> {
  // upsert: si ya estaba (p. ej. desde otra pestaña) devuelve la fila existente en vez de fallar
  const { data, error } = await supabase().from("collection_items").upsert({
    user_id: uid, kind: it.kind, post_id: it.postId, name: it.name, meta: it.meta, state: it.state, hue: it.h, img: it.img,
  }, { onConflict: "user_id,post_id,kind" }).select().single();
  if (error) return errMsg(error)!;
  return toItem(data as ItemRow);
}

export async function removeItem(uid: string, postId: string, kind: Kind): Promise<Result> {
  const { error } = await supabase().from("collection_items").delete().eq("user_id", uid).eq("post_id", postId).eq("kind", kind);
  return errMsg(error);
}

/* ───────── Notificaciones ─────────
   Se calculan al vuelo (sin tabla propia): Respect y comentarios en mis posts, y gente que me empezó a seguir.
   Los nombres y títulos los pone la interfaz con los perfiles y posts que ya tiene cargados. */
export type NotifRec = { id: string; kind: "respect" | "comment" | "follow" | "offer" | "offer_ok" | "offer_no"; who: string; postId?: string; body?: string; created: number };

export async function listNotifications(uid: string, myPostIds: string[]): Promise<NotifRec[]> {
  const db = supabase();
  const ids = myPostIds.slice(0, 200); // los más recientes alcanzan para las últimas notificaciones
  const none = Promise.resolve({ data: [], error: null });
  const [r, c, f] = await Promise.all([
    ids.length ? db.from("respects").select("user_id, post_id, created_at").in("post_id", ids).neq("user_id", uid)
      .order("created_at", { ascending: false }).limit(20) : none,
    ids.length ? db.from("comments").select("id, user_id, post_id, body, created_at").in("post_id", ids).neq("user_id", uid)
      .order("created_at", { ascending: false }).limit(20) : none,
    db.from("follows").select("follower_id, created_at").eq("following_id", uid).order("created_at", { ascending: false }).limit(20),
  ]);
  const err = r.error ?? c.error ?? f.error;
  if (err) throw err;
  // Ofertas: nuevas (soy vendedor) y respuestas (soy comprador). Si falta la migración de ventas, se ignoran.
  const [os, ob] = await Promise.all([
    db.from("offers").select("id, post_id, buyer_id, amount, created_at").eq("seller_id", uid).eq("status", "pending").order("created_at", { ascending: false }).limit(20),
    db.from("offers").select("id, post_id, seller_id, amount, status, updated_at").eq("buyer_id", uid).in("status", ["accepted", "rejected"]).order("updated_at", { ascending: false }).limit(20),
  ]);
  const out: NotifRec[] = [
    ...((os.error ? [] : os.data) as { id: string; post_id: string; buyer_id: string; amount: number; created_at: string }[]).map(x => ({
      id: `o-${x.id}`, kind: "offer" as const, who: x.buyer_id, postId: x.post_id, body: `Bs ${Number(x.amount)}`, created: t(x.created_at) })),
    ...((ob.error ? [] : ob.data) as { id: string; post_id: string; seller_id: string; amount: number; status: string; updated_at: string }[]).map(x => ({
      id: `a-${x.id}`, kind: (x.status === "accepted" ? "offer_ok" : "offer_no") as NotifRec["kind"], who: x.seller_id, postId: x.post_id, body: `Bs ${Number(x.amount)}`, created: t(x.updated_at) })),
    ...(r.data as { user_id: string; post_id: string; created_at: string }[]).map(x => ({
      id: `r-${x.user_id}-${x.post_id}`, kind: "respect" as const, who: x.user_id, postId: x.post_id, created: t(x.created_at) })),
    ...(c.data as { id: string; user_id: string; post_id: string; body: string; created_at: string }[]).map(x => ({
      id: `c-${x.id}`, kind: "comment" as const, who: x.user_id, postId: x.post_id, body: x.body, created: t(x.created_at) })),
    ...(f.data as { follower_id: string; created_at: string }[]).map(x => ({
      id: `f-${x.follower_id}`, kind: "follow" as const, who: x.follower_id, created: t(x.created_at) })),
  ];
  return out.sort((a, b) => b.created - a.created).slice(0, 20);
}

/* Última vez que el usuario abrió las notificaciones (estado de interfaz, se queda en el navegador) */
function read<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
export const loadSeen = (uid: string) => read<number>(`ch_seen_${uid}`, 0);
export const saveSeen = (uid: string, v: number) => { try { localStorage.setItem(`ch_seen_${uid}`, JSON.stringify(v)); } catch { /* sin acceso */ } };

export function ago(v: number) {
  const m = Math.max(0, Math.round((Date.now() - v) / 60000));
  if (m < 1) return "hace un momento";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
}

/* ───────── Denuncias ─────────
   Cualquiera con sesión denuncia una publicación o un usuario; solo el admin las ve (RLS). */
export const REPORT_REASONS = [
  { id: "spam", label: "Spam o publicidad" },
  { id: "estafa", label: "Estafa o fraude" },
  { id: "ofensivo", label: "Contenido ofensivo" },
  { id: "falso", label: "Pieza falsa o réplica" },
  { id: "enganoso", label: "Información engañosa" },
  { id: "otro", label: "Otro" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["id"];
export type ReportRec = {
  id: string; reporter: string; postId?: string; userId?: string; reason: ReportReason; details: string;
  status: "open" | "resolved" | "dismissed"; created: number;
};

export async function reportContent(uid: string, target: { postId?: string; userId?: string }, reason: ReportReason, details: string): Promise<Result> {
  const { error } = await supabase().from("reports").insert({
    reporter_id: uid, post_id: target.postId ?? null, user_id: target.userId ?? null, reason, details: details.trim(),
  });
  if (!error) return null;
  if (error.code === "23505") return "Ya lo denunciaste. Lo estamos revisando.";
  if (/reports/.test(error.message) && /relation|schema cache/i.test(error.message)) return "Falta correr la migración de denuncias en Supabase.";
  return errMsg(error);
}

export async function listReports(): Promise<ReportRec[]> {
  const { data, error } = await supabase().from("reports").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) throw new Error(/reports/.test(error.message) && /relation|schema cache/i.test(error.message) ? "Falta correr la migración de denuncias en Supabase." : errMsg(error)!);
  return (data as { id: string; reporter_id: string; post_id: string | null; user_id: string | null; reason: ReportReason; details: string; status: ReportRec["status"]; created_at: string }[])
    .map(r => ({ id: r.id, reporter: r.reporter_id, postId: r.post_id ?? undefined, userId: r.user_id ?? undefined, reason: r.reason, details: r.details, status: r.status, created: t(r.created_at) }));
}

export async function setReportsStatus(ids: string[], status: ReportRec["status"]): Promise<Result> {
  const { error } = await supabase().from("reports")
    .update({ status, resolved_at: status === "open" ? null : new Date().toISOString() }).in("id", ids);
  return errMsg(error);
}
