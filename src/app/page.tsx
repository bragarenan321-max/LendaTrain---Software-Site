import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function Inicio() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-8 px-6 text-center">
      <Logo largura={300} prioridade />
      <p className="text-cinza">
        Alunos: acessem pelo link exclusivo enviado pelo seu treinador.
      </p>
      <Link href="/login" className="botao-secundario">
        Área do profissional
      </Link>
    </main>
  );
}
