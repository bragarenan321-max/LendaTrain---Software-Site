import { NextResponse } from "next/server";
import { registrarErro } from "@/lib/erros";

// Recebe erros que aconteceram na tela (celular do aluno ou painel) e guarda para a aba Dev.
// O banco limita textos e quantidade; aqui só aceitamos o formato esperado.
export async function POST(req: Request) {
  try {
    const c = (await req.json()) as { mensagem?: unknown; detalhe?: unknown; caminho?: unknown };
    const txt = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);
    const caminho = txt(c.caminho, 300)?.replace(/\/a\/[A-Za-z0-9]{20,64}/, "/a/…") ?? null; // não guarda o código de acesso do aluno
    await registrarErro("tela", txt(c.mensagem, 500) ?? "(sem mensagem)", txt(c.detalhe, 4000), caminho);
  } catch {}
  return new NextResponse(null, { status: 204 });
}
