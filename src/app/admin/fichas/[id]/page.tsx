import { notFound } from "next/navigation";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin } from "@/lib/admin";
import { ControlesFicha, ListaTreinos } from "./ControlesFicha";

export default async function PaginaFicha({ params }: PageProps<"/admin/fichas/[id]">) {
  const { id } = await params;
  const supabase = await exigirAdmin();
  const [{ data: ficha }, { data: alunos }] = await Promise.all([
    supabase
      .from("fichas")
      .select("id, nome, ativa, aluno_id, alunos(id, nome), treinos(id, nome, capa_path, ordem, dias_semana, criado_em, treino_exercicios(count))")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("alunos").select("id, nome").neq("status", "arquivado").order("nome"),
  ]);
  if (!ficha) notFound();
  const aluno = ficha.alunos as unknown as { id: string; nome: string };
  const treinos = [...ficha.treinos]
    .sort((a, b) => a.ordem - b.ordem || a.criado_em.localeCompare(b.criado_em))
    .map((t) => ({
      id: t.id,
      nome: t.nome,
      capa_path: t.capa_path,
      dias_semana: t.dias_semana,
      n: (t.treino_exercicios as unknown as { count: number }[])[0]?.count ?? 0,
    }));

  return (
    <>
      <Cabecalho
        titulo={ficha.nome}
        trilha={[
          { href: "/admin/alunos", rotulo: "Alunos" },
          { href: `/admin/alunos/${aluno.id}`, rotulo: aluno.nome },
        ]}
        subtitulo={ficha.ativa ? "Ficha ativa: é a que o aluno vê" : "Ficha inativa: o aluno não vê estes treinos"}
      />
      <ControlesFicha ficha={{ id: ficha.id, nome: ficha.nome, ativa: ficha.ativa, aluno_id: aluno.id }} alunos={alunos ?? []} />
      <ListaTreinos fichaId={ficha.id} treinos={treinos} />
    </>
  );
}
