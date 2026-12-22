import { notFound } from "next/navigation";
import { Cabecalho } from "@/components/Cabecalho";
import { CompartilharPdf } from "@/components/CompartilharPdf";
import { exigirAdmin } from "@/lib/admin";
import { duracaoMin, formatarDataHora, formatarDuracao } from "@/lib/datas";
import { resumoTecnica, rotuloTipoSerie } from "@/lib/prescricao";
import { nivelPse } from "@/lib/pse";
import { nomeRealizado, planejadoSerie, resultadoOrientacao, resumoOrientacao, textoCardio, textoCarga, textoEtapas, textoUltimaVez } from "@/lib/relatorio";
import { ehValida, volumeExercicio, volumeSessao } from "@/lib/volume";
import type { Sessao } from "@/lib/tipos";
import { SeloOrientacao } from "@/components/SeloOrientacao";
import { ExcluirSessao } from "./ExcluirSessao";

export default async function DetalheSessao({ params }: PageProps<"/admin/sessoes/[id]">) {
  const { id } = await params;
  const supabase = await exigirAdmin();
  const [{ data: s }, { data: config }, { data: ultimos }] = await Promise.all([
    supabase
      .from("sessoes")
      .select("*, exercicios:sessao_exercicios(*, series:sessao_series(*))")
      .eq("id", id)
      .order("ordem", { referencedTable: "sessao_exercicios" })
      .maybeSingle(),
    supabase.from("configuracoes").select("nome_profissional, whatsapp").maybeSingle(),
    supabase.rpc("sessao_ultimos", { p_sessao_id: id }),
  ]);
  if (!s) notFound();
  const sessao = {
    ...s,
    ultimos: ultimos ?? {},
    profissional: config?.nome_profissional ?? null,
    whatsapp: config?.whatsapp ?? null,
    exercicios: [...s.exercicios]
      .sort((a, b) => a.ordem - b.ordem)
      .map((e) => ({ ...e, series: [...e.series].sort((a, b) => a.ordem - b.ordem) })),
  } as unknown as Sessao;
  const d = duracaoMin(sessao.iniciada_em, sessao.finalizada_em);
  const vol = volumeSessao(sessao);
  const orient = resumoOrientacao(sessao);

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
          <section className="cartao-admin flex flex-wrap gap-x-8 gap-y-2" aria-label="Volume do treino">
            <p><span className="text-cinza">Séries válidas: </span><strong className="text-lg">{vol.validasFeitas} de {vol.validasPrescritas}</strong></p>
            {vol.outrasFeitas > 0 && <p><span className="text-cinza">Aquecimento / preparo / extra (fora do volume): </span><strong>{vol.outrasFeitas}</strong></p>}
            {vol.cardioPrescritos > 0 && <p><span className="text-cinza">Cardio: </span><strong>{vol.cardioFeitos} de {vol.cardioPrescritos}</strong></p>}
            {orient && <p><span className="text-cinza">Orientação atingida: </span><strong className="text-lg">{orient.atingidas} de {orient.total}</strong></p>}
          </section>
          {sessao.exercicios.map((ex, i) => {
            const real = nomeRealizado(ex);
            const v = volumeExercicio(ex);
            return (
            <section key={ex.id} className={`overflow-hidden rounded-xl border border-linha bg-superficie ${ex.grupo_id ? "border-l-4 border-l-vermelho" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 bg-vermelho px-5 py-2.5">
                <h2 className="titulo text-xl">{i + 1}. {real.nome}{ex.grupo_id ? <span className="ml-2 text-sm not-italic">(bi-set)</span> : null}</h2>
                <span className="text-sm">
                  {ex.tipo === "cardio" ? "Cardio" : `${v.validasFeitas} de ${v.validasPrescritas} séries válidas`}
                  {ex.repeticoes ? ` · ${ex.repeticoes} reps` : ""}
                </span>
              </div>
              {real.nota && <p className="border-b border-linha bg-sky-400/10 px-5 py-2 text-sm">{real.nota}. Prescrição original preservada.</p>}
              {ex.tipo === "cardio" ? (
                <div className="grid gap-1 px-5 py-3 text-[15px]">
                  <p><span className="text-cinza">Prescrito: </span>{textoCardio(ex).prescrito}</p>
                  <p><span className="text-cinza">Realizado: </span><strong>{textoCardio(ex).realizado}</strong></p>
                </div>
              ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[15px]">
                  <thead className="text-[12px] tracking-wide text-cinza uppercase">
                    <tr>
                      <th className="px-5 py-2 font-semibold">Nº</th>
                      <th className="px-5 py-2 font-semibold">Série</th>
                      <th className="px-5 py-2 font-semibold">Tipo</th>
                      <th className="px-5 py-2 font-semibold">Planejado</th>
                      <th className="px-5 py-2 text-right font-semibold">Carga</th>
                      <th className="px-5 py-2 text-right font-semibold">{ex.tipo === "isometrico" ? "Tempo" : "Reps"}</th>
                      <th className="px-5 py-2 font-semibold">PSE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ex.series.map((se, j) => {
                      const etapas = textoEtapas(se);
                      const orientacao = resultadoOrientacao(se, ex);
                      const ultima = textoUltimaVez(sessao, ex, se);
                      const pse = nivelPse(se.pse);
                      return (
                      <tr key={se.id} className={`border-t border-linha align-top ${ehValida(se) ? "" : "text-cinza"}`}>
                        <td className="px-5 py-2 text-cinza">{se.identificacao || j + 1}</td>
                        <td className="px-5 py-2 font-semibold">
                          {se.nome || "—"}
                          {se.tecnica && <span className="block text-[12px] font-normal text-cinza">{resumoTecnica(se.tecnica, se.tecnica_config)}</span>}
                          {etapas && <span className="block text-[13px] font-normal text-white">{etapas}</span>}
                          {orientacao && <SeloOrientacao resultado={orientacao} />}
                          {se.observacoes_planejadas && <span className="block text-[12px] font-normal text-cinza">Observação do profissional: {se.observacoes_planejadas}</span>}
                          {ultima && <span className="block text-[12px] font-normal text-cinza">{ultima}</span>}
                        </td>
                        <td className="px-5 py-2">{ehValida(se) ? <span className="text-sucesso">Válida</span> : rotuloTipoSerie(se.tipo)}</td>
                        <td className="px-5 py-2 text-cinza">{planejadoSerie(se, ex)}</td>
                        <td className="px-5 py-2 text-right font-semibold">{textoCarga(se.carga)}</td>
                        <td className="px-5 py-2 text-right font-semibold">{ex.tipo === "isometrico" ? (se.duracao_seg !== null ? `${se.duracao_seg} s` : "—") : (se.repeticoes ?? "—")}</td>
                        <td className="px-5 py-2">
                          {pse ? <strong className="font-semibold">{pse.valor}{pse.nome ? ` — ${pse.nome}` : ""}</strong> : "—"}
                          {pse?.descricao && <span className="block text-[12px] text-cinza">{pse.descricao}</span>}
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              )}
              {ex.observacoes_profissional && (
                <p className="border-t border-linha px-5 py-3 text-sm"><strong>Observação do profissional:</strong> {ex.observacoes_profissional}</p>
              )}
              {ex.observacoes_aluno && (
                <p className="border-t border-linha px-5 py-3 text-sm"><strong>Observações do aluno:</strong> {ex.observacoes_aluno}</p>
              )}
            </section>
            );
          })}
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
