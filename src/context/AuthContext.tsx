"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "@/context/AppContext";
import { checkHandle, checkName, checkSignup, normHandle } from "@/lib/validate";
import {
  addItem, suspendUser, setCollectionPublic, updateProfile, handleTaken, follow, listMyFollows, unfollow, createPost, itemFromPost, listMyItems, removeItem, giveRespect, listMyRespects, listPosts, listProfiles, onAuth, removePost, removeRespect, signIn, signOut, signUp, errMsg,
  type ItemRec, type Kind, type NewPost, type PostRec, type Result, type UserRec,
  type ProfilePatch, type PostPatch, updatePost,
} from "@/lib/store";
import { applyTheme } from "@/lib/theme";
import { SUPPORT_EMAIL } from "@/lib/site";

type Ctx = {
  ready: boolean; user: UserRec | null; users: UserRec[]; posts: PostRec[];
  /* false mientras solo están las primeras publicaciones (el resto se carga en segundo plano) */
  allPosts: boolean;
  login: (email: string, pass: string) => Promise<Result>;
  /* "confirm" = la cuenta se creó pero hay que confirmar el correo */
  register: (name: string, handle: string, email: string, pass: string) => Promise<Result | "confirm">;
  logout: () => Promise<void>;
  addPost: (p: NewPost, file?: Blob) => Promise<Result>;
  deletePost: (id: string) => Promise<Result>;
  deleteUser: (id: string) => Promise<Result>;
  /* Posts a los que el usuario actual ya dio Respect */
  respected: Set<string>;
  toggleRespect: (id: string) => Promise<Result>;
  /* Colección del usuario actual (collection_items) y sus contadores */
  items: ItemRec[]; owned: number; wish: number;
  has: (postId: string, kind: Kind) => boolean;
  toggleItem: (p: PostRec, kind: Kind) => Promise<Result>;
  /* Perfiles que sigue el usuario actual (follows) */
  following: Set<string>;
  toggleFollow: (id: string) => Promise<Result>;
  /* Ajusta el contador de comentarios (comments(count)) de un post tras comentar o borrar */
  bumpComments: (id: string, d: number) => void;
  reload: () => Promise<void>;
  /* true si falló la última carga de datos (para mostrar "Reintentar") */
  loadErr: boolean;
  setPublic: (pub: boolean) => Promise<Result>;
  /* Edita mi perfil (nombre, usuario, avatar: Blob = nueva, null = quitar, undefined = igual) */
  saveProfile: (d: ProfilePatch) => Promise<Result>;
  /* Foto de perfil de un usuario por id (undefined = iniciales) */
  avatarOf: (uid: string) => string | undefined;
  /* Diálogo de publicar: true = nueva, PostRec = editar esa publicación */
  postOpen: boolean | PostRec; setPostOpen: (v: boolean | PostRec) => void;
  editPost: (id: string, d: PostPatch, file?: Blob) => Promise<Result>;
};
const C = createContext<Ctx | null>(null);

export function useAuth() {
  const c = useContext(C);
  if (!c) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return c;
}

const FIRST = 10; // publicaciones de la primera carga (el resto llega en segundo plano)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { say } = useApp();
  // undefined = todavía no sabemos si hay sesión
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  const [loadedFor, setLoadedFor] = useState<string | null | undefined>(undefined);
  const [users, setUsers] = useState<UserRec[]>([]);
  const [posts, setPosts] = useState<PostRec[]>([]);
  const [respected, setRespected] = useState<Set<string>>(() => new Set());
  const [items, setItems] = useState<ItemRec[]>([]);
  const [following, setFollowing] = useState<Set<string>>(() => new Set());
  const [postOpen, setPostOpen] = useState<boolean | PostRec>(false);
  const [loadErr, setLoadErr] = useState(false);
  const pending = useRef(new Set<string>());

  useEffect(() => onAuth(setUid), []);

  const [allFor, setAllFor] = useState<string | null | undefined>(undefined); // sesión para la que ya están todas
  const allPosts = uid !== undefined && allFor === uid;
  const fetchAll = useCallback((id: string | null, limit?: number) =>
    Promise.all([listProfiles(), listPosts(limit), id ? listMyRespects(id) : Promise.resolve([]), id ? listMyItems(id) : Promise.resolve([]), id ? listMyFollows(id) : Promise.resolve([])] as const), []);

  // Cada vez que cambia la sesión: primero las 20 publicaciones más nuevas (la app se muestra ya)
  // y después todas en segundo plano. Si en el medio publico o borro algo, se mantiene.
  useEffect(() => {
    if (uid === undefined) return;
    let live = true;
    fetchAll(uid, FIRST)
      .then(([u, p, r, i, f]) => {
        if (!live) return;
        setUsers(u); setPosts(p); setRespected(new Set(r)); setItems(i); setFollowing(new Set(f)); setLoadErr(false);
        if (p.length < FIRST) { setAllFor(uid); return; }
        listPosts().then(all => {
          if (!live) return;
          setPosts(cur => {
            const gone = new Set(p.map(x => x.id).filter(id => !cur.some(c => c.id === id))); // borrados mientras tanto
            const fresh = cur.filter(c => !p.some(x => x.id === c.id));                         // publicados mientras tanto
            return [...fresh, ...all.filter(x => !gone.has(x.id) && !fresh.some(c => c.id === x.id))];
          });
          setAllFor(uid);
        }, () => { if (live) setAllFor(uid); });
      })
      .catch(e => { if (live) { setLoadErr(true); say(`No se pudieron cargar los datos: ${errMsg(e)}`); } })
      .finally(() => { if (live) setLoadedFor(uid); });
    return () => { live = false; };
  }, [uid, fetchAll, say]);

  const reload = useCallback(async () => {
    try { const [u, p, r, i, f] = await fetchAll(uid ?? null); setUsers(u); setPosts(p); setRespected(new Set(r)); setItems(i); setFollowing(new Set(f)); setLoadErr(false); setAllFor(uid); }
    catch (e) { setLoadErr(true); say(`No se pudieron cargar los datos: ${errMsg(e as Error)}`); }
  }, [uid, fetchAll, say]);

  const ready = uid !== undefined && loadedFor === uid;

  // Optimista: cambia al instante y vuelve si el servidor dice que no
  const setPublic = async (pub: boolean): Promise<Result> => {
    if (!uid) return "Inicia sesión.";
    setUsers(us => us.map(u => u.id === uid ? { ...u, pub } : u));
    const err = await setCollectionPublic(uid, pub);
    if (err) { setUsers(us => us.map(u => u.id === uid ? { ...u, pub: !pub } : u)); say(err); }
    return err;
  };
  const user = uid ? users.find(u => u.id === uid) ?? null : null;
  // Cuenta suspendida por el equipo: se cierra la sesión con un aviso
  const suspended = !!user?.suspended;
  useEffect(() => {
    if (!suspended) return;
    signOut().then(() => say(`Tu cuenta está suspendida. Para recuperarla escríbenos a ${SUPPORT_EMAIL}`));
  }, [suspended, say]);
  // Mi paleta pinta toda la app (sin sesión: la de por defecto). Se espera a saber quién es
  // para no pisar la paleta guardada que ya pintó la pantalla de carga.
  const myTheme = user?.theme;
  useEffect(() => { if (ready) applyTheme(myTheme); }, [ready, myTheme]);

  const saveProfile = async (d: ProfilePatch): Promise<Result> => {
    if (!uid || !user) return "Inicia sesión.";
    const bad = checkName(d.name) ?? checkHandle(d.handle);
    if (bad) return bad;
    const name = d.name.trim(), handle = normHandle(d.handle);
    if (handle !== user.handle && await handleTaken(handle)) return "Ese usuario ya existe.";
    const res = await updateProfile(uid, { ...d, name, handle });
    if (typeof res === "string") return res;
    setUsers(us => us.map(u => u.id === uid ? { ...u, ...res } : u));
    // Mis posts muestran mi nombre y @usuario: se actualizan sin recargar
    setPosts(ps => ps.map(p => p.uid === uid ? { ...p, a: name, u: `@${handle}` } : p));
    return null;
  };
  const avatarOf = (id: string) => users.find(u => u.id === id)?.avatar;

  const login = (email: string, pass: string) => {
    if (!email.trim() || !pass) return Promise.resolve("Escribe tu correo y tu contraseña.");
    return signIn(email, pass);
  };

  const register = (name: string, handle: string, email: string, pass: string) => {
    const bad = checkSignup(name, handle, email, pass);
    if (bad) return Promise.resolve(bad);
    return signUp(name.trim(), normHandle(handle), email, pass);
  };

  const logout = async () => { await signOut(); };

  const addPost = async (d: NewPost, file?: Blob): Promise<Result> => {
    if (!user) return "Inicia sesión para publicar.";
    const rec = await createPost(user.id, d, file);
    if (typeof rec === "string") return rec;
    setPosts(ps => [rec, ...ps]);
    return null;
  };

  const editPost = async (id: string, d: PostPatch, file?: Blob): Promise<Result> => {
    if (!user) return "Inicia sesión.";
    const rec = await updatePost(user.id, id, d, file);
    if (typeof rec === "string") return rec;
    setPosts(ps => ps.map(p => p.id === id ? rec : p));
    return null;
  };

  // Optimista: desaparece al instante y vuelve si el servidor dice que no
  const deletePost = async (id: string): Promise<Result> => {
    const prev = posts;
    setPosts(ps => ps.filter(p => p.id !== id));
    const own = posts.find(p => p.id === id)?.uid === uid;
    const err = await removePost(id, !own);
    if (err) { setPosts(prev); say(err); }
    return err;
  };

  // Optimista: se marca y se suma al instante; si el servidor falla se deshace
  const toggleRespect = async (id: string): Promise<Result> => {
    if (!user) { say("Inicia sesión para dar Respect."); return "Inicia sesión para dar Respect."; }
    if (pending.current.has(id)) return null; // ignora clics mientras hay uno en curso
    pending.current.add(id);
    const on = !respected.has(id);
    const apply = (v: boolean) => {
      setRespected(s => { const n = new Set(s); if (v) n.add(id); else n.delete(id); return n; });
      setPosts(ps => ps.map(p => p.id === id ? { ...p, r: Math.max(0, p.r + (v ? 1 : -1)) } : p));
    };
    apply(on);
    const err = await (on ? giveRespect(user.id, id) : removeRespect(user.id, id));
    pending.current.delete(id);
    if (err) { apply(!on); say(err); }
    return err;
  };

  const owned = items.filter(i => i.kind === "owned").length;
  const wish = items.length - owned;
  const has = (postId: string, kind: Kind) => items.some(i => i.postId === postId && i.kind === kind);

  // Optimista: la pieza aparece (o se va) al instante; si el servidor falla se deshace
  const toggleItem = async (p: PostRec, kind: Kind): Promise<Result> => {
    if (!user) { const m = "Inicia sesión para armar tu colección."; say(m); return m; }
    const key = `${kind}:${p.id}`;
    if (pending.current.has(key)) return null;
    pending.current.add(key);
    const prev = items.find(i => i.postId === p.id && i.kind === kind);
    const same = (i: ItemRec) => i.postId === p.id && i.kind === kind;
    let err: Result;
    if (prev) {
      setItems(is => is.filter(i => !same(i)));
      err = await removeItem(user.id, p.id, kind);
      if (err) setItems(is => [prev, ...is.filter(i => !same(i))]);
    } else {
      const tmp: ItemRec = { ...itemFromPost(p, kind), id: `tmp-${key}`, created: Date.now() };
      setItems(is => [tmp, ...is.filter(i => !same(i))]);
      const rec = await addItem(user.id, itemFromPost(p, kind));
      err = typeof rec === "string" ? rec : null;
      setItems(is => typeof rec === "string" ? is.filter(i => i.id !== tmp.id) : is.map(i => i.id === tmp.id ? rec : i));
    }
    pending.current.delete(key);
    if (err) say(err);
    return err;
  };

  // Optimista: el botón cambia al instante; si el servidor falla se deshace
  const toggleFollow = async (id: string): Promise<Result> => {
    if (!user) { const m = "Inicia sesión para seguir a otros coleccionistas."; say(m); return m; }
    if (id === user.id) return "No puedes seguirte a ti mismo.";
    const key = `follow:${id}`;
    if (pending.current.has(key)) return null;
    pending.current.add(key);
    const on = !following.has(id);
    const apply = (v: boolean) => setFollowing(s => { const n = new Set(s); if (v) n.add(id); else n.delete(id); return n; });
    apply(on);
    const err = await (on ? follow(user.id, id) : unfollow(user.id, id));
    pending.current.delete(key);
    if (err) { apply(!on); say(err); }
    return err;
  };

  const bumpComments = useCallback((id: string, d: number) =>
    setPosts(ps => ps.map(p => p.id === id ? { ...p, m: Math.max(0, p.m + d) } : p)), []);

  const deleteUser = async (id: string): Promise<Result> => {
    if (users.find(u => u.id === id)?.role === "admin") return "No se puede suspender a un admin.";
    const pu = users, pp = posts;
    setUsers(us => us.filter(u => u.id !== id));
    setPosts(ps => ps.filter(p => p.uid !== id));
    const err = await suspendUser(id);
    if (err) { setUsers(pu); setPosts(pp); say(err); }
    return err;
  };

  return (
    <C.Provider value={{ ready, user, users, posts, allPosts, login, register, logout, addPost, deletePost, deleteUser, respected, toggleRespect, items, owned, wish, has, toggleItem, following, toggleFollow, bumpComments, reload, loadErr, setPublic, saveProfile, avatarOf, postOpen, setPostOpen, editPost }}>
      {children}
    </C.Provider>
  );
}
