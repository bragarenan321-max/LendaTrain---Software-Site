"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AVISO_PSE_ACIMA, ESCALA_PSE, EXPLICACAO_PSE } from "@/lib/pse";

/** Cor de cada faixa da escala (fácil → difícil). */
const corPse = (v: number) => (v <= 3 ? "bg-emerald-600" : v <= 5 ? "bg-lime-600" : v <= 7 ? "bg-amber-500" : v <= 8 ? "bg-orange-600" : "bg-red-700");

/**
 * Campo de PSE da área do aluno: toca no campo, abre a escala com a explicação de cada valor
 * e escolhe. O "i" mostra o significado do valor escolhido. Avisa se passar da PSE prescrita.
 */
export function CampoPse({ valor, alvo, onMudar, rotulo = "PSE" }: { valor: string; alvo: number | null; onMudar: (v: string) => void; rotulo?: string }) {
  const [aberto, setAberto] = useState<"escolher" | "explicar" | null>(null);
  const n = valor === "" ? null : Number(valor);
  const item = n === null ? null : ESCALA_PSE.find((p) => p.valor === n);
  const acima = n !== null && alvo !== null && n > alvo;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-cinza">
          <span id={undefined}>
            {rotulo}
            {alvo !== null && <span className="ml-1 font-semibold text-white">· prescrita {alvo}</span>}
          </span>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={n === null ? `${rotulo}: selecionar` : `${rotulo}: ${n}${item?.rotulo ? ` — ${item.rotulo}` : ""}. Tocar para mudar`}
            onClick={() => setAberto("escolher")}
            className={`campo flex h-[52px] items-center gap-3 text-left text-[16px] ${n === null ? "text-cinza" : "font-semibold"}`}
          >
            {n === null ? (
              "Selecione a PSE"
            ) : (
              <>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[17px] font-bold text-white ${corPse(n)}`}>{n}</span>
                <span className="truncate">{EXPLICACAO_PSE[n].descricao}</span>
              </>
            )}
          </button>
        </div>
        <button
          type="button"
          onClick={() => setAberto(n === null ? "escolher" : "explicar")}
          aria-label={n === null ? "Ver a escala de PSE" : `O que significa PSE ${n}`}
          className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl border-[1.5px] border-borda text-[18px] font-bold text-cinza"
        >
          i
        </button>
      </div>
      {acima && (
        <p role="alert" className="flex gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-[13px] leading-snug text-amber-100">
          <span aria-hidden="true">⚠</span>
          <span>
            {AVISO_PSE_ACIMA} <span className="text-amber-300">(prescrita {alvo}, registrada {n})</span>
          </span>
        </p>
      )}
      {aberto === "escolher" && (
        <Folha titulo="Escala de PSE" onFechar={() => setAberto(null)}>
          <p className="text-[13px] text-cinza">Percepção Subjetiva de Esforço: o quanto a série foi difícil para você. Toque no valor.</p>
          {alvo !== null && <p className="text-[13px] text-white">PSE prescrita pelo profissional: <strong>{alvo}</strong></p>}
          <ul className="flex flex-col gap-1.5">
            {[...ESCALA_PSE].reverse().map((p) => {
              const ex = EXPLICACAO_PSE[p.valor];
              const marcado = n === p.valor;
              return (
                <li key={p.valor}>
                  <button
                    type="button"
                    onClick={() => {
                      onMudar(String(p.valor));
                      setAberto(null);
                    }}
                    aria-pressed={marcado}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${marcado ? "border-white bg-white/10" : "border-linha"} ${alvo !== null && p.valor > alvo ? "opacity-80" : ""}`}
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[19px] font-bold ${corPse(p.valor)}`}>{p.valor}</span>
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold">
                        {ex.descricao}
                        {alvo === p.valor && <span className="ml-2 rounded bg-white/15 px-1.5 text-[11px] font-bold">PRESCRITA</span>}
                      </span>
                      <span className="block text-[13px] text-cinza">{ex.intensidade}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {n !== null && (
            <button type="button" className="py-2 text-sm text-cinza underline" onClick={() => { onMudar(""); setAberto(null); }}>
              Limpar PSE
            </button>
          )}
        </Folha>
      )}
      {aberto === "explicar" && n !== null && (
        <Folha titulo={`PSE ${n}`} onFechar={() => setAberto(null)}>
          <div className="flex items-center gap-4">
            <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-[32px] font-bold ${corPse(n)}`}>{n}</span>
            <div>
              <p className="text-[13px] text-cinza">Descrição do esforço</p>
              <p className="titulo text-[24px] leading-tight">{EXPLICACAO_PSE[n].descricao}</p>
            </div>
          </div>
          <dl className="flex flex-col gap-3 rounded-2xl bg-superficie p-4 text-[15px]">
            <div>
              <dt className="text-[12px] font-bold tracking-wide text-cinza uppercase">Intensidade</dt>
              <dd>{EXPLICACAO_PSE[n].intensidade}</dd>
            </div>
            {EXPLICACAO_PSE[n].descricao.includes("reserva") && (
              <div>
                <dt className="text-[12px] font-bold tracking-wide text-cinza uppercase">Repetições na reserva</dt>
                <dd>Quantas repetições ainda daria para fazer com boa técnica ao terminar a série.</dd>
              </div>
            )}
          </dl>
          <button type="button" onClick={() => setAberto("escolher")} className="h-12 rounded-xl border border-borda font-semibold">Ver a escala completa / mudar</button>
        </Folha>
      )}
    </div>
  );
}

/** Folha que sobe do rodapé (no celular) ou janela central (no computador). */
export function Folha({ titulo, onFechar, children }: { titulo: string; onFechar: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = antes;
    };
  }, [onFechar]);
  // Portal no <body>: um ancestral com transform/filtro (ex.: animação do cartão) faria o "fixed"
  // ficar preso dentro do cartão em vez de cobrir a tela.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label={titulo}>
      <button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-0 cursor-default" onClick={onFechar} />
      <div
        className="relative flex max-h-[90dvh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-3xl border-t-4 border-vermelho bg-[#0d0d0d] px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="titulo text-[28px] leading-none">{titulo}</h2>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="flex h-10 w-10 items-center justify-center rounded-full border border-borda text-lg">×</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
