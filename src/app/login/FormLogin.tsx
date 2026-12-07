"use client";

import { useActionState } from "react";
import { entrar } from "./actions";

export function FormLogin() {
  const [estado, acao, pendente] = useActionState(entrar, { erro: "" });
  return (
    <form action={acao} className="flex flex-col gap-4">
      <label className="rotulo">
        E-mail
        <input key={estado.email} name="email" type="email" autoComplete="email" required defaultValue={estado.email} className="campo-admin" />
      </label>
      <label className="rotulo">
        Senha
        <input name="senha" type="password" autoComplete="current-password" required className="campo-admin" />
      </label>
      {estado.erro && (
        <p role="alert" className="text-sm text-vermelho-texto">
          {estado.erro}
        </p>
      )}
      <button type="submit" disabled={pendente} className="botao-primario h-12">
        {pendente ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
