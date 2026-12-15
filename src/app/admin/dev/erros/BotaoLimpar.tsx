"use client";

import { useTransition } from "react";
import { limparErros } from "../actions";

export function BotaoLimpar() {
  const [pendente, iniciar] = useTransition();
  return (
    <button
      type="button"
      disabled={pendente}
      className="botao-secundario"
      onClick={() => {
        if (!confirm("Apagar todos os erros registrados? Faça isso depois de analisar e corrigir.")) return;
        iniciar(async () => {
          await limparErros();
        });
      }}
    >
      {pendente ? "Limpando…" : "Limpar lista"}
    </button>
  );
}
