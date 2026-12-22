
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admins": {
                  Row: {
                    "criado_em": string,"papel": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"papel"?: string,"user_id": string
                  }
                  Update: {
                    "criado_em"?: string,"papel"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"aluno_senhas": {
                  Row: {
                    "aluno_id": string,"hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"hash": string
                  }
                  Update: {
                    "aluno_id"?: string,"hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "aluno_senhas_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: true
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    }
                  ]
                },"aluno_tentativas": {
                  Row: {
                    "bloqueado_ate": string | null,"email": string,"falhas": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bloqueado_ate"?: string | null,"email": string,"falhas"?: number
                  }
                  Update: {
                    "bloqueado_ate"?: string | null,"email"?: string,"falhas"?: number
                  }
                  Relationships: [
                    
                  ]
                },"alunos": {
                  Row: {
                    "atualizado_em": string,"codigo": string,"criado_em": string,"criado_por": string | null,"criado_por_email": string | null,"email": string | null,"id": string,"identificacao": string | null,"nome": string,"observacoes": string | null,"senha_definida_em": string | null,"status": Database["public"]['Enums']["aluno_status"],"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"codigo"?: string,"criado_em"?: string,"criado_por"?: string | null,"criado_por_email"?: string | null,"email"?: string | null,"id"?: string,"identificacao"?: string | null,"nome": string,"observacoes"?: string | null,"senha_definida_em"?: string | null,"status"?: Database["public"]['Enums']["aluno_status"],"token"?: string
                  }
                  Update: {
                    "atualizado_em"?: string,"codigo"?: string,"criado_em"?: string,"criado_por"?: string | null,"criado_por_email"?: string | null,"email"?: string | null,"id"?: string,"identificacao"?: string | null,"nome"?: string,"observacoes"?: string | null,"senha_definida_em"?: string | null,"status"?: Database["public"]['Enums']["aluno_status"],"token"?: string
                  }
                  Relationships: [
                    
                  ]
                },"auditoria": {
                  Row: {
                    "acao": string,"campos": (string)[] | null,"criado_em": string,"id": number,"nome": string | null,"quem": string | null,"registro_id": string | null,"tabela": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "acao": string,"campos"?: (string)[] | null,"criado_em"?: string,"id"?: never,"nome"?: string | null,"quem"?: string | null,"registro_id"?: string | null,"tabela": string,"user_id"?: string | null
                  }
                  Update: {
                    "acao"?: string,"campos"?: (string)[] | null,"criado_em"?: string,"id"?: never,"nome"?: string | null,"quem"?: string | null,"registro_id"?: string | null,"tabela"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"configuracoes": {
                  Row: {
                    "atualizado_em": string,"id": boolean,"nome_profissional": string | null,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"id"?: boolean,"nome_profissional"?: string | null,"whatsapp"?: string | null
                  }
                  Update: {
                    "atualizado_em"?: string,"id"?: boolean,"nome_profissional"?: string | null,"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"escala_pse": {
                  Row: {
                    "rotulo": string | null,"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "rotulo"?: string | null,"valor": number
                  }
                  Update: {
                    "rotulo"?: string | null,"valor"?: number
                  }
                  Relationships: [
                    
                  ]
                },"exercicios": {
                  Row: {
                    "arquivado": boolean,"atualizado_em": string,"criado_em": string,"descricao": string | null,"grupo_muscular": string | null,"id": string,"imagem_path": string | null,"nome": string,"padrao_movimento": string | null,"video_path": string | null,"video_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "arquivado"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"descricao"?: string | null,"grupo_muscular"?: string | null,"id"?: string,"imagem_path"?: string | null,"nome": string,"padrao_movimento"?: string | null,"video_path"?: string | null,"video_url"?: string | null
                  }
                  Update: {
                    "arquivado"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"descricao"?: string | null,"grupo_muscular"?: string | null,"id"?: string,"imagem_path"?: string | null,"nome"?: string,"padrao_movimento"?: string | null,"video_path"?: string | null,"video_url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"feedbacks": {
                  Row: {
                    "aluno_id": string | null,"aparelho": string | null,"atualizado_em": string,"autor_email": string | null,"autor_nome": string | null,"caminho": string | null,"criado_em": string,"id": string,"mensagem": string,"origem": string,"status": string,"tipo": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id"?: string | null,"aparelho"?: string | null,"atualizado_em"?: string,"autor_email"?: string | null,"autor_nome"?: string | null,"caminho"?: string | null,"criado_em"?: string,"id"?: string,"mensagem": string,"origem": string,"status"?: string,"tipo": string,"user_id"?: string | null
                  }
                  Update: {
                    "aluno_id"?: string | null,"aparelho"?: string | null,"atualizado_em"?: string,"autor_email"?: string | null,"autor_nome"?: string | null,"caminho"?: string | null,"criado_em"?: string,"id"?: string,"mensagem"?: string,"origem"?: string,"status"?: string,"tipo"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedbacks_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    }
                  ]
                },"fichas": {
                  Row: {
                    "aluno_id": string,"ativa": boolean,"atualizado_em": string,"criado_em": string,"id": string,"nome": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ativa"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"id"?: string,"nome": string
                  }
                  Update: {
                    "aluno_id"?: string,"ativa"?: boolean,"atualizado_em"?: string,"criado_em"?: string,"id"?: string,"nome"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fichas_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    }
                  ]
                },"grupos_exercicios": {
                  Row: {
                    "criado_em": string,"id": string,"nome": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"id"?: string,"nome": string
                  }
                  Update: {
                    "criado_em"?: string,"id"?: string,"nome"?: string
                  }
                  Relationships: [
                    
                  ]
                },"grupos_exercicios_itens": {
                  Row: {
                    "exercicio_id": string,"grupo_id": string,"ordem": number
                  }
                  ComputedFields: never
                  Insert: {
                    "exercicio_id": string,"grupo_id": string,"ordem"?: number
                  }
                  Update: {
                    "exercicio_id"?: string,"grupo_id"?: string,"ordem"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "grupos_exercicios_itens_exercicio_id_fkey"
      columns: ["exercicio_id"]
isOneToOne: false
      referencedRelation: "exercicios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grupos_exercicios_itens_grupo_id_fkey"
      columns: ["grupo_id"]
isOneToOne: false
      referencedRelation: "grupos_exercicios"
      referencedColumns: ["id"]
    }
                  ]
                },"registro_erros": {
                  Row: {
                    "caminho": string | null,"criado_em": string,"detalhe": string | null,"id": number,"mensagem": string,"origem": string
                  }
                  ComputedFields: never
                  Insert: {
                    "caminho"?: string | null,"criado_em"?: string,"detalhe"?: string | null,"id"?: never,"mensagem": string,"origem": string
                  }
                  Update: {
                    "caminho"?: string | null,"criado_em"?: string,"detalhe"?: string | null,"id"?: never,"mensagem"?: string,"origem"?: string
                  }
                  Relationships: [
                    
                  ]
                },"series_planejadas": {
                  Row: {
                    "carga_meta": string | null,"carga_orientada": number | null,"descanso_seg": number | null,"destaque": boolean,"id": string,"identificacao": string | null,"nome": string,"observacoes": string | null,"ordem": number,"pse_alvo": number | null,"repeticoes": string | null,"reps_orientadas": number | null,"tecnica": string | null,"tecnica_config": Json | null,"tempo_seg": number | null,"tipo": string,"treino_exercicio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carga_meta"?: string | null,"carga_orientada"?: number | null,"descanso_seg"?: number | null,"destaque"?: boolean,"id"?: string,"identificacao"?: string | null,"nome"?: string,"observacoes"?: string | null,"ordem"?: number,"pse_alvo"?: number | null,"repeticoes"?: string | null,"reps_orientadas"?: number | null,"tecnica"?: string | null,"tecnica_config"?: Json | null,"tempo_seg"?: number | null,"tipo"?: string,"treino_exercicio_id": string
                  }
                  Update: {
                    "carga_meta"?: string | null,"carga_orientada"?: number | null,"descanso_seg"?: number | null,"destaque"?: boolean,"id"?: string,"identificacao"?: string | null,"nome"?: string,"observacoes"?: string | null,"ordem"?: number,"pse_alvo"?: number | null,"repeticoes"?: string | null,"reps_orientadas"?: number | null,"tecnica"?: string | null,"tecnica_config"?: Json | null,"tempo_seg"?: number | null,"tipo"?: string,"treino_exercicio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "series_planejadas_treino_exercicio_id_fkey"
      columns: ["treino_exercicio_id"]
isOneToOne: false
      referencedRelation: "treino_exercicios"
      referencedColumns: ["id"]
    }
                  ]
                },"sessao_exercicios": {
                  Row: {
                    "cardio": Json | null,"cardio_registro": Json | null,"carga_meta": string | null,"descanso_seg": number | null,"descricao": string | null,"exercicio_id": string | null,"grupo_descanso_seg": number | null,"grupo_id": string | null,"grupo_intervalo_seg": number | null,"grupo_muscular": string | null,"grupo_tipo": string | null,"id": string,"imagem_path": string | null,"instrucoes": string | null,"nome": string,"observacoes_aluno": string | null,"observacoes_profissional": string | null,"ordem": number,"origem_id": string | null,"progressao": string | null,"pse_alvo": number | null,"repeticoes": string | null,"sessao_id": string,"substituicao": Json | null,"substitutos": NonNullable<Json>,"tipo": string,"video_path": string | null,"video_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cardio"?: Json | null,"cardio_registro"?: Json | null,"carga_meta"?: string | null,"descanso_seg"?: number | null,"descricao"?: string | null,"exercicio_id"?: string | null,"grupo_descanso_seg"?: number | null,"grupo_id"?: string | null,"grupo_intervalo_seg"?: number | null,"grupo_muscular"?: string | null,"grupo_tipo"?: string | null,"id"?: string,"imagem_path"?: string | null,"instrucoes"?: string | null,"nome": string,"observacoes_aluno"?: string | null,"observacoes_profissional"?: string | null,"ordem"?: number,"origem_id"?: string | null,"progressao"?: string | null,"pse_alvo"?: number | null,"repeticoes"?: string | null,"sessao_id": string,"substituicao"?: Json | null,"substitutos"?: NonNullable<Json>,"tipo"?: string,"video_path"?: string | null,"video_url"?: string | null
                  }
                  Update: {
                    "cardio"?: Json | null,"cardio_registro"?: Json | null,"carga_meta"?: string | null,"descanso_seg"?: number | null,"descricao"?: string | null,"exercicio_id"?: string | null,"grupo_descanso_seg"?: number | null,"grupo_id"?: string | null,"grupo_intervalo_seg"?: number | null,"grupo_muscular"?: string | null,"grupo_tipo"?: string | null,"id"?: string,"imagem_path"?: string | null,"instrucoes"?: string | null,"nome"?: string,"observacoes_aluno"?: string | null,"observacoes_profissional"?: string | null,"ordem"?: number,"origem_id"?: string | null,"progressao"?: string | null,"pse_alvo"?: number | null,"repeticoes"?: string | null,"sessao_id"?: string,"substituicao"?: Json | null,"substitutos"?: NonNullable<Json>,"tipo"?: string,"video_path"?: string | null,"video_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sessao_exercicios_sessao_id_fkey"
      columns: ["sessao_id"]
isOneToOne: false
      referencedRelation: "sessoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sessao_exercicios_sessao_id_fkey"
      columns: ["sessao_id"]
isOneToOne: false
      referencedRelation: "sessoes_volume"
      referencedColumns: ["sessao_id"]
    }
                  ]
                },"sessao_series": {
                  Row: {
                    "carga": number | null,"carga_meta": string | null,"carga_orientada": number | null,"descanso_seg": number | null,"destaque": boolean,"duracao_seg": number | null,"etapas": Json | null,"id": string,"identificacao": string | null,"nome": string,"observacoes_planejadas": string | null,"ordem": number,"pse": number | null,"pse_alvo": number | null,"repeticoes": number | null,"repeticoes_planejadas": string | null,"reps_orientadas": number | null,"salvo_em": string | null,"sessao_exercicio_id": string,"tecnica": string | null,"tecnica_config": Json | null,"tempo_seg": number | null,"tipo": string,"_serie_feita": boolean | null
                  }
                  ComputedFields: "_serie_feita"
                  Insert: {
                    "carga"?: number | null,"carga_meta"?: string | null,"carga_orientada"?: number | null,"descanso_seg"?: number | null,"destaque"?: boolean,"duracao_seg"?: number | null,"etapas"?: Json | null,"id"?: string,"identificacao"?: string | null,"nome"?: string,"observacoes_planejadas"?: string | null,"ordem"?: number,"pse"?: number | null,"pse_alvo"?: number | null,"repeticoes"?: number | null,"repeticoes_planejadas"?: string | null,"reps_orientadas"?: number | null,"salvo_em"?: string | null,"sessao_exercicio_id": string,"tecnica"?: string | null,"tecnica_config"?: Json | null,"tempo_seg"?: number | null,"tipo"?: string
                  }
                  Update: {
                    "carga"?: number | null,"carga_meta"?: string | null,"carga_orientada"?: number | null,"descanso_seg"?: number | null,"destaque"?: boolean,"duracao_seg"?: number | null,"etapas"?: Json | null,"id"?: string,"identificacao"?: string | null,"nome"?: string,"observacoes_planejadas"?: string | null,"ordem"?: number,"pse"?: number | null,"pse_alvo"?: number | null,"repeticoes"?: number | null,"repeticoes_planejadas"?: string | null,"reps_orientadas"?: number | null,"salvo_em"?: string | null,"sessao_exercicio_id"?: string,"tecnica"?: string | null,"tecnica_config"?: Json | null,"tempo_seg"?: number | null,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sessao_series_sessao_exercicio_id_fkey"
      columns: ["sessao_exercicio_id"]
isOneToOne: false
      referencedRelation: "sessao_exercicios"
      referencedColumns: ["id"]
    }
                  ]
                },"sessoes": {
                  Row: {
                    "aluno_id": string,"aluno_nome": string,"atualizado_em": string,"contagem_iniciada": boolean,"ficha_nome": string | null,"finalizada_em": string | null,"finalizada_em_original": string | null,"id": string,"iniciada_em": string,"iniciada_em_original": string | null,"observacoes_gerais": string | null,"status": Database["public"]['Enums']["sessao_status"],"treino_id": string | null,"treino_nome": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"aluno_nome": string,"atualizado_em"?: string,"contagem_iniciada"?: boolean,"ficha_nome"?: string | null,"finalizada_em"?: string | null,"finalizada_em_original"?: string | null,"id"?: string,"iniciada_em"?: string,"iniciada_em_original"?: string | null,"observacoes_gerais"?: string | null,"status"?: Database["public"]['Enums']["sessao_status"],"treino_id"?: string | null,"treino_nome": string
                  }
                  Update: {
                    "aluno_id"?: string,"aluno_nome"?: string,"atualizado_em"?: string,"contagem_iniciada"?: boolean,"ficha_nome"?: string | null,"finalizada_em"?: string | null,"finalizada_em_original"?: string | null,"id"?: string,"iniciada_em"?: string,"iniciada_em_original"?: string | null,"observacoes_gerais"?: string | null,"status"?: Database["public"]['Enums']["sessao_status"],"treino_id"?: string | null,"treino_nome"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sessoes_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sessoes_treino_id_fkey"
      columns: ["treino_id"]
isOneToOne: false
      referencedRelation: "treinos"
      referencedColumns: ["id"]
    }
                  ]
                },"treino_exercicios": {
                  Row: {
                    "cardio": Json | null,"carga_meta": string | null,"descanso_seg": number | null,"exercicio_id": string,"grupo_id": string | null,"id": string,"imagem_path": string | null,"instrucoes": string | null,"observacoes": string | null,"ordem": number,"progressao": string | null,"pse_alvo": number | null,"repeticoes": string | null,"tipo": string,"treino_id": string,"video_path": string | null,"video_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cardio"?: Json | null,"carga_meta"?: string | null,"descanso_seg"?: number | null,"exercicio_id": string,"grupo_id"?: string | null,"id"?: string,"imagem_path"?: string | null,"instrucoes"?: string | null,"observacoes"?: string | null,"ordem"?: number,"progressao"?: string | null,"pse_alvo"?: number | null,"repeticoes"?: string | null,"tipo"?: string,"treino_id": string,"video_path"?: string | null,"video_url"?: string | null
                  }
                  Update: {
                    "cardio"?: Json | null,"carga_meta"?: string | null,"descanso_seg"?: number | null,"exercicio_id"?: string,"grupo_id"?: string | null,"id"?: string,"imagem_path"?: string | null,"instrucoes"?: string | null,"observacoes"?: string | null,"ordem"?: number,"progressao"?: string | null,"pse_alvo"?: number | null,"repeticoes"?: string | null,"tipo"?: string,"treino_id"?: string,"video_path"?: string | null,"video_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "treino_exercicios_exercicio_id_fkey"
      columns: ["exercicio_id"]
isOneToOne: false
      referencedRelation: "exercicios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "treino_exercicios_grupo_id_fkey"
      columns: ["grupo_id"]
isOneToOne: false
      referencedRelation: "treino_grupos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "treino_exercicios_treino_id_fkey"
      columns: ["treino_id"]
isOneToOne: false
      referencedRelation: "treinos"
      referencedColumns: ["id"]
    }
                  ]
                },"treino_grupos": {
                  Row: {
                    "descanso_seg": number | null,"id": string,"intervalo_seg": number,"tipo": string,"treino_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "descanso_seg"?: number | null,"id"?: string,"intervalo_seg"?: number,"tipo"?: string,"treino_id": string
                  }
                  Update: {
                    "descanso_seg"?: number | null,"id"?: string,"intervalo_seg"?: number,"tipo"?: string,"treino_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "treino_grupos_treino_id_fkey"
      columns: ["treino_id"]
isOneToOne: false
      referencedRelation: "treinos"
      referencedColumns: ["id"]
    }
                  ]
                },"treino_substitutos": {
                  Row: {
                    "exercicio_id": string,"id": string,"motivos": (string)[],"orientacao": string | null,"prioridade": number,"treino_exercicio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "exercicio_id": string,"id"?: string,"motivos"?: (string)[],"orientacao"?: string | null,"prioridade"?: number,"treino_exercicio_id": string
                  }
                  Update: {
                    "exercicio_id"?: string,"id"?: string,"motivos"?: (string)[],"orientacao"?: string | null,"prioridade"?: number,"treino_exercicio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "treino_substitutos_exercicio_id_fkey"
      columns: ["exercicio_id"]
isOneToOne: false
      referencedRelation: "exercicios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "treino_substitutos_treino_exercicio_id_fkey"
      columns: ["treino_exercicio_id"]
isOneToOne: false
      referencedRelation: "treino_exercicios"
      referencedColumns: ["id"]
    }
                  ]
                },"treinos": {
                  Row: {
                    "atualizado_em": string,"capa_path": string | null,"criado_em": string,"dias_semana": (number)[],"ficha_id": string,"id": string,"nome": string,"ordem": number
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"capa_path"?: string | null,"criado_em"?: string,"dias_semana"?: (number)[],"ficha_id": string,"id"?: string,"nome": string,"ordem"?: number
                  }
                  Update: {
                    "atualizado_em"?: string,"capa_path"?: string | null,"criado_em"?: string,"dias_semana"?: (number)[],"ficha_id"?: string,"id"?: string,"nome"?: string,"ordem"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "treinos_ficha_id_fkey"
      columns: ["ficha_id"]
isOneToOne: false
      referencedRelation: "fichas"
      referencedColumns: ["id"]
    }
                  ]
                },"trocas_padrao": {
                  Row: {
                    "aluno_id": string,"anterior": NonNullable<Json>,"criado_em": string,"de_exercicio_id": string | null,"de_nome": string,"desfeita_em": string | null,"id": string,"para_exercicio_id": string | null,"para_nome": string,"sessao_id": string | null,"treino_exercicio_id": string | null,"treino_id": string | null,"treino_nome": string,"visto_em": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"anterior": NonNullable<Json>,"criado_em"?: string,"de_exercicio_id"?: string | null,"de_nome": string,"desfeita_em"?: string | null,"id"?: string,"para_exercicio_id"?: string | null,"para_nome": string,"sessao_id"?: string | null,"treino_exercicio_id"?: string | null,"treino_id"?: string | null,"treino_nome": string,"visto_em"?: string | null
                  }
                  Update: {
                    "aluno_id"?: string,"anterior"?: NonNullable<Json>,"criado_em"?: string,"de_exercicio_id"?: string | null,"de_nome"?: string,"desfeita_em"?: string | null,"id"?: string,"para_exercicio_id"?: string | null,"para_nome"?: string,"sessao_id"?: string | null,"treino_exercicio_id"?: string | null,"treino_id"?: string | null,"treino_nome"?: string,"visto_em"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "trocas_padrao_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trocas_padrao_de_exercicio_id_fkey"
      columns: ["de_exercicio_id"]
isOneToOne: false
      referencedRelation: "exercicios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trocas_padrao_para_exercicio_id_fkey"
      columns: ["para_exercicio_id"]
isOneToOne: false
      referencedRelation: "exercicios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trocas_padrao_sessao_id_fkey"
      columns: ["sessao_id"]
isOneToOne: false
      referencedRelation: "sessoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trocas_padrao_sessao_id_fkey"
      columns: ["sessao_id"]
isOneToOne: false
      referencedRelation: "sessoes_volume"
      referencedColumns: ["sessao_id"]
    },{
      foreignKeyName: "trocas_padrao_treino_exercicio_id_fkey"
      columns: ["treino_exercicio_id"]
isOneToOne: false
      referencedRelation: "treino_exercicios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trocas_padrao_treino_id_fkey"
      columns: ["treino_id"]
isOneToOne: false
      referencedRelation: "treinos"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "sessoes_volume": {
                  Row: {
                    "aluno_id": string,"outras_feitas": number | null,"sessao_id": string,"validas_feitas": number | null,"validas_prescritas": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "sessoes_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "_aluno_apagar_senha":
{ Args: { "p_aluno_id": string }; Returns: undefined
                           },
"_aluno_do_token":
{ Args: { "p_token": string }; Returns: {
              "atualizado_em": string,
"codigo": string,
"criado_em": string,
"criado_por": string | null,
"criado_por_email": string | null,
"email": string | null,
"id": string,
"identificacao": string | null,
"nome": string,
"observacoes": string | null,
"senha_definida_em": string | null,
"status": Database["public"]['Enums']["aluno_status"],
"token": string
            }
                          SetofOptions: {
        from: "*"
        to: "alunos"
        isOneToOne: true
        isSetofReturn: false
      } },
"_aluno_registrar_falha":
{ Args: { "p_email": string }; Returns: undefined
                           },
"_cardio_valido":
{ Args: { "c": Json }; Returns: boolean
                           },
"_config_json":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"_copiar_treino":
{ Args: { "p_ficha_destino": string,"p_nome": string,"p_ordem": number,"p_treino_id": string }; Returns: string
                           },
"_etapas_validas":
{ Args: { "e": Json }; Returns: boolean
                           },
"_exigir_admin":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"_feedback_validar":
{ Args: { "p_mensagem": string,"p_tipo": string }; Returns: undefined
                           },
"_num_ok":
{ Args: { "maximo": number,"minimo": number,"v": Json }; Returns: boolean
                           },
"_serie_feita":
{ Args: { "ss": Omit<Database["public"]['Tables']["sessao_series"]['Row'], Database["public"]['Tables']["sessao_series"]['ComputedFields']> }; Returns: boolean
                           },
"_sessao_json":
{ Args: { "p_sessao_id": string }; Returns: Json
                           },
"_substitutos_json":
{ Args: { "p_te_id": string }; Returns: Json
                           },
"_tecnica_valida":
{ Args: { "c": Json,"p_tecnica": string }; Returns: boolean
                           },
"_treino_previa_json":
{ Args: { "p_treino_id": string }; Returns: Json
                           },
"_ultimos_json":
{ Args: { "p_sessao_id": string }; Returns: Json
                           },
"aluno_abrir_treino":
{ Args: { "p_token": string,"p_treino_id": string }; Returns: Json
                           },
"aluno_definir_senha":
{ Args: { "p_senha_atual": string,"p_senha_nova": string,"p_token": string }; Returns: Json
                           },
"aluno_descartar":
{ Args: { "p_sessao_id": string,"p_token": string }; Returns: Json
                           },
"aluno_entrar":
{ Args: { "p_codigo": string,"p_email": string }; Returns: Json
                           },
"aluno_enviar_feedback":
{ Args: { "p_aparelho"?: string,"p_caminho"?: string,"p_mensagem": string,"p_tipo": string,"p_token": string }; Returns: Json
                           },
"aluno_finalizar":
{ Args: { "p_sessao_id": string,"p_token": string }; Returns: Json
                           },
"aluno_iniciar_treino":
{ Args: { "p_token": string,"p_treino_id": string }; Returns: Json
                           },
"aluno_inicio":
{ Args: { "p_token": string }; Returns: Json
                           },
"aluno_salvar":
{ Args: { "p_dados": Json,"p_sessao_id": string,"p_token": string }; Returns: Json
                           },
"aluno_sessao":
{ Args: { "p_sessao_id": string,"p_token": string }; Returns: Json
                           },
"aluno_ver_treino":
{ Args: { "p_token": string,"p_treino_id": string }; Returns: Json
                           },
"ativar_ficha":
{ Args: { "p_ficha_id": string }; Returns: undefined
                           },
"desfazer_troca_padrao":
{ Args: { "p_id": string }; Returns: undefined
                           },
"dev_alunos":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"dev_corrigir_duracao":
{ Args: { "p_sessao_id": string }; Returns: undefined
                           },
"dev_criar_professor":
{ Args: { "p_email": string,"p_senha": string }; Returns: string
                           },
"dev_diagnostico":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"dev_encerrar_sessao":
{ Args: { "p_sessao_id": string }; Returns: undefined
                           },
"dev_feedback_status":
{ Args: { "p_id": string,"p_status": string }; Returns: undefined
                           },
"dev_limpar_erros":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"dev_resumo_dia":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"dev_seguranca":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"duplicar_ficha":
{ Args: { "p_aluno_destino": string,"p_ficha_id": string,"p_nome"?: string }; Returns: string
                           },
"duplicar_treino":
{ Args: { "p_treino_id": string }; Returns: string
                           },
"enviar_feedback":
{ Args: { "p_aparelho"?: string,"p_caminho"?: string,"p_mensagem": string,"p_tipo": string }; Returns: Json
                           },
"equipe_liberar_professor":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"equipe_listar":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"equipe_remover_professor":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"gerar_codigo":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"gerar_novo_link":
{ Args: { "p_aluno_id": string }; Returns: string
                           },
"gerar_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_tecnico":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"meu_papel":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"mover_treino":
{ Args: { "p_direcao": number,"p_treino_id": string }; Returns: undefined
                           },
"registrar_erro":
{ Args: { "p_caminho"?: string,"p_detalhe"?: string,"p_mensagem": string,"p_origem": string }; Returns: undefined
                           },
"salvar_grupo_exercicios":
{ Args: { "p_exercicios": (string)[],"p_id": string,"p_nome": string }; Returns: string
                           },
"salvar_treino":
{ Args: { "p_dados": Json }; Returns: Json
                           },
"sessao_ultimos":
{ Args: { "p_sessao_id": string }; Returns: Json
                           }
          }
          Enums: {
            "aluno_status": "ativo"|"suspenso"|"arquivado","sessao_status": "em_andamento"|"finalizada"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "aluno_status": ["ativo", "suspenso", "arquivado"],"sessao_status": ["em_andamento", "finalizada"]
          }
        }
} as const
