import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin } from "@/lib/admin";
import { AbasExercicios } from "../AbasExercicios";
import { Grupos } from "./Grupos";

export default async function PaginaGrupos() {
  const supabase = await exigirAdmin();
  const [{ data: exercicios }, { data: grupos }] = await Promise.all([
    supabase.from("exercicios").select("id, nome, grupo_muscular, arquivado").order("nome"),
    supabase.from("grupos_exercicios").select("id, nome, grupos_exercicios_itens(exercicio_id, ordem)").order("nome"),
  ]);
  return (
    <>
      <Cabecalho
        titulo="Grupos de substituição"
        subtitulo="Junte exercícios com o mesmo padrão de movimento. Quando o aluno precisar trocar um deles, os outros do grupo aparecem como opção."
      />
      <AbasExercicios atual="/admin/exercicios/grupos" />
      <Grupos
        exercicios={exercicios ?? []}
        grupos={(grupos ?? []).map((g) => ({ id: g.id, nome: g.nome, exercicios: [...g.grupos_exercicios_itens].sort((a, b) => a.ordem - b.ordem).map((x) => x.exercicio_id) }))}
      />
    </>
  );
}
