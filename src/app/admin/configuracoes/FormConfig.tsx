"use client";

import { useActionState } from "react";
import { salvarConfiguracoes } from "../actions";

export function FormConfig({ nome, whatsapp }: { nome: string; whatsapp: string }) {
  const [estado, acao, pendente] = useActionState(salvarConfiguracoes, null);
  return (
    <form action={acao} className="flex flex-col gap-4">
      <label className="rotulo">
        Seu nome (aparece no relatório PDF)
        <input name="nome_profissional" defaultValue={nome} className="campo-admin" />
      </label>
      <label className="rotulo">
        Seu WhatsApp com DDD (para o aluno enviar o relatório)
        <input name="whatsapp" defaultValue={whatsapp} inputMode="tel" placeholder="Ex.: 11 91234-5678" className="campo-admin" />
      </label>
      <p className="text-[13px] text-cinza">
        Com o número preenchido, o botão &quot;Enviar pelo WhatsApp&quot; do aluno abre a conversa direto com você. O código do país 55 é
        adicionado automaticamente se faltar.
      </p>
      {estado?.erro && <p role="alert" className="text-sm text-vermelho-texto">{estado.erro}</p>}
      {estado?.ok && <p role="status" className="text-sm text-sucesso">Configurações salvas.</p>}
      <div>
        <button type="submit" disabled={pendente} className="botao-primario">{pendente ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  );
}
