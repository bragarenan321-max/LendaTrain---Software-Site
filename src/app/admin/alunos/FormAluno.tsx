"use client";

import { useActionState } from "react";
import { atualizarAluno, criarAluno } from "../actions";

type Aluno = { id: string; nome: string; email: string | null; identificacao: string | null; observacoes: string | null };

export function FormAluno({ aluno }: { aluno?: Aluno }) {
  const [estado, acao, pendente] = useActionState(aluno ? atualizarAluno : criarAluno, null);
  return (
    <form action={acao} className="flex flex-col gap-4">
      {aluno && <input type="hidden" name="id" value={aluno.id} />}
      <label className="rotulo">
        Nome completo *
        <input name="nome" required defaultValue={aluno?.nome} className="campo-admin" autoComplete="off" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="rotulo">
          E-mail * (o aluno usa para entrar)
          <input name="email" type="email" required defaultValue={aluno?.email ?? ""} className="campo-admin" autoComplete="off" />
        </label>
        <label className="rotulo">
          Identificação (opcional)
          <input name="identificacao" defaultValue={aluno?.identificacao ?? ""} placeholder="Ex.: matrícula, CPF, apelido" className="campo-admin" autoComplete="off" />
        </label>
      </div>
      {aluno && (
        <label className="rotulo">
          Observações internas (o aluno não vê)
          <textarea name="observacoes" rows={3} defaultValue={aluno.observacoes ?? ""} className="campo-admin h-auto py-2" />
        </label>
      )}
      {estado?.erro && <p role="alert" className="text-sm text-vermelho-texto">{estado.erro}</p>}
      {estado?.ok && <p role="status" className="text-sm text-sucesso">Dados salvos.</p>}
      <div>
        <button type="submit" disabled={pendente} className="botao-primario">
          {pendente ? "Salvando…" : aluno ? "Salvar dados" : "Cadastrar aluno"}
        </button>
      </div>
    </form>
  );
}
