import Link from "next/link";
import { TelaErroAluno } from "@/components/ErroAluno";
import { Logo } from "@/components/Logo";
import { carregarInicio } from "@/lib/aluno";
import { FormSenhaAluno } from "./FormSenhaAluno";

export default async function SenhaAluno({ params }: PageProps<"/a/[token]/senha">) {
  const { token } = await params;
  const { dados, erro } = await carregarInicio(token);
  if (!dados) return <TelaErroAluno erro={erro ?? "falha"} />;
  const trocar = dados.senha_definida;

  return (
    <main className="flex flex-col gap-6 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-10">
      <header className="flex items-center justify-between">
        <Logo largura={132} prioridade className="-ml-2" />
        <Link href={`/a/${token}`} prefetch={false} className="text-[13px] text-cinza underline underline-offset-4">
          Voltar aos treinos
        </Link>
      </header>
      <h1 className="titulo text-center text-[36px] leading-[1.05] text-vermelho">{trocar ? "Trocar senha" : "Crie sua senha"}</h1>
      <p className="text-center text-sm text-cinza">
        {trocar
          ? "Ao trocar a senha, os outros aparelhos conectados à sua conta são desconectados."
          : "Com a senha, você entra com seu e-mail e a senha que escolher. O código de 6 números deixa de valer e os outros aparelhos são desconectados."}
      </p>
      <FormSenhaAluno token={token} trocar={trocar} />
      <p className="text-center text-[13px] text-cinza">Esqueceu a senha? Só o seu treinador pode redefinir o acesso.</p>
    </main>
  );
}
