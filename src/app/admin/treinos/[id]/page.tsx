import { notFound } from "next/navigation";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin } from "@/lib/admin";
import { EditorTreino, type ExercicioBiblioteca, type ItemTreino } from "./EditorTreino";

export default async function PaginaTreino({ params }: PageProps<"/admin/treinos/[id]">) {
  const { id } = await params;
  const supabase = await exigirAdmin();
  const [{ data: treino }, { data: biblioteca }] = await Promise.all([
    supabase
      .from("treinos")
      .select(
        "id, nome, capa_path, dias_semana, fichas(id, nome, aluno_id, alunos(id, nome, token)), treino_exercicios(id, exercicio_id, ordem, repeticoes, instrucoes, observacoes, series_planejadas(id, ordem, nome, identificacao, repeticoes, observacoes))",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("exercicios").select("id, nome, imagem_path, video_path, video_url, arquivado").order("nome"),
  ]);
  if (!treino) notFound();
  const ficha = treino.fichas as unknown as { id: string; nome: string; alunos: { id: string; nome: string; token: string } };

  const itens: ItemTreino[] = [...treino.treino_exercicios]
    .sort((a, b) => a.ordem - b.ordem)
    .map((te) => ({
      id: te.id,
      exercicio_id: te.exercicio_id,
      repeticoes: te.repeticoes ?? "",
      instrucoes: te.instrucoes ?? "",
      observacoes: te.observacoes ?? "",
      series: [...te.series_planejadas]
        .sort((a, b) => a.ordem - b.ordem)
        .map((s) => ({
          id: s.id,
          nome: s.nome ?? "",
          identificacao: s.identificacao ?? "",
          repeticoes: s.repeticoes ?? "",
          observacoes: s.observacoes ?? "",
        })),
    }));

  return (
    <>
      <Cabecalho
        titulo="Editar treino"
        trilha={[
          { href: "/admin/alunos", rotulo: "Alunos" },
          { href: `/admin/alunos/${ficha.alunos.id}`, rotulo: ficha.alunos.nome },
          { href: `/admin/fichas/${ficha.id}`, rotulo: ficha.nome },
        ]}
      />
      <EditorTreino
        key={treino.id}
        inicial={{ id: treino.id, nome: treino.nome, capa_path: treino.capa_path, dias_semana: treino.dias_semana, exercicios: itens }}
        biblioteca={(biblioteca ?? []) as ExercicioBiblioteca[]}
        fichaId={ficha.id}
      />
    </>
  );
}
