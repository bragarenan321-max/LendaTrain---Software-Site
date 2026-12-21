"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { descansoDaSerie, textoTempo } from "@/lib/prescricao";
import type { ExercicioSessao, Sessao } from "@/lib/tipos";
import { ehValida, textoSeriesExercicio } from "@/lib/volume";
import { FaixaReps } from "./Repeticoes";
import { DescricaoTecnica, MetasSerie, OrientacaoSerie, OrientacoesExercicio, ResumoCardio, SeloTipo, montarBlocos } from "./partes";

/**
 * Prévia do treino: o aluno vê tudo o que vai fazer, sem cronômetro.
 * Sem fotos nem vídeos aqui: só a lista completa e detalhada.
 * O tempo só começa a contar quando ele toca em "Iniciar treino".
 */
export function PreviaTreino({ token, sessao }: { token: string; sessao: Sessao }) {
  const router = useRouter();
  const [estado, setEstado] = useState<"" | "iniciando" | "erro">("");
  const [, iniciarTransicao] = useTransition();
  const [saindo, setSaindo] = useState(false);

  async function iniciar() {
    if (estado === "iniciando") return;
    setEstado("iniciando");
    const inicio = Date.now();
    try {
      const r = await fetch("/api/aluno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "iniciar", token, treinoId: sessao.treino_id }),
      });
      if (!r.ok) throw new Error();
      // Deixa a animação de saída terminar e avisa a ficha para entrar animada
      setSaindo(true);
      try {
        sessionStorage.setItem("lendatrain:entrada-animada", "1");
      } catch {}
      await new Promise((ok) => setTimeout(ok, Math.max(0, 320 - (Date.now() - inicio))));
      window.scrollTo({ top: 0, behavior: "instant" });
      iniciarTransicao(() => router.refresh());
    } catch {
      setEstado("erro");
    }
  }

  const botao = (grande: boolean) => (
    <button
      type="button"
      onClick={iniciar}
      disabled={estado === "iniciando"}
      className={`titulo flex items-center justify-center gap-3 rounded-2xl bg-verde tracking-wide active:bg-verde-escuro disabled:opacity-60 ${
        grande ? "h-20 w-full text-[32px]" : "h-11 shrink-0 px-4 text-[18px]"
      } ${estado === "iniciando" ? "lt-pulso" : ""}`}
    >
      {grande && (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
      )}
      {estado === "iniciando" ? "Iniciando…" : grande ? "Iniciar treino" : "Iniciar"}
    </button>
  );

  return (
    <main className={`pb-[max(2rem,env(safe-area-inset-bottom))] ${saindo ? "lt-saindo" : ""}`}>
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-linha bg-preto/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur">
        <Link href={`/a/${token}`} aria-label="Voltar aos treinos" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-borda">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <h1 className="titulo min-w-0 flex-1 truncate text-[28px] leading-none">{sessao.treino_nome}</h1>
        {botao(false)}
      </header>

      <div className="flex flex-col gap-8 px-4 pt-5">
        <section className="flex flex-col gap-3 rounded-[18px] border-2 border-verde/60 bg-superficie p-4" aria-label="Iniciar treino">
          {botao(true)}
          <p className="text-center text-[14px] text-cinza">
            Olhe o treino com calma. O tempo só começa a contar quando você tocar em <strong className="text-white">Iniciar treino</strong>.
          </p>
          {estado === "erro" && (
            <p role="alert" className="text-center text-sm text-vermelho-texto">Sem conexão para iniciar. Verifique a internet e tente de novo.</p>
          )}
        </section>

        {sessao.exercicios.length === 0 && (
          <p className="rounded-2xl border border-linha bg-superficie p-6 text-center text-cinza">Este treino ainda não tem exercícios.</p>
        )}
        {sessao.exercicios.length > 0 && (
          <h2 className="titulo -mb-4 text-[26px] leading-none">
            Seu treino <span className="text-cinza">· {sessao.exercicios.length} exercício{sessao.exercicios.length === 1 ? "" : "s"}</span>
          </h2>
        )}
        {montarBlocos(sessao.exercicios).map((bl) =>
          bl.tipo === "biset" ? (
            <section key={bl.a.id} className="flex flex-col gap-3 border-l-4 border-vermelho pl-3" aria-label={`Bi-set ${bl.letra}`}>
              <p className="titulo text-[24px] leading-none text-vermelho-texto">Bi-set {bl.letra}</p>
              <p className="-mt-1 text-[14px] text-[#c8c8c8]">
                1 série de {bl.letra}1{bl.a.grupo_intervalo_seg ? `, ${textoTempo(bl.a.grupo_intervalo_seg)} de intervalo,` : " e logo"} 1 série de {bl.letra}2
                {bl.a.grupo_descanso_seg ? `; descanso de ${textoTempo(bl.a.grupo_descanso_seg)} e repete.` : "; repete."}
              </p>
              <CartaoPrevia ex={bl.a} rotulo={`${bl.letra}1`} />
              <CartaoPrevia ex={bl.b} rotulo={`${bl.letra}2`} />
            </section>
          ) : (
            <CartaoPrevia key={bl.ex.id} ex={bl.ex} rotulo={String(bl.indice + 1)} />
          ),
        )}

        {sessao.exercicios.length > 0 && botao(true)}
      </div>
    </main>
  );
}

function CartaoPrevia({ ex, rotulo }: { ex: ExercicioSessao; rotulo: string }) {
  return (
    <article className="overflow-hidden rounded-[18px] border-2 border-vermelho bg-superficie" aria-labelledby={`ex-${ex.id}`}>
      <div className="flex items-center justify-between gap-3 bg-vermelho px-4 py-3">
        <div className="min-w-0">
          <p id={`ex-${ex.id}`} className="titulo text-[22px] leading-tight">{rotulo} - {ex.nome}</p>
          <p className="text-sm font-semibold">{ex.tipo === "cardio" ? "Cardio" : textoSeriesExercicio(ex)}{ex.tipo === "isometrico" ? " · isométrico" : ""}</p>
        </div>
        {ex.tipo !== "cardio" && <FaixaReps valor={ex.repeticoes} tamanho="exercicio" />}
      </div>
      <div className="border-b border-linha px-4 py-3 empty:hidden">
        <OrientacoesExercicio ex={ex} compacto />
      </div>
      {ex.tipo === "cardio" && (
        <div className="px-4 py-3">
          <ResumoCardio ex={ex} />
        </div>
      )}
      {ex.series.length > 0 && (
        <ul className="flex flex-col divide-y divide-linha px-4">
          {ex.series.map((s, j) => {
            const desc = descansoDaSerie(s, ex);
            return (
              <li key={s.id} className={`flex flex-col gap-2 py-3 ${ehValida(s) ? "" : "opacity-80"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-base font-bold">
                      Série {s.identificacao || j + 1}
                      {s.nome ? ` — ${s.nome}` : ""}
                    </p>
                    <SeloTipo serie={s} />
                    {desc ? <p className="text-[12px] text-sky-300">Descanso {textoTempo(desc)}</p> : null}
                  </div>
                  <MetasSerie serie={s} ex={ex} />
                </div>
                <OrientacaoSerie serie={s} />
                <DescricaoTecnica serie={s} />
              </li>
            );
          })}
        </ul>
      )}
      {ex.substitutos.length > 0 && (
        <p className="border-t border-linha px-4 py-2.5 text-[13px] text-cinza">
          {ex.substitutos.length} alternativa{ex.substitutos.length === 1 ? "" : "s"} se o equipamento estiver ocupado ou indisponível.
        </p>
      )}
    </article>
  );
}
