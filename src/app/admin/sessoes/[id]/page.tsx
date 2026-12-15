import { notFound } from "next/navigation";
import { Cabecalho } from "@/components/Cabecalho";
import { CompartilharPdf } from "@/components/CompartilharPdf";
import { exigirAdmin } from "@/lib/admin";
import { duracaoMin, formatarDataHora, formatarDuracao } from "@/lib/datas";
import { textoPse } from "@/lib/pse";
import type { Sessao } from "@/lib/tipos";
import { ExcluirSessao } from "./ExcluirSessao";

export default async function DetalheSessao({ params }: PageProps<"/admin/sessoes/[id]">) {
  const { id } = await params;
  const supabase = await exigirAdmin();
  const [{ data: s }, { data: config }] = await Promise.all([
    supabase
      .from("sessoes")
      .select("*, exercicios:sessao_exercicios(*, series:sessao_series(*))")
      .eq("id", id)
      .order("ordem", { referencedTable: "sessao_exercicios" })
      .maybeSingle(),
    supabase.from("configuracoes").select("nome_profissional, whatsapp").maybeSingle(),
  ]);
  if (!s) notFound();
  const sessao = {
    ...s,
    profissional: config?.nome_profissional ?? null,
    whatsapp: config?.whatsapp ?? null,
    exercicios: [...s.exercicios]
      .sort((a, b) => a.ordem - b.ordem)
      .map((e) => ({ ...e, series: [...e.series].sort((a, b) => a.ordem - b.ordem) })),
  } as unknown as Sessao;
  const d = duracaoMin(sessao.iniciada_em, sessao.finalizada_em);

  return (
    <>
      <Cabecalho
        titulo={sessao.treino_nome}
        trilha={[
          { href: "/admin/sessoes", rotulo: "Histórico" },
          { href: `/admin/alunos/${sessao.aluno_id}`, rotulo: sessao.aluno_nome },
        ]}
        subtitulo={
          <>
            {sessao.status === "finalizada" ? `Finalizada em ${formatarDataHora(sessao.finalizada_em)}` : `Em andamento desde ${formatarDataHora(sessao.iniciada_em)}`}
            {d !== null ? ` · ${formatarDuracao(d)}` : ""}
            {sessao.ficha_nome ? ` · Ficha ${sessao.ficha_nome}` : ""}
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-4">
          {sessao.exercicios.map((ex, i) => (
            <section key={ex.id} className="overflow-hidden rounded-xl border border-linha bg-superficie">
              <div className="flex flex-wrap items-baseline justify-between gap-2 bg-vermelho px-5 py-2.5">
                <h2 className="titulo text-xl">{i + 1}. {ex.nome}</h2>
                <span className="text-sm">{ex.series.length} séries{ex.repeticoes ? ` · ${ex.repeticoes} reps` : ""}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[15px]">
                  <thead className="text-[12px] tracking-wide text-cinza uppercase">
                    <tr>
                      <th className="px-5 py-2 font-semibold">Nº</th>
                      <th className="px-5 py-2 font-semibold">Série</th>
                      <th className="px-5 py-2 font-semibold">Planejado</th>
                      <th className="px-5 py-2 text-right font-semibold">Carga</th>
                      <th className="px-5 py-2 text-right font-semibold">Reps</th>
                      <th className="px-5 py-2 font-semibold">PSE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ex.series.map((se, j) => (
                      <tr key={se.id} className="border-t border-linha">
                        <td className="px-5 py-2 text-cinza">{se.identificacao || j + 1}</td>
                        <td className="px-5 py-2 font-semibold">{se.nome || "—"}</td>
                        <td className="px-5 py-2 text-cinza">{se.repeticoes_planejadas || "—"}</td>
                        <td className="px-5 py-2 text-right font-semibold">{se.carga !== null ? `${String(se.carga).replace(".", ",")} kg` : "—"}</td>
                        <td className="px-5 py-2 text-right font-semibold">{se.repeticoes ?? "—"}</td>
                        <td className="px-5 py-2">{textoPse(se.pse)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {ex.observacoes_aluno && (
                <p className="border-t border-linha px-5 py-3 text-sm"><strong>Observações do aluno:</strong> {ex.observacoes_aluno}</p>
              )}
            </section>
          ))}
          <section className="cartao-admin">
            <h2 className="titulo mb-2 text-xl text-vermelho-texto">Observações gerais</h2>
            <p className="whitespace-pre-wrap text-[15px]">{sessao.observacoes_gerais || "Nenhuma observação."}</p>
          </section>
        </div>
        <aside className="flex flex-col gap-4">
          <div className="cartao-admin flex flex-col gap-3 xl:sticky xl:top-6">
            <h2 className="titulo text-xl">Relatório PDF</h2>
            <CompartilharPdf sessao={sessao} compacto />
            <ExcluirSessao id={sessao.id} alunoId={sessao.aluno_id} />
          </div>
        </aside>
      </div>
    </>
  );
}
