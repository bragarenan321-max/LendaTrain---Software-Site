"use client";

import { useState, useTransition } from "react";
import { acaoSessaoDev } from "./actions";

const TEXTO = {
  encerrar: { rotulo: "Encerrar", pergunta: "Encerrar este treino? O fim será a hora da última série anotada." },
  corrigir: { rotulo: "Corrigir duração", pergunta: "Corrigir a duração? Passa a contar da 1ª à última série anotada. Os horários originais ficam guardados." },
};

export function BotaoSessaoDev({ id, acao }: { id: string; acao: "encerrar" | "corrigir" }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  return (
    <span className="ml-2 inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pendente}
        className="rounded-md border border-borda px-2 py-0.5 text-[12px] font-semibold text-white hover:border-cinza disabled:opacity-50"
        onClick={() => {
          if (!confirm(TEXTO[acao].pergunta)) return;
          iniciar(async () => {
            const r = await acaoSessaoDev(id, acao);
            if (!r.ok) setErro(r.erro ?? "Erro");
          });
        }}
      >
        {pendente ? "…" : TEXTO[acao].rotulo}
      </button>
      {erro && <span className="text-[12px] text-vermelho-texto">{erro}</span>}
    </span>
  );
}
