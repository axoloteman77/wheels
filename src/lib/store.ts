/* Capa de localStorage. Cuando exista backend, reemplaza estas funciones por llamadas a la API. */
import { POSTS } from "@/data/data";

export type Role = "admin" | "user";
export type UserRec = { id: string; name: string; handle: string; pass: string; role: Role; created: number };
export type PostRec = {
  id: string; uid: string; a: string; u: string; c: string; sc: string; tags: string[];
  ti: string; d: string; r: number; m: number; h: number; img: string; f: number; created: number; photo?: string;
};
export type NewPost = Pick<PostRec, "ti" | "d" | "c" | "sc" | "tags" | "h" | "img" | "photo">;

const K = { users: "ch_users", session: "ch_session", posts: "ch_posts" };
const ADMIN: UserRec = { id: "u-admin", name: "Administrador", handle: "admin", pass: "1234", role: "admin", created: 0 };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; }
}

export function loadUsers(): UserRec[] {
  let u = read<UserRec[]>(K.users, []);
  if (!u.some(x => x.role === "admin")) { u = [ADMIN, ...u]; write(K.users, u); }
  return u;
}
export const saveUsers = (u: UserRec[]) => write(K.users, u);

export function loadPosts(): PostRec[] {
  const p = read<PostRec[] | null>(K.posts, null);
  if (p) return p;
  const seed: PostRec[] = POSTS.map((s, i) => ({
    id: `seed-${i}`, uid: "seed", a: s.a, u: s.u, c: s.c, sc: s.sc, tags: s.tags, ti: s.ti, d: s.d,
    r: s.r, m: s.m, h: s.h, img: s.img, f: s.f, created: Date.now() - s.min * 60000,
  }));
  write(K.posts, seed);
  return seed;
}
export const savePosts = (p: PostRec[]) => write(K.posts, p);

export const loadSession = () => read<string | null>(K.session, null);
export function saveSession(id: string | null) {
  try { if (id) localStorage.setItem(K.session, JSON.stringify(id)); else localStorage.removeItem(K.session); } catch { /* sin acceso */ }
}

/* Última vez que el usuario abrió las notificaciones */
export const loadSeen = (uid: string) => read<number>(`ch_seen_${uid}`, 0);
export const saveSeen = (uid: string, t: number) => write(`ch_seen_${uid}`, t);

export function ago(t: number) {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return "hace un momento";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
}
