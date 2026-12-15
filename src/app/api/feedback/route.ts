import { NextResponse } from "next/server";
import { tokenValido } from "@/lib/aluno";
import { criarClienteAdmin, criarClienteAluno } from "@/lib/supabase/server";

// Feedback do aluno (com o código de acesso) ou do professor (com o login do painel).
// Quem pode enviar e os limites por dia são conferidos no banco.
export async function POST(req: Request) {
  let c: { tipo?: unknown; mensagem?: unknown; caminho?: unknown; token?: unknown };
  try {
    c = await req.json();
  } catch {
    return NextResponse.json({ erro: "requisicao_invalida" }, { status: 400 });
  }
  const tipo = typeof c.tipo === "string" ? c.tipo : "";
  const mensagem = typeof c.mensagem === "string" ? c.mensagem.slice(0, 2000) : "";
  const caminho = typeof c.caminho === "string" ? c.caminho.slice(0, 300).replace(/\/a\/[A-Za-z0-9]{20,64}/, "/a/…") : null;
  const aparelho = (req.headers.get("user-agent") ?? "").slice(0, 300) || null;

  const { error } =
    typeof c.token === "string"
      ? tokenValido(c.token)
        ? await criarClienteAluno().rpc("aluno_enviar_feedback", { p_token: c.token, p_tipo: tipo, p_mensagem: mensagem, p_caminho: caminho ?? undefined, p_aparelho: aparelho ?? undefined })
        : { error: { message: "link_invalido" } }
      : await (await criarClienteAdmin()).rpc("enviar_feedback", { p_tipo: tipo, p_mensagem: mensagem, p_caminho: caminho ?? undefined, p_aparelho: aparelho ?? undefined });

  if (error) {
    const m = error.message ?? "";
    const erro = ["limite_feedback", "mensagem_vazia", "tipo_invalido", "link_invalido", "aluno_inativo", "acesso_negado"].find((e) => m.includes(e)) ?? "falha";
    return NextResponse.json({ erro }, { status: erro === "falha" ? 500 : erro === "limite_feedback" ? 429 : 400 });
  }
  return NextResponse.json({ ok: true });
}
