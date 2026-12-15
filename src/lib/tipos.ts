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
};

export type ExercicioSessao = {
  id: string;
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
  series: SerieSessao[];
};

export type Sessao = {
  id: string;
  aluno_id: string;
  treino_id: string | null;
  aluno_nome: string;
  ficha_nome: string | null;
  treino_nome: string;
  /** "previa" = o aluno só está vendo o treino; ainda não apertou "Iniciar sessão". */
  status: "previa" | "em_andamento" | "finalizada";
  iniciada_em: string;
  finalizada_em: string | null;
  observacoes_gerais: string | null;
  exercicios: ExercicioSessao[];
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
