"use client";

import { useOptimistic, useState, useSyncExternalStore, useTransition } from "react";
import { gerarNovoLink, mudarStatusAluno } from "../../actions";

export function LinkAluno({ alunoId, token, ativo }: { alunoId: string; token: string; ativo: boolean }) {
  const origem = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const [copiado, setCopiado] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  const link = `${origem}/a/${token}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErro("Não foi possível copiar. Selecione o link e copie manualmente.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {!ativo && (
        <p className="rounded-lg bg-amber-400/10 p-3 text-sm text-amber-200">
          O aluno não está ativo: o link está bloqueado até reativar.
        </p>
      )}
      <input readOnly value={link} aria-label="Link do aluno" className="campo-admin font-mono text-[13px]" onFocus={(e) => e.target.select()} />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copiar} className="botao-primario">{copiado ? "Copiado ✓" : "Copiar link"}</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`Seu acesso aos treinos LENDATRAIN: ${link}`)}`} target="_blank" rel="noopener noreferrer" className="botao-secundario">
          Enviar pelo WhatsApp
        </a>
        <a href={link} target="_blank" rel="noopener" className="botao-secundario">Ver como aluno</a>
        <button
          type="button"
          disabled={pendente}
          className="botao-perigo"
          onClick={() => {
            if (!confirm("Gerar um novo link? O link atual deixará de funcionar imediatamente.")) return;
            iniciar(async () => {
              const r = await gerarNovoLink(alunoId);
              if (!r.ok) setErro(r.erro ?? "Erro");
            });
          }}
        >
          {pendente ? "Gerando…" : "Gerar novo link"}
        </button>
      </div>
      {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
      <p className="text-[13px] text-cinza">
        Quem tiver este link acessa os treinos do aluno. Se ele for repassado, gere um novo.
      </p>
    </div>
  );
}

const OPCOES = [
  { valor: "ativo", rotulo: "Ativo", texto: "Acessa os treinos normalmente." },
  { valor: "suspenso", rotulo: "Suspenso", texto: "Link bloqueado temporariamente. Histórico preservado." },
  { valor: "arquivado", rotulo: "Arquivado", texto: "Ex-aluno. Some da lista principal; histórico preservado." },
] as const;

export function StatusAluno({ alunoId, status }: { alunoId: string; status: string }) {
  const [pendente, iniciar] = useTransition();
  const [atual, setAtual] = useOptimistic(status);
  return (
    <fieldset className="flex flex-col gap-2" disabled={pendente} aria-busy={pendente}>
      <legend className="sr-only">Situação do aluno</legend>
      {OPCOES.map((o) => (
        <label
          key={o.valor}
          className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 ${atual === o.valor ? "border-vermelho bg-vermelho/10" : "border-linha hover:border-cinza"}`}
        >
          <input
            type="radio"
            name="status"
            value={o.valor}
            checked={atual === o.valor}
            onChange={() =>
              iniciar(async () => {
                setAtual(o.valor);
                await mudarStatusAluno(alunoId, o.valor);
              })
            }
            className="mt-1 accent-[#b4020e]"
          />
          <span>
            <span className="block font-semibold">{o.rotulo}</span>
            <span className="text-sm text-cinza">{o.texto}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
