"use client";

import { useActionState } from "react";
import { definirSenhaAluno } from "@/app/aluno/actions";

export function FormSenhaAluno({ token, trocar }: { token: string; trocar: boolean }) {
  const [estado, acao, pendente] = useActionState(definirSenhaAluno, { erro: "" });
  return (
    <form action={acao} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      {trocar && (
        <label className="rotulo">
          Senha atual
          <input name="senha_atual" type="password" autoComplete="current-password" required maxLength={72} className="campo h-12" />
        </label>
      )}
      <label className="rotulo">
        {trocar ? "Nova senha" : "Crie sua senha"}
        <input name="senha_nova" type="password" autoComplete="new-password" required minLength={8} maxLength={72} className="campo h-12" />
      </label>
      <label className="rotulo">
        Repita a senha
        <input name="senha_confirmacao" type="password" autoComplete="new-password" required minLength={8} maxLength={72} className="campo h-12" />
      </label>
      <p className="text-[13px] text-cinza">Use pelo menos 8 caracteres. Evite datas de nascimento e senhas que você usa em outros sites.</p>
      {estado.erro && (
        <p role="alert" className="text-sm text-vermelho-texto">
          {estado.erro}
        </p>
      )}
      <button type="submit" disabled={pendente} className="botao-primario h-12 rounded-xl text-base">
        {pendente ? "Salvando…" : trocar ? "Trocar senha" : "Criar senha"}
      </button>
    </form>
  );
}
