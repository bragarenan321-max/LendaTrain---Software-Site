"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clienteDeAcao } from "@/lib/admin";
import { MENSAGENS_REGRAS, validarTreino, type GrupoPrescrito, type ItemPrescrito } from "@/lib/prescricao";

type Resultado = { ok: boolean; erro?: string; id?: string };

function texto(form: FormData, campo: string): string | null {
  const v = String(form.get(campo) ?? "").trim();
  return v === "" ? null : v;
}

function mensagem(erro: { message?: string } | null): string {
  const m = erro?.message ?? "";
  if (m.includes("treino_exercicios_exercicio_id_fkey") || m.includes("violates foreign key"))
    return "Este exercício está sendo usado em algum treino. Arquive em vez de excluir.";
  if (m.includes("alunos_email_unico")) return "Já existe outro aluno com este e-mail. Cada aluno precisa de um e-mail próprio para entrar.";
  if (m.includes("grupos_exercicios_nome")) return "Já existe um grupo com este nome.";
  if (m.includes("grupo_pequeno")) return "Escolha pelo menos 2 exercícios para o grupo.";
  if (m.includes("troca_indisponivel")) return "O exercício já foi alterado na ficha depois da troca. Ajuste pelo editor do treino.";
  if (m.includes("acesso_negado")) return "Acesso negado.";
  const regra = MENSAGENS_REGRAS.find(([k]) => m.includes(k));
  if (regra) return regra[1];
  return "Não foi possível salvar. Tente novamente.";
}

// ---------------- Alunos ----------------
export async function criarAluno(_: Resultado | null, form: FormData): Promise<Resultado> {
  const nome = texto(form, "nome");
  if (!nome) return { ok: false, erro: "Informe o nome completo." };
  if (!texto(form, "email")) return { ok: false, erro: "Informe o e-mail: é com ele que o aluno entra." };
  const supabase = await clienteDeAcao();
  const { data, error } = await supabase
    .from("alunos")
    .insert({ nome, email: texto(form, "email")?.toLowerCase() ?? null, identificacao: texto(form, "identificacao") })
    .select("id")
    .single();
  if (error || !data) return { ok: false, erro: mensagem(error) };
  // Cria a primeira ficha, já ativa, para agilizar
  await supabase.from("fichas").insert({ aluno_id: data.id, nome: "Ficha 1", ativa: true });
  revalidatePath("/admin/alunos");
  redirect(`/admin/alunos/${data.id}`);
}

export async function atualizarAluno(_: Resultado | null, form: FormData): Promise<Resultado> {
  const id = texto(form, "id");
  const nome = texto(form, "nome");
  if (!id || !nome) return { ok: false, erro: "Informe o nome completo." };
  const supabase = await clienteDeAcao();
  const { error } = await supabase
    .from("alunos")
    .update({
      nome,
      email: texto(form, "email")?.toLowerCase() ?? null,
      identificacao: texto(form, "identificacao"),
      observacoes: texto(form, "observacoes"),
    })
    .eq("id", id);
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/alunos/${id}`);
  return { ok: true };
}

export async function mudarStatusAluno(id: string, status: "ativo" | "suspenso" | "arquivado") {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.from("alunos").update({ status }).eq("id", id);
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/alunos/${id}`);
  return { ok: true };
}

export async function gerarNovoLink(id: string): Promise<Resultado & { token?: string }> {
  const supabase = await clienteDeAcao();
  const { data, error } = await supabase.rpc("gerar_novo_link", { p_aluno_id: id });
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/alunos/${id}`);
  return { ok: true, token: data as string };
}

// ---------------- Fichas ----------------
export async function criarFicha(alunoId: string, nome: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { count } = await supabase.from("fichas").select("id", { count: "exact", head: true }).eq("aluno_id", alunoId).eq("ativa", true);
  const { data, error } = await supabase
    .from("fichas")
    .insert({ aluno_id: alunoId, nome: nome.trim() || "Nova ficha", ativa: !count })
    .select("id")
    .single();
  if (error || !data) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/alunos/${alunoId}`);
  return { ok: true, id: data.id };
}

export async function renomearFicha(id: string, nome: string): Promise<Resultado> {
  if (!nome.trim()) return { ok: false, erro: "Informe o nome da ficha." };
  const supabase = await clienteDeAcao();
  const { error } = await supabase.from("fichas").update({ nome: nome.trim() }).eq("id", id);
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/fichas/${id}`);
  return { ok: true };
}

export async function ativarFicha(id: string, alunoId: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.rpc("ativar_ficha", { p_ficha_id: id });
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/alunos/${alunoId}`);
  revalidatePath(`/admin/fichas/${id}`);
  return { ok: true };
}

export async function duplicarFicha(id: string, alunoDestino: string, nome: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { data, error } = await supabase.rpc("duplicar_ficha", {
    p_ficha_id: id,
    p_aluno_destino: alunoDestino,
    p_nome: nome || undefined,
  });
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/alunos/${alunoDestino}`);
  return { ok: true, id: data as string };
}

export async function excluirFicha(id: string, alunoId: string) {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.from("fichas").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/alunos/${alunoId}`);
  redirect(`/admin/alunos/${alunoId}`);
}

// ---------------- Treinos ----------------
export async function criarTreino(fichaId: string, nome: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { data: ultimo } = await supabase
    .from("treinos")
    .select("ordem")
    .eq("ficha_id", fichaId)
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("treinos")
    .insert({ ficha_id: fichaId, nome: nome.trim().toUpperCase() || "NOVO TREINO", ordem: (ultimo?.ordem ?? 0) + 1 })
    .select("id")
    .single();
  if (error || !data) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/fichas/${fichaId}`);
  redirect(`/admin/treinos/${data.id}`);
}

export async function moverTreino(id: string, direcao: -1 | 1, fichaId: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.rpc("mover_treino", { p_treino_id: id, p_direcao: direcao });
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/fichas/${fichaId}`);
  return { ok: true };
}

export async function duplicarTreino(id: string, fichaId: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { data, error } = await supabase.rpc("duplicar_treino", { p_treino_id: id });
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/fichas/${fichaId}`);
  return { ok: true, id: data as string };
}

export async function excluirTreino(id: string, fichaId: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.from("treinos").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/fichas/${fichaId}`);
  return { ok: true };
}

export type PayloadTreino = {
  id: string;
  nome: string;
  capa_path: string | null;
  dias_semana: number[];
  grupos: GrupoPrescrito[];
  exercicios: ItemPrescrito[];
};

export async function salvarTreino(payload: PayloadTreino): Promise<Resultado> {
  if (!payload.nome.trim()) return { ok: false, erro: "Informe o nome do treino." };
  if (payload.exercicios.some((e) => !e.exercicio_id)) return { ok: false, erro: "Escolha o exercício em todos os itens." };
  const problema = validarTreino(payload.exercicios, payload.grupos);
  if (problema) return { ok: false, erro: problema };
  const supabase = await clienteDeAcao();
  const { error } = await supabase.rpc("salvar_treino", { p_dados: payload });
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/treinos/${payload.id}`);
  return { ok: true };
}

// ---------------- Biblioteca de exercícios ----------------
export type DadosExercicio = {
  id?: string;
  nome: string;
  descricao: string | null;
  imagem_path: string | null;
  video_path: string | null;
  video_url: string | null;
  grupo_muscular?: string | null;
  padrao_movimento?: string | null;
};

export async function salvarExercicio(dados: DadosExercicio): Promise<Resultado> {
  if (!dados.nome?.trim()) return { ok: false, erro: "Informe o nome do exercício." };
  const supabase = await clienteDeAcao();
  const linha = {
    nome: dados.nome.trim(),
    descricao: dados.descricao?.trim() || null,
    imagem_path: dados.imagem_path || null,
    video_path: dados.video_path || null,
    video_url: dados.video_url?.trim() || null,
    grupo_muscular: dados.grupo_muscular?.trim() || null,
    padrao_movimento: dados.padrao_movimento?.trim() || null,
  };
  const consulta = dados.id
    ? supabase.from("exercicios").update(linha).eq("id", dados.id).select("id").single()
    : supabase.from("exercicios").insert(linha).select("id").single();
  const { data, error } = await consulta;
  if (error || !data) return { ok: false, erro: mensagem(error) };
  revalidatePath("/admin/exercicios");
  return { ok: true, id: data.id };
}

export async function arquivarExercicio(id: string, arquivado: boolean): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.from("exercicios").update({ arquivado }).eq("id", id);
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath("/admin/exercicios");
  return { ok: true };
}

export async function excluirExercicio(id: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { data: ex } = await supabase.from("exercicios").select("imagem_path, video_path").eq("id", id).single();
  const { error } = await supabase.from("exercicios").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagem(error) };
  // Arquivos só são apagados se nenhum histórico de sessão os usa
  const arquivos = [ex?.imagem_path, ex?.video_path].filter(Boolean) as string[];
  for (const path of arquivos) {
    const { count } = await supabase
      .from("sessao_exercicios")
      .select("id", { count: "exact", head: true })
      .or(`imagem_path.eq.${path},video_path.eq.${path}`);
    if (!count) await supabase.storage.from("midia").remove([path]);
  }
  revalidatePath("/admin/exercicios");
  return { ok: true };
}

// ---------------- Grupos de substituição ----------------
export async function salvarGrupo(id: string | null, nome: string, exercicios: string[]): Promise<Resultado> {
  if (!nome.trim()) return { ok: false, erro: "Informe o nome do grupo." };
  if (nome.trim().length > 80) return { ok: false, erro: "O nome do grupo pode ter até 80 letras." };
  if (new Set(exercicios).size < 2) return { ok: false, erro: "Escolha pelo menos 2 exercícios para o grupo." };
  const supabase = await clienteDeAcao();
  const { data, error } = await supabase.rpc("salvar_grupo_exercicios", { p_id: id as string, p_nome: nome, p_exercicios: exercicios });
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath("/admin/exercicios/grupos");
  return { ok: true, id: data as string };
}

export async function excluirGrupo(id: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.from("grupos_exercicios").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath("/admin/exercicios/grupos");
  return { ok: true };
}

// ---------------- Trocas por falta de equipamento ----------------
export async function marcarTrocaVista(id: string, alunoId: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.from("trocas_padrao").update({ visto_em: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/alunos/${alunoId}`);
  return { ok: true };
}

export async function desfazerTroca(id: string, alunoId: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.rpc("desfazer_troca_padrao", { p_id: id });
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/alunos/${alunoId}`);
  return { ok: true };
}

// ---------------- Sessões ----------------
export async function excluirSessao(id: string, alunoId: string) {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.from("sessoes").delete().eq("id", id);
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath(`/admin/alunos/${alunoId}`);
  redirect("/admin/sessoes");
}

// ---------------- Configurações ----------------
export async function salvarConfiguracoes(_: Resultado | null, form: FormData): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const whatsapp = (texto(form, "whatsapp") ?? "").replace(/\D/g, "") || null;
  const { error } = await supabase
    .from("configuracoes")
    .update({ nome_profissional: texto(form, "nome_profissional"), whatsapp })
    .eq("id", true);
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath("/admin/configuracoes");
  return { ok: true };
}

// ---------------- Minha senha ----------------
export async function alterarSenha(_: Resultado | null, form: FormData): Promise<Resultado> {
  const atual = String(form.get("senha_atual") ?? "");
  const nova = String(form.get("senha_nova") ?? "");
  const confirmar = String(form.get("senha_confirmar") ?? "");
  if (!atual) return { ok: false, erro: "Informe a senha atual." };
  if (nova.length < 8) return { ok: false, erro: "A nova senha precisa ter pelo menos 8 caracteres." };
  if (nova !== confirmar) return { ok: false, erro: "A confirmação não é igual à nova senha." };
  if (nova === atual) return { ok: false, erro: "A nova senha precisa ser diferente da atual." };

  const supabase = await clienteDeAcao();
  const { data: usuario } = await supabase.auth.getUser();
  const email = usuario.user?.email;
  if (!email) return { ok: false, erro: "Sessão expirada. Entre novamente." };

  // Confirma a senha atual antes de trocar (protege um computador deixado aberto)
  const { error: erroAtual } = await supabase.auth.signInWithPassword({ email, password: atual });
  if (erroAtual) return { ok: false, erro: "Senha atual incorreta." };

  const { error } = await supabase.auth.updateUser({ password: nova });
  if (error) {
    const m = error.message ?? "";
    if (/weak|short|characters/i.test(m)) return { ok: false, erro: "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números." };
    return { ok: false, erro: "Não foi possível alterar a senha. Tente novamente." };
  }
  return { ok: true };
}

// ---------------- Equipe (só administrador técnico) ----------------
export async function liberarProfessor(userId: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.rpc("equipe_liberar_professor", { p_user_id: userId });
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath("/admin/equipe");
  return { ok: true };
}

export async function removerProfessor(userId: string): Promise<Resultado> {
  const supabase = await clienteDeAcao();
  const { error } = await supabase.rpc("equipe_remover_professor", { p_user_id: userId });
  if (error) return { ok: false, erro: mensagem(error) };
  revalidatePath("/admin/equipe");
  return { ok: true };
}
