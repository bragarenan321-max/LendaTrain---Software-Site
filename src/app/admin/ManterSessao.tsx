"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { criarClienteNavegador } from "@/lib/supabase/browser";

// Mantém o login do profissional renovado enquanto o painel está aberto.
export function ManterSessao() {
  const router = useRouter();
  useEffect(() => {
    const supabase = criarClienteNavegador();
    supabase.auth.getSession();
    const { data } = supabase.auth.onAuthStateChange((evento: string) => {
      if (evento === "SIGNED_OUT") router.replace("/login");
    });
    return () => data.subscription.unsubscribe();
  }, [router]);
  return null;
}
