import { NextResponse } from "next/server";
import type { Json } from "@/lib/supabase/tipos-banco";
import { tokenValido } from "@/lib/aluno";
import { criarClienteAluno } from "@/lib/supabase/server";
import { registrarErro } from "@/lib/erros";

// Gravações do aluno (salvamento automático, finalizar, recomeçar).
// O código do link vai no corpo da requisição e é conferido no banco a cada chamada.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  let corpo: { acao?: string; token?: string; sessaoId?: string; treinoId?: string; dados?: unknown };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ erro: "requisicao_invalida" }, { status: 400 });
  }
  const { acao, token, sessaoId, treinoId, dados } = corpo;
  if (!token || !tokenValido(token)) return NextResponse.json({ erro: "link_invalido" }, { status: 400 });
  const alvo = acao === "iniciar" ? treinoId : sessaoId;
  if (!alvo || !UUID.test(alvo)) return NextResponse.json({ erro: "link_invalido" }, { status: 400 });

  const supabase = criarClienteAluno();
  const chamada =
    acao === "iniciar"
      ? supabase.rpc("aluno_iniciar_treino", { p_token: token, p_treino_id: alvo })
      : acao === "salvar"
        ? supabase.rpc("aluno_salvar", { p_token: token, p_sessao_id: alvo, p_dados: (dados ?? {}) as Json })
        : acao === "finalizar"
          ? supabase.rpc("aluno_finalizar", { p_token: token, p_sessao_id: alvo })
          : acao === "descartar"
            ? supabase.rpc("aluno_descartar", { p_token: token, p_sessao_id: alvo })
            : null;
  if (!chamada) return NextResponse.json({ erro: "acao_invalida" }, { status: 400 });

  const { data, error } = await chamada;
  if (error) {
    const m = error.message ?? "";
    const conhecido = ["link_invalido", "aluno_inativo", "treino_nao_encontrado", "sessao_nao_encontrada", "sessao_finalizada", "serie_nao_encontrada", "exercicio_nao_encontrado", "substituto_invalido", "dados_invalidos"].find((e) => m.includes(e));
    const status = statusDoErro(conhecido, error.code);
    if (status === 500) await registrarErro("aluno", `Falha em ${acao}: ${m}`, error.code, "/api/aluno");
    return NextResponse.json({ erro: conhecido ?? "falha" }, { status });
  }
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}

function statusDoErro(conhecido: string | undefined, codigo: string | undefined): number {
  if (conhecido === "sessao_finalizada") return 409;
  if (conhecido === "substituto_invalido" || conhecido === "dados_invalidos") return 422;
  if (conhecido) return 403;
  if (codigo === "22P02" || codigo === "23514") return 422;
  return 500;
}
