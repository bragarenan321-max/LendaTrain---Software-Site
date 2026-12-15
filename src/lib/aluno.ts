import "server-only";
import { cache } from "react";
import { criarClienteAluno } from "@/lib/supabase/server";
import type { InicioAluno, Sessao } from "@/lib/tipos";
import { registrarErro } from "@/lib/erros";

/** Cookie que lembra o aluno neste aparelho (guarda o código interno de acesso). */
export const COOKIE_ALUNO = "lt_aluno";

export type ErroAluno = "link_invalido" | "aluno_inativo" | "treino_nao_encontrado" | "sessao_nao_encontrada" | "falha";

function tipoErro(msg: string | undefined, onde = "aluno"): ErroAluno {
  for (const e of ["link_invalido", "aluno_inativo", "treino_nao_encontrado", "sessao_nao_encontrada"] as const) if (msg?.includes(e)) return e;
  // Erro inesperado: fica registrado para a aba Dev
  void registrarErro("aluno", `Falha ao carregar (${onde})`, msg ?? null);
  return "falha";
}

/** Formato do código do link: 24 caracteres base62. Recusa na hora qualquer outra coisa. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const tokenValido = (t: string) => /^[A-Za-z0-9]{20,64}$/.test(t);

export const carregarInicio = cache(async (token: string): Promise<{ dados?: InicioAluno; erro?: ErroAluno }> => {
  if (!tokenValido(token)) return { erro: "link_invalido" };
  const { data, error } = await criarClienteAluno().rpc("aluno_inicio", { p_token: token });
  if (error) return { erro: tipoErro(error.message, "inicio") };
  return { dados: data as InicioAluno };
});

export async function abrirTreino(token: string, treinoId: string): Promise<{ dados?: Sessao; erro?: ErroAluno }> {
  if (!tokenValido(token)) return { erro: "link_invalido" };
  if (!UUID.test(treinoId)) return { erro: "treino_nao_encontrado" };
  // Só mostra o treino (prévia) ou a sessão já iniciada. O cronômetro começa em "Iniciar treino".
  const { data, error } = await criarClienteAluno().rpc("aluno_ver_treino", { p_token: token, p_treino_id: treinoId });
  if (error) return { erro: tipoErro(error.message, "treino") };
  const sessao = data as Sessao;
  if (sessao.status === "previa") sessao.id = `previa-${treinoId}`;
  return { dados: sessao };
}

export async function carregarSessao(token: string, sessaoId: string): Promise<{ dados?: Sessao; erro?: ErroAluno }> {
  if (!tokenValido(token)) return { erro: "link_invalido" };
  if (!UUID.test(sessaoId)) return { erro: "sessao_nao_encontrada" };
  const { data, error } = await criarClienteAluno().rpc("aluno_sessao", { p_token: token, p_sessao_id: sessaoId });
  if (error) return { erro: tipoErro(error.message, "sessao") };
  return { dados: data as Sessao };
}
