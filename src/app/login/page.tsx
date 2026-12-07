import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { FormLogin } from "./FormLogin";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaLogin({ searchParams }: PageProps<"/login">) {
  const { erro } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6">
      <div className="flex flex-col items-center gap-3">
        <Logo largura={220} prioridade />
        <h1 className="titulo text-3xl">Área do profissional</h1>
      </div>
      {erro === "sem-acesso" && (
        <p role="alert" className="rounded-lg border border-vermelho/60 bg-vermelho/10 p-3 text-sm">
          Esta conta ainda não foi liberada. Peça ao administrador para liberar seu acesso.
        </p>
      )}
      <FormLogin />
    </main>
  );
}
