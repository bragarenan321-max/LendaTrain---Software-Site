"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Sessao } from "@/lib/tipos";
import { TopoExercicio } from "./FichaTreino";
import { FaixaReps } from "./Repeticoes";

/**
 * Prévia do treino: o aluno vê tudo o que vai fazer, sem cronômetro.
 * O tempo só começa a contar quando ele toca em "Iniciar sessão".
 */
export function PreviaTreino({ token, sessao }: { token: string; sessao: Sessao }) {
  const router = useRouter();
  const [estado, setEstado] = useState<"" | "iniciando" | "erro">("");
  const [, iniciarTransicao] = useTransition();

  async function iniciar() {
    if (estado === "iniciando") return;
    setEstado("iniciando");
    try {
      const r = await fetch("/api/aluno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "iniciar", token, treinoId: sessao.treino_id }),
      });
      if (!r.ok) throw new Error();
      window.scrollTo({ top: 0 });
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
      className={`titulo flex items-center justify-center gap-3 rounded-2xl bg-vermelho tracking-wide active:bg-vermelho-escuro disabled:opacity-60 ${
        grande ? "h-20 w-full text-[32px]" : "h-11 shrink-0 px-4 text-[18px]"
      }`}
    >
      {grande && (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
      )}
      {estado === "iniciando" ? "Iniciando…" : grande ? "Iniciar sessão" : "Iniciar"}
    </button>
  );

  return (
    <main className="pb-[max(2rem,env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-linha bg-preto/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur">
        <Link href={`/a/${token}`} aria-label="Voltar aos treinos" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-borda">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <h1 className="titulo min-w-0 flex-1 truncate text-[28px] leading-none">{sessao.treino_nome}</h1>
        {botao(false)}
      </header>

      <div className="flex flex-col gap-8 px-4 pt-5">
        <section className="flex flex-col gap-3 rounded-[18px] border-2 border-vermelho bg-superficie p-4" aria-label="Iniciar sessão">
          {botao(true)}
          <p className="text-center text-[14px] text-cinza">
            Olhe o treino com calma. O tempo só começa a contar quando você tocar em <strong className="text-white">Iniciar sessão</strong>.
          </p>
          {estado === "erro" && (
            <p role="alert" className="text-center text-sm text-vermelho-texto">Sem conexão para iniciar. Verifique a internet e tente de novo.</p>
          )}
        </section>

        {sessao.exercicios.length === 0 && (
          <p className="rounded-2xl border border-linha bg-superficie p-6 text-center text-cinza">Este treino ainda não tem exercícios.</p>
        )}
        {sessao.exercicios.map((ex, i) => (
          <article key={ex.id} className="flex flex-col gap-3.5" aria-labelledby={`ex-${ex.id}`}>
            <TopoExercicio ex={ex} indice={i} />
            {ex.series.length > 0 && (
              <ul className="flex flex-col divide-y divide-linha rounded-[18px] border-2 border-vermelho/60 px-4">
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
        ))}

        {sessao.exercicios.length > 0 && botao(true)}
      </div>
    </main>
  );
}
