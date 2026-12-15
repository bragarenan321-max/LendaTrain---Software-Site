"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Sessao } from "@/lib/tipos";
import { FaixaReps } from "./Repeticoes";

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
        {sessao.exercicios.map((ex, i) => {
          const orientacoes = [ex.instrucoes, ex.descricao].filter(Boolean);
          return (
            <article key={ex.id} className="overflow-hidden rounded-[18px] border-2 border-vermelho bg-superficie" aria-labelledby={`ex-${ex.id}`}>
              <div className="flex items-center justify-between gap-3 bg-vermelho px-4 py-3">
                <div className="min-w-0">
                  <p id={`ex-${ex.id}`} className="titulo text-[22px] leading-tight">{i + 1} - {ex.nome}</p>
                  <p className="text-sm font-semibold">{ex.series.length} série{ex.series.length === 1 ? "" : "s"}</p>
                </div>
                <FaixaReps valor={ex.repeticoes} tamanho="exercicio" />
              </div>
              {(orientacoes.length > 0 || ex.observacoes_profissional) && (
                <div className="flex flex-col gap-1.5 border-b border-linha px-4 py-3 text-[14px] leading-relaxed text-[#c8c8c8]">
                  {orientacoes.map((o, k) => (
                    <p key={k} className="whitespace-pre-wrap">
                      {k === 0 && <strong className="text-white">Orientação: </strong>}
                      {o}
                    </p>
                  ))}
                  {ex.observacoes_profissional && (
                    <p className="whitespace-pre-wrap">
                      <strong className="text-white">Observação do treinador: </strong>
                      {ex.observacoes_profissional}
                    </p>
                  )}
                </div>
              )}
              {ex.series.length > 0 && (
                <ul className="flex flex-col divide-y divide-linha px-4">
                  {ex.series.map((s, j) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-base font-bold">
                          Série {s.identificacao || j + 1}
                          {s.nome ? ` — ${s.nome}` : ""}
                        </p>
                        {s.observacoes_planejadas && <p className="text-[13px] text-cinza">{s.observacoes_planejadas}</p>}
                      </div>
                      <FaixaReps valor={s.repeticoes_planejadas} />
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}

        {sessao.exercicios.length > 0 && botao(true)}
      </div>
    </main>
  );
}
