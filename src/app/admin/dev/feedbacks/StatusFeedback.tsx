"use client";

import { useTransition } from "react";
import { mudarStatusFeedback } from "../actions";

const PROXIMO: Record<string, { status: "visto" | "resolvido" | "novo"; rotulo: string }[]> = {
  novo: [{ status: "visto", rotulo: "Marcar como visto" }, { status: "resolvido", rotulo: "Resolvido" }],
  visto: [{ status: "resolvido", rotulo: "Resolvido" }, { status: "novo", rotulo: "Voltar para novo" }],
  resolvido: [{ status: "novo", rotulo: "Reabrir" }],
};

export function StatusFeedback({ id, status }: { id: string; status: string }) {
  const [pendente, iniciar] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      {(PROXIMO[status] ?? []).map((p) => (
        <button
          key={p.status}
          type="button"
          disabled={pendente}
          onClick={() => iniciar(async () => void (await mudarStatusFeedback(id, p.status)))}
          className={`${p.status === "resolvido" ? "botao-primario" : "botao-secundario"} h-9 px-3 text-[13px]`}
        >
          {p.rotulo}
        </button>
      ))}
    </div>
  );
}
