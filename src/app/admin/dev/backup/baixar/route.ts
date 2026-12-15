import { NextResponse } from "next/server";
import { exigirTecnico } from "@/lib/admin";
import { TABELAS_BACKUP, type TabelaBackup } from "../tabelas";

type Cliente = Awaited<ReturnType<typeof exigirTecnico>>;
type Linha = Record<string, unknown>;

async function lerTudo(supabase: Cliente, tabela: TabelaBackup): Promise<Linha[]> {
  const todas: Linha[] = [];
  for (let de = 0; ; de += 1000) {
    // O banco devolve no máximo 1000 linhas por vez: lê em páginas
    const { data, error } = await supabase.from(tabela).select(TABELAS_BACKUP[tabela].colunas).range(de, de + 999);
    if (error) throw new Error(`${tabela}: ${error.message}`);
    const lote = (data ?? []) as unknown as Linha[];
    todas.push(...lote);
    if (lote.length < 1000) return todas;
  }
}

function csv(linhas: Linha[]): string {
  if (linhas.length === 0) return "";
  const cols = Object.keys(linhas[0]);
  const cel = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const t = typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  // Ponto e vírgula + BOM: abre certo no Excel em português
  return "﻿" + [cols.join(";"), ...linhas.map((l) => cols.map((c) => cel(l[c])).join(";"))].join("\r\n");
}

export async function GET(req: Request) {
  const supabase = await exigirTecnico(); // só a conta Dev (conferido no banco)
  const url = new URL(req.url);
  const hoje = new Date().toISOString().slice(0, 10);
  const formato = url.searchParams.get("formato");
  if (formato === "csv") {
    const t = url.searchParams.get("tabela") as TabelaBackup | null;
    if (!t || !(t in TABELAS_BACKUP)) return NextResponse.json({ erro: "tabela_invalida" }, { status: 400 });
    const corpo = csv(await lerTudo(supabase, t));
    return new NextResponse(corpo, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="lendatrain-${t}-${hoje}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }
  const dados: Record<string, Linha[]> = {};
  for (const t of Object.keys(TABELAS_BACKUP) as TabelaBackup[]) dados[t] = await lerTudo(supabase, t);
  return new NextResponse(JSON.stringify({ gerado_em: new Date().toISOString(), versao: 1, tabelas: dados }, null, 1), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="lendatrain-backup-${hoje}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
