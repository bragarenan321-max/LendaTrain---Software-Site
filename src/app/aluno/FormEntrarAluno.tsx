"use client";

import { useActionState } from "react";
import { entrarAluno } from "./actions";

export function FormEntrarAluno() {
  const [estado, acao, pendente] = useActionState(entrarAluno, { erro: "" });
  return (
    <form action={acao} className="flex flex-col gap-4">
      <label className="rotulo">
        Seu e-mail
        <input key={estado.email} name="email" type="email" autoComplete="email" required defaultValue={estado.email} className="campo h-12" />
      </label>
      <label className="rotulo">
        Código de acesso ou senha
        <input
          name="codigo"
          type="password"
          autoComplete="current-password"
          maxLength={72}
          required
          placeholder="Código de 6 números ou sua senha"
          className="campo h-12"
        />
      </label>
      {estado.erro && (
        <p role="alert" className="text-sm text-vermelho-texto">
          {estado.erro}
        </p>
      )}
      <button type="submit" disabled={pendente} className="botao-primario h-12 rounded-xl text-base">
        {pendente ? "Entrando…" : "Entrar"}
      </button>
      <p className="text-center text-[13px] text-cinza">Primeiro acesso? Use o código de 6 números que seu treinador enviou. Esqueceu a senha? Peça ao seu treinador.</p>
    </form>
  );
}
