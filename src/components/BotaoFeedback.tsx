"use client";

import { useState } from "react";

const TIPOS = [
  { valor: "problema", rotulo: "Problema" },
  { valor: "sugestao", rotulo: "Sugestão" },
  { valor: "elogio", rotulo: "Elogio" },
] as const;

const ERROS: Record<string, string> = {
  limite_feedback: "Você já enviou muitos feedbacks hoje. Tente amanhã.",
  mensagem_vazia: "Escreva sua mensagem.",
};

/** Botão "Enviar feedback": a mensagem vai direto para a conta Dev. */
export function BotaoFeedback({ token, classe }: { token?: string; classe?: string }) {
  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState<(typeof TIPOS)[number]["valor"]>("problema");
  const [mensagem, setMensagem] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "ok" | string>("");

  async function enviar() {
    if (!mensagem.trim()) return setEstado(ERROS.mensagem_vazia);
    setEstado("enviando");
    try {
      const r = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo, mensagem, caminho: window.location.pathname, token }),
      });
      if (!r.ok) {
        const c = await r.json().catch(() => ({}));
        return setEstado(ERROS[c.erro] ?? "Não foi possível enviar agora. Verifique a internet e tente de novo.");
      }
      setMensagem("");
      setEstado("ok");
    } catch {
      setEstado("Não foi possível enviar agora. Verifique a internet e tente de novo.");
    }
  }

  return (
    <>
      <button type="button" onClick={() => { setAberto(true); setEstado(""); }} className={classe ?? "text-[13px] text-cinza underline underline-offset-4"}>
        Enviar feedback
      </button>
      {aberto && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="titulo-feedback">
          <div className="flex w-full max-w-lg flex-col gap-4 rounded-t-3xl border-t-4 border-vermelho bg-[#0d0d0d] px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-left sm:rounded-3xl">
            <h2 id="titulo-feedback" className="titulo text-[30px] leading-none">Enviar feedback</h2>
            {estado === "ok" ? (
              <>
                <p className="text-sucesso">Recebido! Obrigado por ajudar a melhorar o LENDATRAIN.</p>
                <button type="button" onClick={() => setAberto(false)} className="h-12 rounded-2xl border border-borda font-semibold">Fechar</button>
              </>
            ) : (
              <>
                <div className="flex gap-2" role="radiogroup" aria-label="Tipo de feedback">
                  {TIPOS.map((t) => (
                    <button
                      key={t.valor}
                      type="button"
                      role="radio"
                      aria-checked={tipo === t.valor}
                      onClick={() => setTipo(t.valor)}
                      className={`h-11 flex-1 rounded-xl border text-[15px] font-semibold ${tipo === t.valor ? "border-vermelho bg-vermelho text-white" : "border-borda text-cinza"}`}
                    >
                      {t.rotulo}
                    </button>
                  ))}
                </div>
                <label className="flex flex-col gap-1.5 text-[13px] text-cinza">
                  Sua mensagem
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={mensagem}
                    onChange={(e) => setMensagem(e.target.value)}
                    placeholder={tipo === "problema" ? "O que aconteceu? Em qual tela?" : tipo === "sugestao" ? "O que poderia melhorar?" : "O que você gostou?"}
                    className="resize-none campo py-3 text-[16px] text-white"
                  />
                </label>
                {estado && estado !== "enviando" && <p role="alert" className="text-sm text-vermelho-texto">{estado}</p>}
                <button type="button" onClick={enviar} disabled={estado === "enviando"} className="titulo h-14 rounded-2xl bg-vermelho text-[22px] disabled:opacity-60">
                  {estado === "enviando" ? "Enviando…" : "Enviar"}
                </button>
                <button type="button" onClick={() => setAberto(false)} className="h-11 text-sm text-cinza">Cancelar</button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
