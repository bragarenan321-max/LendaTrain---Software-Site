"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ESCALA_PSE, nivelPse, textoPse, type NivelPse } from "@/lib/pse";

/** Cor de cada faixa da escala (fácil → difícil). */
const corPse = (v: number) => (v <= 3 ? "bg-emerald-600" : v <= 5 ? "bg-lime-600" : v <= 7 ? "bg-amber-500" : v <= 8 ? "bg-orange-600" : "bg-red-700");

/** Nome do nível em destaque e a descrição embaixo, menor. */
function TextoNivel({ nivel, grande = false }: { nivel: NivelPse; grande?: boolean }) {
  return (
    <span className="flex min-w-0 flex-col">
      {nivel.nome && <span className={grande ? "titulo text-[26px] leading-tight" : "text-[16px] leading-tight font-bold text-white"}>{nivel.nome}</span>}
      {nivel.descricao && <span className={`${grande ? "text-[15px]" : "text-[13px]"} leading-snug font-normal text-cinza`}>{nivel.descricao}</span>}
    </span>
  );
}

/**
 * Campo de PSE da área do aluno: toca no campo, abre a escala com a explicação de cada valor
 * e escolhe. O "i" mostra o significado do valor escolhido.
 */
export function CampoPse({ valor, onMudar, rotulo = "PSE", ultima = null }: { valor: string; onMudar: (v: string) => void; rotulo?: string; ultima?: number | null }) {
  const [aberto, setAberto] = useState<"escolher" | "explicar" | null>(null);
  const n = valor === "" ? null : Number(valor);
  const item = nivelPse(n);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-cinza">
          <span>{rotulo}</span>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={n === null ? `${rotulo}: selecionar` : `${rotulo}: ${textoPse(n)}. Tocar para mudar`}
            onClick={() => setAberto("escolher")}
            className={`campo flex h-[56px] items-center gap-3 text-left text-[16px] ${n === null ? "text-cinza" : "font-semibold"}`}
          >
            {n === null ? (
              "Selecione a PSE"
            ) : (
              <>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[17px] font-bold text-white ${corPse(n)}`}>{n}</span>
                {item && <TextoNivel nivel={item} />}
              </>
            )}
          </button>
        </div>
        <button
          type="button"
          onClick={() => setAberto(n === null ? "escolher" : "explicar")}
          aria-label={n === null ? "Ver a escala de PSE" : `O que significa PSE ${n}`}
          className="flex h-[56px] w-[52px] shrink-0 items-center justify-center rounded-xl border-[1.5px] border-borda text-[18px] font-bold text-cinza"
        >
          i
        </button>
      </div>
      {ultima !== null && <p className="text-[12px] text-cinza">Última: {textoPse(ultima)}</p>}
      {aberto === "escolher" && (
        <Folha titulo="Escala de PSE" onFechar={() => setAberto(null)}>
          <p className="text-[13px] text-cinza">Percepção Subjetiva de Esforço: o quanto a série foi difícil para você. Toque no valor.</p>
          <ul className="flex flex-col gap-1.5">
            {[...ESCALA_PSE].reverse().map((p) => {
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
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${marcado ? "border-white bg-white/10" : "border-linha"}`}
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[19px] font-bold ${corPse(p.valor)}`}>{p.valor}</span>
                    <TextoNivel nivel={p} />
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
            {item && <TextoNivel nivel={item} grande />}
          </div>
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
