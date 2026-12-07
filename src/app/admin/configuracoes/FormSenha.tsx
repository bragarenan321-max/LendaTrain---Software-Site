"use client";

import { useActionState } from "react";
import { alterarSenha } from "../actions";

export function FormSenha() {
  const [estado, acao, pendente] = useActionState(alterarSenha, null);
  return (
    <form action={acao} className="flex flex-col gap-4" key={estado?.ok ? "ok" : "form"}>
      <h2 className="titulo text-2xl text-vermelho-texto">Alterar minha senha</h2>
      <label className="rotulo">
        Senha atual
        <input name="senha_atual" type="password" autoComplete="current-password" required className="campo-admin" />
      </label>
      <label className="rotulo">
        Nova senha (mínimo 8 caracteres)
        <input name="senha_nova" type="password" autoComplete="new-password" minLength={8} required className="campo-admin" />
      </label>
      <label className="rotulo">
        Confirme a nova senha
        <input name="senha_confirmar" type="password" autoComplete="new-password" minLength={8} required className="campo-admin" />
      </label>
      {estado?.erro && <p role="alert" className="text-sm text-vermelho-texto">{estado.erro}</p>}
      {estado?.ok && <p role="status" className="text-sm text-sucesso">Senha alterada. Use a nova senha no próximo login.</p>}
      <div>
        <button type="submit" disabled={pendente} className="botao-primario">{pendente ? "Alterando…" : "Alterar senha"}</button>
      </div>
    </form>
  );
}
