"use client";

import { useState, useTransition } from "react";
import { liberarProfessor, removerProfessor } from "../actions";

export function BotaoEquipe({ acao, userId, email }: { acao: "liberar" | "remover"; userId: string; email: string }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  const liberar = acao === "liberar";
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pendente}
        className={liberar ? "botao-primario" : "botao-perigo"}
        onClick={() => {
          const pergunta = liberar
            ? `Liberar ${email} como professor? Ele poderá ver e editar alunos, treinos e histórico.`
            : `Remover o acesso de ${email} ao painel? A conta continua existindo, mas não entra mais.`;
          if (!confirm(pergunta)) return;
          iniciar(async () => {
            const r = liberar ? await liberarProfessor(userId) : await removerProfessor(userId);
            if (!r.ok) setErro(r.erro ?? "Erro");
          });
        }}
      >
        {pendente ? "Salvando…" : liberar ? "Liberar como professor" : "Remover acesso"}
      </button>
      {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
    </div>
  );
}
