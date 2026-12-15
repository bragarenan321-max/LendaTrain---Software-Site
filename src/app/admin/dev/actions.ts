"use server";

import { revalidatePath } from "next/cache";
import { clienteDeAcao } from "@/lib/admin";

type Resultado = { ok: boolean; erro?: string; email?: string };

// O banco confere se quem chama é Dev (função is_tecnico); aqui só traduzimos as mensagens.
export async function criarProfessor(_: Resultado | null, form: FormData): Promise<Resultado> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const senha = String(form.get("senha") ?? "");
  if (!email) return { ok: false, erro: "Informe o e-mail do professor." };
  if (senha.length < 8) return { ok: false, erro: "A senha provisória precisa ter pelo menos 8 caracteres." };
  const supabase = await clienteDeAcao();
  const { error } = await supabase.rpc("dev_criar_professor", { p_email: email, p_senha: senha });
  if (error) {
    const m = error.message ?? "";
    if (m.includes("email_ja_existe")) return { ok: false, erro: "Já existe uma conta com este e-mail. Se ela está em “Aguardando liberação”, use o botão de liberar." };
    if (m.includes("email_invalido")) return { ok: false, erro: "E-mail inválido." };
    if (m.includes("senha_curta")) return { ok: false, erro: "A senha provisória precisa ter entre 8 e 72 caracteres." };
    if (m.includes("acesso_negado")) return { ok: false, erro: "Só a conta Dev pode criar professores." };
    return { ok: false, erro: "Não foi possível criar a conta. Tente novamente." };
  }
  revalidatePath("/admin/equipe");
  return { ok: true, email };
}

export async function limparErros(): Promise<{ ok: boolean }> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.rpc("dev_limpar_erros");
  revalidatePath("/admin/dev/erros");
  return { ok: !error };
}

export async function mudarStatusFeedback(id: string, status: "novo" | "visto" | "resolvido"): Promise<{ ok: boolean }> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.rpc("dev_feedback_status", { p_id: id, p_status: status });
  revalidatePath("/admin/dev/feedbacks");
  revalidatePath("/admin", "layout");
  return { ok: !error };
}

export async function acaoSessaoDev(id: string, acao: "encerrar" | "corrigir"): Promise<{ ok: boolean; erro?: string }> {
  const supabase = await clienteDeAcao();
  const { error } =
    acao === "encerrar"
      ? await supabase.rpc("dev_encerrar_sessao", { p_sessao_id: id })
      : await supabase.rpc("dev_corrigir_duracao", { p_sessao_id: id });
  revalidatePath("/admin/dev");
  if (error) return { ok: false, erro: error.message.includes("sem_anotacoes") ? "Sem séries anotadas: não dá para calcular." : "Não foi possível." };
  return { ok: true };
}
