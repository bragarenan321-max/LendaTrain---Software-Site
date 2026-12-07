"use client";

import { useTransition } from "react";
import { excluirSessao } from "../../actions";

export function ExcluirSessao({ id, alunoId }: { id: string; alunoId: string }) {
  const [pendente, iniciar] = useTransition();
  return (
    <button
      type="button"
      disabled={pendente}
      className="mt-2 self-start text-sm text-cinza underline hover:text-vermelho-texto"
      onClick={() => {
        if (confirm("Excluir esta sessão do histórico? Esta ação não pode ser desfeita.")) iniciar(async () => void (await excluirSessao(id, alunoId)));
      }}
    >
      Excluir sessão
    </button>
  );
}
