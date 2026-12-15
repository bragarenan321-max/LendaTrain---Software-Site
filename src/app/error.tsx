"use client";

import { useEffect } from "react";

// Tela de erro inesperado. O erro é enviado para a aba Dev (Erros registrados).
export default function Erro({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const e = error instanceof Error ? error : new Error(String(error));
    const digest = (e as Error & { digest?: string }).digest;
    void fetch("/api/erro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mensagem: e.message || "Erro inesperado na tela",
        detalhe: [digest ? `digest: ${digest}` : "", navigator.userAgent, e.stack ?? ""].filter(Boolean).join("\n"),
        caminho: window.location.pathname,
      }),
      keepalive: true,
    }).catch(() => null);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      <h1 className="titulo text-4xl text-vermelho">Algo deu errado</h1>
      <p className="text-cinza">Não foi possível mostrar esta tela agora. Seus dados anotados continuam guardados.</p>
      <button type="button" onClick={() => retry()} className="botao-primario h-12 rounded-xl px-6">Tentar de novo</button>
    </main>
  );
}
