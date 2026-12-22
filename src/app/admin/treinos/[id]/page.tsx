import { notFound } from "next/navigation";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin } from "@/lib/admin";
import type { Cardio, ConfigTecnica, GrupoPrescrito, Motivo, Tecnica, TipoExercicio, TipoSerie } from "@/lib/prescricao";
import { EditorTreino, type ExercicioBiblioteca, type ItemTreino } from "./EditorTreino";

export default async function PaginaTreino({ params }: PageProps<"/admin/treinos/[id]">) {
  const { id } = await params;
  const supabase = await exigirAdmin();
  const [{ data: treino }, { data: biblioteca }, { data: gruposSub }] = await Promise.all([
    supabase
      .from("treinos")
      .select(
        "id, nome, capa_path, dias_semana, fichas(id, nome, aluno_id, alunos(id, nome, token)), treino_grupos(id, tipo, intervalo_seg, descanso_seg), treino_exercicios(id, exercicio_id, ordem, repeticoes, instrucoes, observacoes, tipo, descanso_seg, imagem_path, video_path, video_url, cardio, grupo_id, treino_substitutos(exercicio_id, prioridade, motivos, orientacao), series_planejadas(id, ordem, nome, identificacao, repeticoes, observacoes, tipo, descanso_seg, tempo_seg, carga_orientada, reps_orientadas, tecnica, tecnica_config))",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("exercicios").select("id, nome, imagem_path, video_path, video_url, grupo_muscular, padrao_movimento, arquivado").order("nome"),
    supabase.from("grupos_exercicios").select("id, nome, grupos_exercicios_itens(exercicio_id, ordem)").order("nome"),
  ]);
  if (!treino) notFound();
  const ficha = treino.fichas as unknown as { id: string; nome: string; alunos: { id: string; nome: string; token: string } };

  const itens: ItemTreino[] = [...treino.treino_exercicios]
    .sort((a, b) => a.ordem - b.ordem)
    .map((te) => ({
      id: te.id,
      exercicio_id: te.exercicio_id,
      tipo: te.tipo as TipoExercicio,
      repeticoes: te.repeticoes ?? "",
      instrucoes: te.instrucoes ?? "",
      observacoes: te.observacoes ?? "",
      descanso_seg: te.descanso_seg,
      imagem_path: te.imagem_path,
      video_path: te.video_path,
      video_url: te.video_url,
      cardio: te.cardio as Cardio | null,
      grupo_id: te.grupo_id,
      substitutos: [...te.treino_substitutos]
        .sort((a, b) => a.prioridade - b.prioridade)
        .map((su) => ({ exercicio_id: su.exercicio_id, motivos: su.motivos as Motivo[], orientacao: su.orientacao ?? "" })),
      series: [...te.series_planejadas]
        .sort((a, b) => a.ordem - b.ordem)
        .map((s) => ({
          id: s.id,
          nome: s.nome ?? "",
          identificacao: s.identificacao ?? "",
          repeticoes: s.repeticoes ?? "",
          observacoes: s.observacoes ?? "",
          tipo: s.tipo as TipoSerie,
          descanso_seg: s.descanso_seg,
          tempo_seg: s.tempo_seg,
          carga_orientada: s.carga_orientada,
          reps_orientadas: s.reps_orientadas,
          tecnica: s.tecnica as Tecnica | null,
          tecnica_config: s.tecnica_config as ConfigTecnica | null,
        })),
    }));
  const grupos: GrupoPrescrito[] = treino.treino_grupos.map((g) => ({ id: g.id, tipo: "biset", intervalo_seg: g.intervalo_seg, descanso_seg: g.descanso_seg }));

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
        inicial={{ id: treino.id, nome: treino.nome, capa_path: treino.capa_path, dias_semana: treino.dias_semana, grupos, exercicios: itens }}
        biblioteca={(biblioteca ?? []) as ExercicioBiblioteca[]}
        gruposSubstituicao={(gruposSub ?? []).map((g) => ({ id: g.id, nome: g.nome, exercicios: [...g.grupos_exercicios_itens].sort((a, b) => a.ordem - b.ordem).map((x) => x.exercicio_id) }))}
        fichaId={ficha.id}
      />
    </>
  );
}
