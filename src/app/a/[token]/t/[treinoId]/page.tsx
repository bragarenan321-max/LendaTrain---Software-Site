import { TelaErroAluno } from "@/components/ErroAluno";
import { abrirTreino } from "@/lib/aluno";
import { FichaTreino } from "./FichaTreino";

export default async function PaginaTreinoAluno({ params }: PageProps<"/a/[token]/t/[treinoId]">) {
  const { token, treinoId } = await params;
  const { dados, erro } = await abrirTreino(token, treinoId);
  if (!dados) return <TelaErroAluno erro={erro ?? "falha"} voltar={`/a/${token}`} />;
  return <FichaTreino key={dados.id} token={token} sessao={dados} />;
}
