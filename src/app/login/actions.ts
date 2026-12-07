"use server";

import { redirect } from "next/navigation";
import { criarClienteAdmin } from "@/lib/supabase/server";

export async function entrar(_: { erro: string; email?: string }, form: FormData): Promise<{ erro: string; email?: string }> {
  const email = String(form.get("email") ?? "").trim();
  const senha = String(form.get("senha") ?? "");
  if (!email || !senha) return { erro: "Informe e-mail e senha.", email };
  const supabase = await criarClienteAdmin();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: "E-mail ou senha incorretos.", email };
  redirect("/admin");
}

export async function sair() {
  const supabase = await criarClienteAdmin();
  await supabase.auth.signOut();
  redirect("/login");
}
