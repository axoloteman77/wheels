"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Ctx = {
  toast: { msg: string; show: boolean };
  say: (m: string) => void;
  shareOpen: boolean; setShareOpen: (v: boolean) => void;
};
const C = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(C);
  if (!c) throw new Error("useApp debe usarse dentro de AppProvider");
  return c;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState({ msg: "", show: false });
  const [shareOpen, setShareOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const say = useCallback((msg: string) => {
    setToast({ msg, show: true });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(t => ({ ...t, show: false })), Math.max(2400, msg.length * 70));
  }, []);

  return (
    <C.Provider value={{ toast, say, shareOpen, setShareOpen }}>{children}</C.Provider>
  );
}
