import Link from "next/link";
import { Logo } from "@/components/Logo";
import type { ErroAluno } from "@/lib/aluno";

const TEXTOS: Record<ErroAluno, { titulo: string; texto: string }> = {
  link_invalido: { titulo: "Link inválido", texto: "Seu acesso foi atualizado ou este endereço não existe. Entre de novo com seu e-mail e código." },
  aluno_inativo: { titulo: "Acesso pausado", texto: "Seu acesso está suspenso no momento. Fale com seu treinador." },
  treino_nao_encontrado: { titulo: "Treino não encontrado", texto: "Este treino não está mais na sua ficha. Volte e escolha outro." },
  sessao_nao_encontrada: { titulo: "Registro não encontrado", texto: "Este registro de treino não foi encontrado." },
  falha: { titulo: "Sem conexão", texto: "Não foi possível carregar agora. Verifique a internet e tente novamente." },
};

export function TelaErroAluno({ erro, voltar }: { erro: ErroAluno; voltar?: string }) {
  const t = TEXTOS[erro];
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo largura={200} prioridade />
      <h1 className="titulo text-4xl text-vermelho">{t.titulo}</h1>
      <p className="text-cinza">{t.texto}</p>
      {(erro === "link_invalido" || erro === "aluno_inativo") && (
        <Link href="/aluno" className="botao-primario h-12 rounded-xl px-6">Entrar com e-mail e código</Link>
      )}
      {voltar && <Link href={voltar} className="botao-secundario h-12 rounded-xl px-6">Voltar aos treinos</Link>}
    </main>
  );
}
