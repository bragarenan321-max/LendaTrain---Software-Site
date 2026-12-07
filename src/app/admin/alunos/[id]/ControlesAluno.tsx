"use client";

import { useOptimistic, useState, useSyncExternalStore, useTransition } from "react";
import { gerarNovoLink, mudarStatusAluno } from "../../actions";

export function AcessoAluno({
  alunoId,
  token,
  email,
  codigo,
  ativo,
  senhaDefinidaEm,
  tecnico,
}: {
  alunoId: string;
  token: string;
  email: string | null;
  codigo: string;
  ativo: boolean;
  /** Data/hora em que o aluno criou a própria senha (null = ainda entra com o código). */
  senhaDefinidaEm: string | null;
  /** Só o administrador técnico redefine o acesso de quem já tem senha. */
  tecnico: boolean;
}) {
  const origem = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const [copiado, setCopiado] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  const link = `${origem}/aluno`;
  const mensagem = `Seu acesso aos treinos LENDATRAIN:\n${link}\nE-mail: ${email ?? ""}\nCódigo: ${codigo}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensagem);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErro("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  }

  if (!email)
    return (
      <p className="rounded-lg bg-amber-400/10 p-3 text-sm text-amber-200">
        Cadastre o e-mail do aluno (em &quot;Dados cadastrais&quot;) para liberar o acesso. É com ele e com o código que o aluno entra.
      </p>
    );

  return (
    <div className="flex flex-col gap-3">
      {!ativo && (
        <p className="rounded-lg bg-amber-400/10 p-3 text-sm text-amber-200">
          O aluno não está ativo: o acesso está bloqueado até reativar.
        </p>
      )}
      {senhaDefinidaEm ? (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border border-linha p-4 text-sm">
            <dt className="text-cinza">Endereço</dt>
            <dd className="font-mono break-all">{link}</dd>
            <dt className="text-cinza">E-mail</dt>
            <dd className="font-mono break-all">{email}</dd>
            <dt className="text-cinza">Senha</dt>
            <dd>Criada pelo aluno em {senhaDefinidaEm}. O código de 6 números não vale mais.</dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            <a href={`/a/${token}`} target="_blank" rel="noopener" className="botao-secundario">Ver como aluno</a>
            {tecnico && (
              <button
                type="button"
                disabled={pendente}
                className="botao-perigo"
                onClick={() => {
                  if (
                    !confirm(
                      "Redefinir o acesso deste aluno? A senha dele é apagada, todos os aparelhos são desconectados e um código novo de 6 números é gerado. Entregue o código ao aluno: ele entra com o código e cria uma senha nova.",
                    )
                  )
                    return;
                  iniciar(async () => {
                    const r = await gerarNovoLink(alunoId);
                    if (!r.ok) setErro(r.erro ?? "Erro");
                  });
                }}
              >
                {pendente ? "Redefinindo…" : "Redefinir acesso (esqueceu a senha)"}
              </button>
            )}
          </div>
          {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
          <p className="text-[13px] text-cinza">
            {tecnico
              ? "Se o aluno esquecer a senha, redefina o acesso e entregue o código novo pessoalmente. Não existe recuperação por e-mail."
              : "Se o aluno esquecer a senha, peça ao administrador técnico para redefinir o acesso."}
          </p>
        </>
      ) : (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border border-linha p-4 text-sm">
            <dt className="text-cinza">Endereço</dt>
            <dd className="font-mono break-all">{link}</dd>
            <dt className="text-cinza">E-mail</dt>
            <dd className="font-mono break-all">{email}</dd>
            <dt className="text-cinza">Código</dt>
            <dd className="font-mono text-xl tracking-[0.3em]" aria-label="Código de acesso">{codigo}</dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copiar} className="botao-primario">{copiado ? "Copiado ✓" : "Copiar acesso"}</button>
            <a href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noopener noreferrer" className="botao-secundario">
              Enviar pelo WhatsApp
            </a>
            <a href={`/a/${token}`} target="_blank" rel="noopener" className="botao-secundario">Ver como aluno</a>
            <button
              type="button"
              disabled={pendente}
              className="botao-perigo"
              onClick={() => {
                if (!confirm("Gerar um novo código? O código atual deixa de funcionar e o aluno precisa entrar de novo em todos os aparelhos.")) return;
                iniciar(async () => {
                  const r = await gerarNovoLink(alunoId);
                  if (!r.ok) setErro(r.erro ?? "Erro");
                });
              }}
            >
              {pendente ? "Gerando…" : "Gerar novo código"}
            </button>
          </div>
          {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
          <p className="text-[13px] text-cinza">
            Todos os alunos usam o mesmo endereço. No primeiro acesso o aluno entra com o e-mail e este código e, em seguida,
            pode criar uma senha própria. Depois disso o código deixa de valer.
          </p>
        </>
      )}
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
