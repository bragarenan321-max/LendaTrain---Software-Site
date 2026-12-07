import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function Inicio() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-8 px-6 text-center">
      <Logo largura={300} prioridade />
      <div className="flex w-full flex-col gap-3">
        <Link href="/aluno" className="botao-primario h-12 rounded-xl text-base">
          Sou aluno
        </Link>
        <Link href="/login" className="botao-secundario h-12 rounded-xl">
          Área do profissional
        </Link>
      </div>
    </main>
  );
}
