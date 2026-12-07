"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_ALUNO } from "@/lib/aluno";
import { criarClienteAluno } from "@/lib/supabase/server";

type Estado = { erro: string; email?: string };

export async function entrarAluno(_: Estado, form: FormData): Promise<Estado> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const codigo = String(form.get("codigo") ?? "").replace(/\D/g, "");
  if (!email || codigo.length !== 6) return { erro: "Informe seu e-mail e o código de 6 números.", email };

  const { data, error } = await criarClienteAluno().rpc("aluno_entrar", { p_email: email, p_codigo: codigo });
  if (error || !data) return { erro: "Sem conexão. Verifique a internet e tente novamente.", email };
  const r = data as { token?: string; erro?: string };
  if (r.erro === "bloqueado") return { erro: "Muitas tentativas erradas. Aguarde 15 minutos ou peça ajuda ao seu treinador.", email };
  if (r.erro === "aluno_inativo") return { erro: "Seu acesso está pausado. Fale com seu treinador.", email };
  if (!r.token) return { erro: "E-mail ou código incorretos.", email };

  (await cookies()).set(COOKIE_ALUNO, r.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  redirect(`/a/${r.token}`);
}

export async function sairAluno() {
  (await cookies()).delete(COOKIE_ALUNO);
  redirect("/aluno");
}
