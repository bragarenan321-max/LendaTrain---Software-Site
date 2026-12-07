import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { COOKIE_ALUNO, carregarInicio, tokenValido } from "@/lib/aluno";
import { FormEntrarAluno } from "./FormEntrarAluno";

export const metadata: Metadata = { title: "Meus treinos", manifest: "/aluno/manifest.webmanifest" };

export default async function EntradaAluno() {
  // Celular que já entrou antes: vai direto para os treinos
  const token = (await cookies()).get(COOKIE_ALUNO)?.value;
  let aviso = "";
  if (token && tokenValido(token)) {
    const { dados, erro } = await carregarInicio(token);
    if (dados) redirect(`/a/${token}`);
    if (erro === "aluno_inativo") aviso = "Seu acesso está pausado. Fale com seu treinador.";
    else if (erro === "link_invalido") aviso = "Seu acesso foi atualizado pelo treinador. Entre de novo com o código novo.";
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6">
      <div className="flex flex-col items-center gap-3">
        <Logo largura={220} prioridade />
        <h1 className="titulo text-3xl">Área do aluno</h1>
      </div>
      {aviso && (
        <p role="alert" className="rounded-lg border border-vermelho/60 bg-vermelho/10 p-3 text-sm">
          {aviso}
        </p>
      )}
      <FormEntrarAluno />
    </main>
  );
}
