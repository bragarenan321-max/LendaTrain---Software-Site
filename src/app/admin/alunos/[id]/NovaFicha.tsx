"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { criarFicha } from "../../actions";

export function NovaFicha({ alunoId }: { alunoId: string }) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [pendente, iniciar] = useTransition();
  const router = useRouter();
  if (!aberto)
    return (
      <button type="button" className="botao-secundario" onClick={() => setAberto(true)}>
        + Nova ficha
      </button>
    );
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await criarFicha(alunoId, nome);
          if (r.ok && r.id) router.push(`/admin/fichas/${r.id}`);
        });
      }}
    >
      <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Hipertrofia" aria-label="Nome da ficha" className="campo-admin w-44" />
      <button type="submit" disabled={pendente} className="botao-primario">Criar</button>
    </form>
  );
}
