"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  loadPosts, loadSession, loadUsers, savePosts, saveSession, saveUsers,
  type NewPost, type PostRec, type UserRec,
} from "@/lib/store";

type Result = string | null; // null = todo bien, texto = mensaje de error

type Ctx = {
  ready: boolean; user: UserRec | null; users: UserRec[]; posts: PostRec[];
  login: (handle: string, pass: string) => Result;
  register: (name: string, handle: string, pass: string) => Result;
  logout: () => void;
  addPost: (p: NewPost) => Result;
  deletePost: (id: string) => void;
  deleteUser: (id: string) => void;
  postOpen: boolean; setPostOpen: (v: boolean) => void;
};
const C = createContext<Ctx | null>(null);

export function useAuth() {
  const c = useContext(C);
  if (!c) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return c;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [users, setUsers] = useState<UserRec[]>([]);
  const [posts, setPosts] = useState<PostRec[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const [postOpen, setPostOpen] = useState(false);

  // localStorage solo existe en el navegador: se lee después de montar
  useEffect(() => {
    setUsers(loadUsers());
    setPosts(loadPosts());
    setUid(loadSession());
    setReady(true);
  }, []);

  const user = users.find(u => u.id === uid) ?? null;

  const login = (handle: string, pass: string) => {
    const h = handle.trim().toLowerCase();
    const u = users.find(x => x.handle === h && x.pass === pass);
    if (!u) return "Usuario o contraseña incorrectos.";
    setUid(u.id);
    saveSession(u.id);
    return null;
  };

  const register = (name: string, handle: string, pass: string) => {
    const n = name.trim(), h = handle.trim().toLowerCase();
    if (n.length < 2) return "Escribe tu nombre (mínimo 2 letras).";
    if (!/^[a-z0-9._]{3,20}$/.test(h)) return "El usuario debe tener de 3 a 20 caracteres: letras, números, punto o guion bajo.";
    if (pass.length < 4) return "La contraseña debe tener al menos 4 caracteres.";
    if (users.some(u => u.handle === h)) return "Ese usuario ya existe.";
    const u: UserRec = { id: `u-${Date.now().toString(36)}`, name: n, handle: h, pass, role: "user", created: Date.now() };
    const next = [...users, u];
    if (!saveUsers(next)) return "No se pudo guardar. Revisa el espacio del navegador.";
    setUsers(next);
    setUid(u.id);
    saveSession(u.id);
    return null;
  };

  const logout = () => { setUid(null); saveSession(null); };

  const addPost = (d: NewPost) => {
    if (!user) return "Inicia sesión para publicar.";
    const rec: PostRec = {
      ...d, id: `p-${Date.now().toString(36)}`, uid: user.id, a: user.name, u: `@${user.handle}`,
      r: 0, m: 0, f: 0, created: Date.now(),
    };
    const next = [rec, ...posts];
    if (!savePosts(next)) return "No hay espacio en el navegador. Prueba con una foto más pequeña.";
    setPosts(next);
    return null;
  };

  const deletePost = (id: string) => {
    const next = posts.filter(p => p.id !== id);
    savePosts(next);
    setPosts(next);
  };

  const deleteUser = (id: string) => {
    if (users.find(u => u.id === id)?.role === "admin") return;
    const nu = users.filter(u => u.id !== id), np = posts.filter(p => p.uid !== id);
    saveUsers(nu); savePosts(np);
    setUsers(nu); setPosts(np);
  };

  return (
    <C.Provider value={{ ready, user, users, posts, login, register, logout, addPost, deletePost, deleteUser, postOpen, setPostOpen }}>
      {children}
    </C.Provider>
  );
}
