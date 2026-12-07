import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin } from "@/lib/admin";
import { Biblioteca } from "./Biblioteca";

export default async function PaginaExercicios() {
  const supabase = await exigirAdmin();
  const [{ data }, { data: usos }] = await Promise.all([
    supabase.from("exercicios").select("id, nome, descricao, imagem_path, video_path, video_url, arquivado").order("nome"),
    supabase.from("treino_exercicios").select("exercicio_id"),
  ]);
  const contagem: Record<string, number> = {};
  for (const u of usos ?? []) contagem[u.exercicio_id] = (contagem[u.exercicio_id] ?? 0) + 1;
  return (
    <>
      <Cabecalho
        titulo="Biblioteca de exercícios"
        subtitulo="Cadastre cada exercício uma vez, com imagem e vídeo, e use em todas as fichas."
      />
      <Biblioteca exercicios={data ?? []} usos={contagem} />
    </>
  );
}
