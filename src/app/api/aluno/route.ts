import { NextResponse } from "next/server";
import type { Json } from "@/lib/supabase/tipos-banco";
import { tokenValido } from "@/lib/aluno";
import { criarClienteAluno } from "@/lib/supabase/server";

// Gravações do aluno (salvamento automático, finalizar, recomeçar).
// O código do link vai no corpo da requisição e é conferido no banco a cada chamada.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  let corpo: { acao?: string; token?: string; sessaoId?: string; dados?: unknown };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ erro: "requisicao_invalida" }, { status: 400 });
  }
  const { acao, token, sessaoId, dados } = corpo;
  if (!token || !tokenValido(token) || !sessaoId || !UUID.test(sessaoId))
    return NextResponse.json({ erro: "link_invalido" }, { status: 400 });

  const supabase = criarClienteAluno();
  const chamada =
    acao === "salvar"
      ? supabase.rpc("aluno_salvar", { p_token: token, p_sessao_id: sessaoId, p_dados: (dados ?? {}) as Json })
      : acao === "finalizar"
        ? supabase.rpc("aluno_finalizar", { p_token: token, p_sessao_id: sessaoId })
        : acao === "descartar"
          ? supabase.rpc("aluno_descartar", { p_token: token, p_sessao_id: sessaoId })
          : null;
  if (!chamada) return NextResponse.json({ erro: "acao_invalida" }, { status: 400 });

  const { data, error } = await chamada;
  if (error) {
    const m = error.message ?? "";
    const conhecido = ["link_invalido", "aluno_inativo", "sessao_nao_encontrada", "sessao_finalizada", "serie_nao_encontrada", "exercicio_nao_encontrado"].find((e) => m.includes(e));
    const status = conhecido === "sessao_finalizada" ? 409 : conhecido ? 403 : error.code === "22P02" || error.code === "23514" ? 422 : 500;
    return NextResponse.json({ erro: conhecido ?? "falha" }, { status });
  }
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
