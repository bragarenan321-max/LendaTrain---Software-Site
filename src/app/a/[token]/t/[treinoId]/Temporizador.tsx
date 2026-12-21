"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { relogio } from "@/lib/prescricao";

/**
 * Cronômetro regressivo único da tela de treino (descanso e isométrico).
 * Baseado no horário de término, e não em "ticks": continua certo mesmo com a tela bloqueada
 * ou o navegador em segundo plano.
 */
export type Contagem = {
  id: string;
  tipo: "descanso" | "isometrico";
  rotulo: string;
  detalhe?: string;
  total: number;
  /** Chamado ao terminar ou ao encerrar, com os segundos efetivamente cronometrados. */
  aoTerminar?: (segundos: number, completou: boolean) => void;
};

type Estado = Contagem & { fimEm: number | null; restantePausado: number | null };

type Api = {
  atual: Estado | null;
  iniciar: (c: Contagem) => void;
  pausar: () => void;
  continuar: () => void;
  reiniciar: () => void;
  encerrar: () => void;
};

const Ctx = createContext<Api | null>(null);

export function useTemporizador() {
  const c = useContext(Ctx);
  if (!c) throw new Error("Temporizador fora do provedor");
  return c;
}

/** Atualiza a cada 250 ms enquanto `ativo`. */
export function useAgora(ativo: boolean) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!ativo) return;
    const primeiro = setTimeout(() => setAgora(Date.now()), 0);
    const t = setInterval(() => setAgora(Date.now()), 250);
    return () => {
      clearTimeout(primeiro);
      clearInterval(t);
    };
  }, [ativo]);
  return agora;
}

/** Bip curto + vibração (quando o aparelho permite). */
export function avisar(longo = false) {
  try {
    navigator.vibrate?.(longo ? [300, 120, 300] : 180);
  } catch {}
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = longo ? 880 : 660;
    g.gain.value = 0.08;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + (longo ? 0.45 : 0.18));
    o.onended = () => void ctx.close();
  } catch {}
}

const restanteDe = (e: Estado, agora: number) =>
  e.restantePausado !== null ? e.restantePausado : e.fimEm !== null ? Math.min(e.total, Math.max(0, (e.fimEm - agora) / 1000)) : e.total;

export function ProvedorTemporizador({ children }: { children: ReactNode }) {
  const [atual, setAtual] = useState<Estado | null>(null);
  const ref = useRef<Estado | null>(null);
  useEffect(() => {
    ref.current = atual;
  }, [atual]);

  const finalizar = useCallback((completou: boolean) => {
    const e = ref.current;
    if (!e) return;
    const feito = Math.round(e.total - restanteDe(e, Date.now()));
    setAtual(null);
    e.aoTerminar?.(completou ? e.total : Math.max(0, feito), completou);
  }, []);

  const api = useMemo<Api>(
    () => ({
      atual,
      iniciar: (c) => {
        // Trocar de cronômetro encerra o anterior registrando o que foi feito
        if (ref.current && ref.current.id !== c.id) finalizar(false);
        setAtual({ ...c, fimEm: Date.now() + c.total * 1000, restantePausado: null });
      },
      pausar: () => setAtual((e) => (e && e.restantePausado === null ? { ...e, restantePausado: restanteDe(e, Date.now()), fimEm: null } : e)),
      continuar: () => setAtual((e) => (e && e.restantePausado !== null ? { ...e, fimEm: Date.now() + e.restantePausado * 1000, restantePausado: null } : e)),
      reiniciar: () => setAtual((e) => (e ? { ...e, fimEm: Date.now() + e.total * 1000, restantePausado: null } : e)),
      encerrar: () => finalizar(false),
    }),
    [atual, finalizar],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <PainelTempo
        api={api}
        onFim={(chave) => {
          // Só fecha se ainda for o mesmo cronômetro (o aluno pode ter reiniciado)
          const e = ref.current;
          if (e && `${e.id}${e.fimEm}` === chave) finalizar(true);
        }}
      />
    </Ctx.Provider>
  );
}

function PainelTempo({ api, onFim }: { api: Api; onFim: (chave: string) => void }) {
  const e = api.atual;
  const agora = useAgora(!!e && e.restantePausado === null);
  const restante = e ? restanteDe(e, agora) : 0;
  const acabou = !!e && e.restantePausado === null && restante <= 0;
  const avisado = useRef<string | null>(null);

  useEffect(() => {
    if (!e || !acabou) return;
    const chave = `${e.id}${e.fimEm}`;
    if (avisado.current === chave) return;
    avisado.current = chave;
    avisar(true);
    // Mostra "concluído" por um instante e fecha (registrando o tempo, no isométrico)
    setTimeout(() => onFim(chave), 1200);
  }, [acabou, e, onFim]);

  if (!e) return null;
  const pct = e.total ? Math.min(100, ((e.total - restante) / e.total) * 100) : 100;
  const pausado = e.restantePausado !== null;
  const cor = e.tipo === "descanso" ? "bg-sky-500" : "bg-vermelho";
  return (
    <div
      role="timer"
      aria-label={`${e.rotulo}: ${relogio(restante)}`}
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-borda bg-[#0b0b0b]/97 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.6)] backdrop-blur"
    >
      <div className="mx-auto flex max-w-xl flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className={`text-[12px] font-bold tracking-wide uppercase ${e.tipo === "descanso" ? "text-sky-300" : "text-vermelho-texto"}`}>
              {acabou ? (e.tipo === "descanso" ? "Descanso concluído" : "Tempo concluído") : e.rotulo}
            </p>
            {e.detalhe && <p className="truncate text-[13px] text-cinza">{e.detalhe}</p>}
          </div>
          <p className={`font-mono text-[44px] leading-none font-bold tabular-nums ${acabou ? "text-sucesso" : pausado ? "text-cinza" : "text-white"}`}>
            {relogio(Math.ceil(restante))}
          </p>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-linha">
          <div className={`h-1.5 ${cor} transition-[width] duration-200`} style={{ width: `${pct}%` }} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {pausado ? (
            <button type="button" onClick={api.continuar} className="h-12 rounded-xl bg-verde font-semibold">Continuar</button>
          ) : (
            <button type="button" onClick={api.pausar} disabled={acabou} className="h-12 rounded-xl border border-borda font-semibold disabled:opacity-40">Pausar</button>
          )}
          <button type="button" onClick={api.reiniciar} className="h-12 rounded-xl border border-borda font-semibold">Reiniciar</button>
          <button type="button" onClick={api.encerrar} className="h-12 rounded-xl border border-vermelho/60 font-semibold text-vermelho-texto">Encerrar</button>
        </div>
      </div>
    </div>
  );
}

/** Espaço no fim da página para o painel não cobrir o último conteúdo. */
export function EspacoTemporizador() {
  const { atual } = useTemporizador();
  return atual ? <div aria-hidden="true" className="h-40" /> : null;
}
