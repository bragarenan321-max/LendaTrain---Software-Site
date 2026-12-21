import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirTecnico } from "@/lib/admin";
import { formatarDataHora } from "@/lib/datas";
import { AbasDev } from "../AbasDev";

export const metadata: Metadata = { title: "Dev · Histórico de alterações" };

const TABELAS: Record<string, string> = {
  alunos: "Aluno",
  fichas: "Ficha",
  treinos: "Treino",
  exercicios: "Exercício da biblioteca",
  admins: "Acesso ao painel",
  configuracoes: "Configurações",
  sessoes: "Registro de treino",
};
const CAMPOS: Record<string, string> = {
  nome: "nome", email: "e-mail", status: "situação", ativa: "ficha ativa", observacoes: "observações", identificacao: "identificação",
  senha_definida_em: "senha", dias_semana: "dias da semana", capa_path: "capa", descricao: "descrição", imagem_path: "imagem",
  video_path: "vídeo", video_url: "link do vídeo", arquivado: "arquivado", papel: "papel", whatsapp: "WhatsApp", nome_profissional: "nome do profissional",
};

export default async function DevHistorico({ searchParams }: PageProps<"/admin/dev/historico">) {
  const supabase = await exigirTecnico();
  const { tabela, registro } = await searchParams;
  const r = typeof registro === "string" && /^[0-9a-f-]{36}$/i.test(registro) ? registro : null;
  const t = r ? null : typeof tabela === "string" && TABELAS[tabela] ? tabela : null;
  let q = supabase.from("auditoria").select("id, criado_em, quem, tabela, acao, registro_id, nome, campos").order("criado_em", { ascending: false }).limit(300);
  if (t) q = q.eq("tabela", t);
  if (r) q = q.eq("registro_id", r);
  const { data } = await q;
  const linhas = data ?? [];
  const link = (l: (typeof linhas)[number]) =>
    l.acao === "excluiu" || !l.registro_id
      ? null
      : l.tabela === "alunos"
        ? `/admin/alunos/${l.registro_id}`
        : l.tabela === "fichas"
          ? `/admin/fichas/${l.registro_id}`
          : l.tabela === "treinos"
            ? `/admin/treinos/${l.registro_id}`
            : null;
  return (
    <>
      <Cabecalho titulo="Dev" subtitulo="Histórico de alterações: quem criou, alterou ou excluiu, e quando (últimas 300)" />
      <AbasDev atual="/admin/dev/historico" />
      {r && (
        <p className="mb-4 text-[13px] text-cinza">
          Mostrando só o histórico de {linhas[0]?.nome ? <strong className="text-white">{linhas[0].nome}</strong> : "um registro"}.{" "}
          <Link href="/admin/dev/historico" className="font-semibold text-white hover:underline">Ver tudo</Link>
        </p>
      )}
      <nav aria-label="Filtrar por tipo" className="mb-4 flex flex-wrap gap-2">
        <Link href="/admin/dev/historico" aria-current={!t && !r ? "page" : undefined} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${!t && !r ? "bg-white text-black" : "border border-borda text-cinza"}`}>Tudo</Link>
        {Object.entries(TABELAS).map(([k, v]) => (
          <Link key={k} href={`/admin/dev/historico?tabela=${k}`} aria-current={t === k ? "page" : undefined} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${t === k ? "bg-white text-black" : "border border-borda text-cinza"}`}>
            {v}
          </Link>
        ))}
      </nav>
      {linhas.length === 0 ? (
        <p className="cartao-admin max-w-3xl text-cinza">Nenhuma alteração registrada ainda.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-linha bg-superficie">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-linha text-[13px] text-cinza">
              <tr>
                <th className="px-4 py-3 font-semibold">Quando</th>
                <th className="px-4 py-3 font-semibold">Quem</th>
                <th className="px-4 py-3 font-semibold">O quê</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linha">
              {linhas.map((l) => {
                const href = link(l);
                const alvo = `${TABELAS[l.tabela] ?? l.tabela}${l.nome ? ` “${l.nome}”` : ""}`;
                return (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-cinza">{formatarDataHora(l.criado_em)}</td>
                    <td className="px-4 py-2.5 break-all">{l.quem}</td>
                    <td className="px-4 py-2.5">
                      <span className={l.acao === "excluiu" ? "text-vermelho-texto" : l.acao === "criou" ? "text-sucesso" : ""}>{l.acao}</span>{" "}
                      {href ? <Link href={href} className="font-semibold hover:underline">{alvo}</Link> : <strong>{alvo}</strong>}
                      {l.campos?.length ? <span className="text-cinza"> · {l.campos.map((c) => CAMPOS[c] ?? c).join(", ")}</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
