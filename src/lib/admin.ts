import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { criarClienteAdmin } from "@/lib/supabase/server";

/**
 * Garante que quem está acessando é o profissional (administrador).
 * Retorna o cliente do banco já autenticado.
 */
export const exigirAdmin = cache(async () => {
  let renovado = false;
  const supabase = await criarClienteAdmin(() => {
    renovado = true;
  });
  const { data } = await supabase.auth.getClaims();
  if (renovado) {
    // O login foi renovado, mas uma página não pode gravar cookies.
    // Passa por uma rota que grava e volta para cá.
    const h = await headers();
    const destino = h.get("next-url") ?? "/admin";
    redirect(`/auth/renovar?destino=${encodeURIComponent(destino)}`);
  }
  if (!data?.claims?.sub) redirect("/login");
  const { data: ehAdmin } = await supabase.rpc("is_admin");
  if (!ehAdmin) redirect("/login?erro=sem-acesso");
  return supabase;
});

/** Papel de quem está no painel: "tecnico" (administrador técnico) ou "professor". */
export const papelAtual = cache(async (): Promise<"tecnico" | "professor"> => {
  const supabase = await exigirAdmin();
  const { data } = await supabase.rpc("meu_papel");
  return data === "tecnico" ? "tecnico" : "professor";
});

/** Páginas exclusivas do administrador técnico. */
export async function exigirTecnico() {
  const supabase = await exigirAdmin();
  if ((await papelAtual()) !== "tecnico") redirect("/admin");
  return supabase;
}

/** Para ações (server actions): confirma o administrador sem redirecionar. */
export async function clienteDeAcao() {
  const supabase = await criarClienteAdmin();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) throw new Error("Sessão expirada. Entre novamente.");
  return supabase;
}
