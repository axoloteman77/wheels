"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

/* El Garage se fusionó con el perfil: /garage lleva a mi perfil, en la pestaña "Tengo" (enlaces viejos siguen sirviendo). */
export default function Garage() {
  const { user } = useAuth();
  const router = useRouter();
  useEffect(() => { if (user) router.replace(`/u/${user.handle}#tengo`); }, [user, router]);
  return null;
}
