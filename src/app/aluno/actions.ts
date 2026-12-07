"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_ALUNO, tokenValido } from "@/lib/aluno";
import { criarClienteAluno } from "@/lib/supabase/server";

type Estado = { erro: string; email?: string };

export async function entrarAluno(_: Estado, form: FormData): Promise<Estado> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  // Pode ser o código de 6 números (primeiro acesso) ou a senha criada pelo aluno.
  const codigo = String(form.get("codigo") ?? "");
  if (!email || !codigo.trim()) return { erro: "Informe seu e-mail e o código ou a senha.", email };

  const { data, error } = await criarClienteAluno().rpc("aluno_entrar", { p_email: email, p_codigo: codigo });
  if (error || !data) return { erro: "Sem conexão. Verifique a internet e tente novamente.", email };
  const r = data as { token?: string; erro?: string };
  if (r.erro === "bloqueado") return { erro: "Muitas tentativas erradas. Aguarde 15 minutos ou peça ajuda ao seu treinador.", email };
  if (r.erro === "aluno_inativo") return { erro: "Seu acesso está pausado. Fale com seu treinador.", email };
  if (!r.token) return { erro: "E-mail, código ou senha incorretos.", email };

  await lembrarAparelho(r.token);
  redirect(`/a/${r.token}`);
}

async function lembrarAparelho(token: string) {
  (await cookies()).set(COOKIE_ALUNO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
}

type EstadoSenha = { erro: string };

/** O aluno cria (ou troca) a própria senha. Os outros aparelhos são desconectados. */
export async function definirSenhaAluno(_: EstadoSenha, form: FormData): Promise<EstadoSenha> {
  const token = String(form.get("token") ?? "");
  const atual = String(form.get("senha_atual") ?? "");
  const nova = String(form.get("senha_nova") ?? "");
  const confirmacao = String(form.get("senha_confirmacao") ?? "");
  if (!tokenValido(token)) return { erro: "Seu acesso expirou. Entre de novo." };
  if (nova.length < 8) return { erro: "A senha precisa ter pelo menos 8 caracteres." };
  if (nova.length > 72) return { erro: "A senha pode ter no máximo 72 caracteres." };
  if (/^[0-9]{6}$/.test(nova)) return { erro: "Escolha uma senha diferente de um código de 6 números." };
  if (nova !== confirmacao) return { erro: "A confirmação não é igual à nova senha." };

  const { data, error } = await criarClienteAluno().rpc("aluno_definir_senha", {
    p_token: token,
    p_senha_atual: atual,
    p_senha_nova: nova,
  });
  if (error) {
    const m = error.message ?? "";
    if (m.includes("senha_atual_incorreta")) return { erro: "Senha atual incorreta." };
    if (m.includes("bloqueado")) return { erro: "Muitas tentativas erradas. Aguarde 15 minutos." };
    if (m.includes("senha_fraca")) return { erro: "Escolha uma senha com pelo menos 8 caracteres." };
    if (m.includes("link_invalido") || m.includes("aluno_inativo")) return { erro: "Seu acesso expirou ou está pausado. Entre de novo." };
    return { erro: "Sem conexão. Verifique a internet e tente novamente." };
  }
  const r = data as { token?: string };
  if (!r?.token) return { erro: "Não foi possível salvar. Tente novamente." };
  await lembrarAparelho(r.token);
  redirect(`/a/${r.token}?senha=ok`);
}

export async function sairAluno() {
  (await cookies()).delete(COOKIE_ALUNO);
  redirect("/aluno");
}
