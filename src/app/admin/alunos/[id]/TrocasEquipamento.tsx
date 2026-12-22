"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { desfazerTroca, marcarTrocaVista } from "../../actions";

type Troca = { id: string; treinoId: string | null; treino: string; de: string; para: string; quando: string; vista: boolean; podeDesfazer: boolean; tinhaCarga: boolean };

/** Aviso: o aluno trocou um exercício porque a academia não tem o equipamento, e a ficha mudou. */
export function TrocasEquipamento({ alunoId, trocas }: { alunoId: string; trocas: Troca[] }) {
  const novas = trocas.filter((t) => !t.vista);
  const vistas = trocas.filter((t) => t.vista);
  if (!trocas.length) return null;
  return (
    <section className={`cartao-admin mb-6 flex flex-col gap-3 ${novas.length ? "border-amber-400/60" : ""}`} aria-label="Exercícios trocados por falta de equipamento">
      <h2 className="titulo text-2xl text-amber-300">Exercícios trocados por falta de equipamento</h2>
      {novas.length > 0 && (
        <ul className="flex flex-col gap-2">
          {novas.map((t) => <ItemTroca key={t.id} troca={t} alunoId={alunoId} />)}
        </ul>
      )}
      {vistas.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm text-cinza">Trocas já vistas ({vistas.length})</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {vistas.map((t) => <ItemTroca key={t.id} troca={t} alunoId={alunoId} />)}
          </ul>
        </details>
      )}
    </section>
  );
}

function ItemTroca({ troca: t, alunoId }: { troca: Troca; alunoId: string }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  const executar = (acao: () => Promise<{ ok: boolean; erro?: string }>) =>
    iniciar(async () => {
      setErro("");
      const r = await acao();
      if (!r.ok) setErro(r.erro ?? "Não foi possível salvar.");
    });
  return (
    <li className="flex flex-col gap-2 rounded-lg bg-preto/50 px-4 py-3">
      <p>
        <strong>{t.treino}</strong>: a academia não tem <strong>{t.de}</strong>. O padrão agora é <strong>{t.para}</strong>.
        <span className="block text-[13px] text-cinza">
          {t.quando}
          {t.tinhaCarga ? " · A carga orientada era do exercício antigo e foi retirada: defina a nova no treino." : ""}
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        {!t.vista && <button type="button" disabled={pendente} className="botao-primario h-9 text-sm" onClick={() => executar(() => marcarTrocaVista(t.id, alunoId))}>Ciente</button>}
        {t.treinoId && <Link href={`/admin/treinos/${t.treinoId}`} className="botao-secundario h-9 text-sm">Abrir o treino</Link>}
        {t.podeDesfazer && (
          <button type="button" disabled={pendente} className="botao-secundario h-9 text-sm"
            onClick={() => {
              if (confirm(`Voltar a usar ${t.de} no treino ${t.treino}?`)) executar(() => desfazerTroca(t.id, alunoId));
            }}>
            Voltar ao original
          </button>
        )}
      </div>
      {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
    </li>
  );
}
