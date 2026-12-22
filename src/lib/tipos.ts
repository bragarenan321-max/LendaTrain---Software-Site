import type { Cardio, ConfigTecnica, Motivo, TipoExercicio, TipoSerie } from "@/lib/prescricao";

export type SerieSessao = {
  id: string;
  ordem: number;
  nome: string;
  identificacao: string | null;
  repeticoes_planejadas: string | null;
  observacoes_planejadas: string | null;
  carga: number | null;
  repeticoes: number | null;
  pse: number | null;
  salvo_em: string | null;
  // Prescrição avançada (cópia congelada)
  tipo: TipoSerie;
  descanso_seg: number | null;
  tempo_seg: number | null;
  /** Orientação do profissional para a série válida (null = não orientou). */
  carga_orientada: number | null;
  reps_orientadas: number | null;
  tecnica: "dropset" | "myoreps" | null;
  tecnica_config: ConfigTecnica | null;
  // Registro
  duracao_seg: number | null;
  /** Dropset: reduções; myo-reps: blocos. */
  etapas: EtapaRegistro[] | null;
};

export type EtapaRegistro = { carga?: number | null; repeticoes?: number | null };

export type Alternativa = {
  exercicio_id: string;
  nome: string;
  descricao: string | null;
  grupo_muscular: string | null;
  imagem_path: string | null;
  video_path: string | null;
  video_url: string | null;
  motivos: Motivo[];
  orientacao: string | null;
};

export type CardioRegistro = { duracao_seg?: number; distancia_km?: number; fc_media?: number; rodadas?: number };

/** O que o aluno fez na última vez, em cada série válida (null = série em branco). */
export type SerieAnterior = { carga: number | null; repeticoes: number | null; pse: number | null; duracao_seg: number | null };
export type UltimaVez = { quando: string; series: (SerieAnterior | null)[] };

export type ExercicioSessao = {
  id: string;
  /** Exercício da biblioteca que foi prescrito (null em registros antigos sem correspondência). */
  exercicio_id: string | null;
  ordem: number;
  nome: string;
  descricao: string | null;
  imagem_path: string | null;
  video_path: string | null;
  video_url: string | null;
  repeticoes: string | null;
  instrucoes: string | null;
  observacoes_profissional: string | null;
  observacoes_aluno: string | null;
  tipo: TipoExercicio;
  descanso_seg: number | null;
  grupo_muscular: string | null;
  cardio: Cardio | null;
  grupo_id: string | null;
  grupo_tipo: string | null;
  grupo_intervalo_seg: number | null;
  grupo_descanso_seg: number | null;
  substitutos: Alternativa[];
  substituicao: (Alternativa & { motivo: Motivo; escolhido_em: string }) | null;
  cardio_registro: CardioRegistro | null;
  series: SerieSessao[];
};

export type Sessao = {
  id: string;
  aluno_id: string;
  treino_id: string | null;
  aluno_nome: string;
  ficha_nome: string | null;
  treino_nome: string;
  /** "previa" = o aluno só está vendo o treino; ainda não apertou "Iniciar treino". */
  status: "previa" | "em_andamento" | "finalizada";
  iniciada_em: string;
  finalizada_em: string | null;
  observacoes_gerais: string | null;
  exercicios: ExercicioSessao[];
  /** Última vez de cada exercício (e dos substitutos), por exercicio_id. */
  ultimos?: Record<string, UltimaVez>;
  whatsapp?: string | null;
  profissional?: string | null;
};

export type TreinoInicio = {
  id: string;
  nome: string;
  capa_path: string | null;
  dias_semana: number[];
  n_exercicios: number;
  sessao_em_andamento: string | null;
};

export type InicioAluno = {
  aluno: { nome: string };
  senha_definida: boolean;
  whatsapp: string | null;
  treinos: TreinoInicio[];
  ultimas_sessoes: { id: string; treino_nome: string; finalizada_em: string }[];
};
