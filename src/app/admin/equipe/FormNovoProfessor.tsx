"use client";

import { useActionState } from "react";
import { criarProfessor } from "../dev/actions";

export function FormNovoProfessor() {
  const [estado, acao, pendente] = useActionState(criarProfessor, null);
  return (
    <form action={acao} className="flex flex-col gap-4" key={estado?.ok ? `ok-${estado.email}` : "form"}>
      <h2 className="titulo text-2xl text-vermelho-texto">Criar professor</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="rotulo">
          E-mail do professor
          <input name="email" type="email" autoComplete="off" required className="campo-admin" />
        </label>
        <label className="rotulo">
          Senha provisória (mínimo 8 caracteres)
          <input name="senha" type="text" autoComplete="off" minLength={8} maxLength={72} required className="campo-admin" />
        </label>
      </div>
      {estado?.erro && <p role="alert" className="text-sm text-vermelho-texto">{estado.erro}</p>}
      {estado?.ok && (
        <p role="status" className="text-sm text-sucesso">
          Conta criada e liberada: {estado.email}. Entregue a senha provisória pessoalmente; ele troca em Configurações → Alterar minha senha.
        </p>
      )}
      <div>
        <button type="submit" disabled={pendente} className="botao-primario">{pendente ? "Criando…" : "Criar e liberar"}</button>
      </div>
    </form>
  );
}
