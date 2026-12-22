/** Tabelas do backup e as colunas exportadas (sem token, código ou senha). */
export const TABELAS_BACKUP = {
  alunos: { rotulo: "Alunos", colunas: "id, nome, email, identificacao, observacoes, status, senha_definida_em, criado_em, atualizado_em" },
  fichas: { rotulo: "Fichas", colunas: "*" },
  treinos: { rotulo: "Treinos", colunas: "*" },
  treino_exercicios: { rotulo: "Exercícios dos treinos", colunas: "*" },
  series_planejadas: { rotulo: "Séries planejadas", colunas: "*" },
  treino_grupos: { rotulo: "Bi-sets", colunas: "*" },
  treino_substitutos: { rotulo: "Substituições de exercícios", colunas: "*" },
  grupos_exercicios: { rotulo: "Grupos de substituição", colunas: "*" },
  grupos_exercicios_itens: { rotulo: "Exercícios dos grupos de substituição", colunas: "*" },
  trocas_padrao: { rotulo: "Trocas por falta de equipamento", colunas: "*" },
  exercicios: { rotulo: "Biblioteca de exercícios", colunas: "*" },
  sessoes: { rotulo: "Treinos realizados", colunas: "*" },
  sessao_exercicios: { rotulo: "Exercícios realizados", colunas: "*" },
  sessao_series: { rotulo: "Séries realizadas (cargas, reps, PSE)", colunas: "*" },
  configuracoes: { rotulo: "Configurações", colunas: "*" },
  feedbacks: { rotulo: "Feedbacks", colunas: "*" },
} as const;

export type TabelaBackup = keyof typeof TABELAS_BACKUP;
