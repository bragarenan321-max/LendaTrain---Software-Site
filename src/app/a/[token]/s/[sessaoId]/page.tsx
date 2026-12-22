import Link from "next/link";
import { redirect } from "next/navigation";
import { CompartilharPdf } from "@/components/CompartilharPdf";
import { TelaErroAluno } from "@/components/ErroAluno";
import { SeloOrientacao } from "@/components/SeloOrientacao";
import { Logo } from "@/components/Logo";
import { carregarSessao } from "@/lib/aluno";
import { duracaoMin, formatarData, formatarDuracao, formatarHora } from "@/lib/datas";
import { rotuloTipoSerie } from "@/lib/prescricao";
import { textoPse } from "@/lib/pse";
import { nomeRealizado, resultadoOrientacao, resumoOrientacao, textoCardio, textoCarga, textoEtapas } from "@/lib/relatorio";
import { ehValida, volumeSessao } from "@/lib/volume";

export default async function ConclusaoTreino({ params, searchParams }: PageProps<"/a/[token]/s/[sessaoId]">) {
  const { token, sessaoId } = await params;
  const { novo } = await searchParams;
  const { dados: sessao, erro } = await carregarSessao(token, sessaoId);
  if (!sessao) return <TelaErroAluno erro={erro ?? "falha"} voltar={`/a/${token}`} />;
  if (sessao.status !== "finalizada" && sessao.treino_id) redirect(`/a/${token}/t/${sessao.treino_id}`);

  const data = sessao.finalizada_em ?? sessao.iniciada_em;
  const d = duracaoMin(sessao.iniciada_em, sessao.finalizada_em);
  const vol = volumeSessao(sessao);
  const orient = resumoOrientacao(sessao);
  return (
    <main className="flex flex-col gap-5 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-10">
      <div className="flex justify-center">
        <Logo largura={150} prioridade />
      </div>
      <div className="flex flex-col items-center gap-2 text-center">
        {novo && (
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-vermelho" aria-hidden="true">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><path d="M5 12l5 5L20 7" /></svg>
          </span>
        )}
        <h1 className="titulo text-[40px] leading-none">{novo ? "Treino salvo!" : "Relatório do treino"}</h1>
        <p className="text-cinza">
          {sessao.treino_nome} · {formatarData(data)} · {formatarHora(data)}
          {d !== null ? ` · ${formatarDuracao(d)}` : ""}
        </p>
        <p className="text-[15px]">
          <strong>{vol.validasFeitas}</strong> de {vol.validasPrescritas} séries válidas
          {vol.cardioPrescritos ? <> · cardio {vol.cardioFeitos}/{vol.cardioPrescritos}</> : null}
        </p>
        {orient && <p className="text-[15px]">Orientação do profissional atingida em <strong>{orient.atingidas}</strong> de {orient.total} {orient.total === 1 ? "série" : "séries"}</p>}
      </div>

      <CompartilharPdf sessao={sessao} />

      <details className="rounded-2xl border border-linha bg-superficie">
        <summary className="cursor-pointer px-4 py-3.5 font-semibold">Ver o que foi registrado</summary>
        <div className="flex flex-col gap-4 px-4 pb-4">
          {sessao.exercicios.map((ex, i) => {
            const real = nomeRealizado(ex);
            return (
            <div key={ex.id} className="flex flex-col gap-1.5">
              <p className="titulo text-lg text-vermelho-texto">{i + 1}. {real.nome}</p>
              {real.nota && <p className="text-[13px] text-sky-300">{real.nota}</p>}
              {ex.tipo === "cardio" ? (
                <p className="text-sm">{textoCardio(ex).realizado}</p>
              ) : (
              <ul className="flex flex-col gap-1 text-sm">
                {ex.series.map((s, j) => {
                  const orientacao = resultadoOrientacao(s, ex);
                  return (
                  <li key={s.id} className={`flex flex-col border-b border-linha pb-1 ${ehValida(s) ? "" : "text-cinza"}`}>
                    <span className="flex justify-between gap-2">
                      <span>Série {s.identificacao || j + 1}{s.nome ? ` — ${s.nome}` : ""}{ehValida(s) ? "" : ` (${rotuloTipoSerie(s.tipo).toLowerCase()})`}</span>
                      <span className="text-right text-cinza">
                        {textoCarga(s.carga)} · {ex.tipo === "isometrico" ? `${s.duracao_seg ?? "—"} s` : `${s.repeticoes ?? "—"} reps`} · PSE {textoPse(s.pse)}
                      </span>
                    </span>
                    {textoEtapas(s) && <span className="text-[13px] text-cinza">{textoEtapas(s)}</span>}
                    {orientacao && <SeloOrientacao resultado={orientacao} />}
                  </li>
                  );
                })}
              </ul>
              )}
              {ex.observacoes_aluno && <p className="text-sm text-cinza">Obs.: {ex.observacoes_aluno}</p>}
            </div>
            );
          })}
          {sessao.observacoes_gerais && <p className="text-sm"><strong>Observações gerais:</strong> {sessao.observacoes_gerais}</p>}
        </div>
      </details>

      <Link href={`/a/${token}`} className="flex h-14 items-center justify-center rounded-2xl border border-borda font-semibold">
        Voltar ao início
      </Link>
    </main>
  );
}
