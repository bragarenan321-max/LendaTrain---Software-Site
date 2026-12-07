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
        Código de acesso (6 números)
        <input
          name="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          required
          placeholder="••••••"
          className="campo h-12 text-center font-mono text-2xl tracking-[0.4em]"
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
      <p className="text-center text-[13px] text-cinza">Não sabe seu código? Peça ao seu treinador.</p>
    </form>
  );
}
