-- LENDATRAIN — prescrição avançada (feedback de 21/12)
--   • descanso por série (com padrão do exercício)          • bi-set (grupo de 2 exercícios)
--   • cardio contínuo e intervalado (HIIT)                   • substituições por motivo
--   • isométricos (tempo por série)                          • tipo da série (válida, aquecimento...)
--   • dropset e myo-reps (estrutura própria por série)       • mídia própria do exercício na ficha
--   • metas e orientações por exercício/série, PSE prescrita
--
-- Regras de integridade:
--   • A sessão continua guardando uma CÓPIA congelada de tudo (editar a ficha não muda o histórico).
--   • Nada é apagado. Colunas novas têm valores padrão compatíveis com os registros existentes.
--   • As séries já existentes recebem o tipo pelo nome ("Aquecimento" → aquecimento;
--     "Preparo"/"Aproximação" → preparatória; o resto → válida).

-- ============================================================
-- Biblioteca
-- ============================================================
alter table public.exercicios
  add column grupo_muscular text check (length(grupo_muscular) <= 80),
  add column padrao_movimento text check (length(padrao_movimento) <= 80);

-- ============================================================
-- Validações (usadas no salvamento da ficha)
-- ============================================================
create or replace function public._num_ok(v jsonb, minimo numeric, maximo numeric)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select v is null or v = 'null'::jsonb
      or (jsonb_typeof(v) = 'number' and (v::text)::numeric between minimo and maximo);
$$;

-- Dropset: {"etapas":[{"reducao_pct":20,"carga":null,"repeticoes":"8"}], "descanso_seg":0, "orientacao":"..."}
-- Myo-reps: {"ativacao_reps":"12-15","descanso_seg":5,"bloco_reps":"3-5","blocos":4,"criterio":"..."}
create or replace function public._tecnica_valida(p_tecnica text, c jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare e jsonb;
begin
  if p_tecnica is null then
    return c is null or c = 'null'::jsonb or c = '{}'::jsonb;
  end if;
  if c is null or jsonb_typeof(c) <> 'object' then return false; end if;
  if p_tecnica = 'dropset' then
    if jsonb_typeof(c->'etapas') <> 'array' or jsonb_array_length(c->'etapas') not between 1 and 6 then return false; end if;
    if not public._num_ok(c->'descanso_seg', 0, 300) then return false; end if;
    for e in select * from jsonb_array_elements(c->'etapas') loop
      if not public._num_ok(e->'reducao_pct', 1, 90) or not public._num_ok(e->'carga', 0, 2000) then return false; end if;
      -- cada redução precisa de porcentagem OU carga definida
      if coalesce(e->>'reducao_pct', '') = '' and coalesce(e->>'carga', '') = '' then return false; end if;
    end loop;
    return true;
  elsif p_tecnica = 'myoreps' then
    return coalesce(trim(c->>'ativacao_reps'), '') <> ''
       and coalesce(trim(c->>'bloco_reps'), '') <> ''
       and jsonb_typeof(c->'blocos') = 'number' and (c->>'blocos')::numeric between 1 and 10
       and jsonb_typeof(c->'descanso_seg') = 'number' and (c->>'descanso_seg')::numeric between 3 and 120;
  end if;
  return false;
end;
$$;

-- Cardio: {"modalidade":"esteira","modo":"continuo"|"intervalado","duracao_min":20,"distancia_km":3,
--          "velocidade":"6 km/h","inclinacao":"2%","intensidade":"moderada","fc":"130-150 bpm",
--          "intervalos":[{"nome":"Caminhada","duracao_seg":120,"intensidade":"leve","velocidade":"5 km/h","inclinacao":"0%"}],
--          "rodadas":6, "observacoes":"..."}
-- A modalidade é texto livre curto: novas modalidades entram sem mudar o banco.
create or replace function public._cardio_valido(c jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare i jsonb;
begin
  if c is null or jsonb_typeof(c) <> 'object' then return false; end if;
  if coalesce(trim(c->>'modalidade'), '') = '' or length(c->>'modalidade') > 40 then return false; end if;
  if not public._num_ok(c->'duracao_min', 1, 600) or not public._num_ok(c->'distancia_km', 0.1, 200) then return false; end if;
  if c->>'modo' = 'intervalado' then
    if jsonb_typeof(c->'intervalos') <> 'array' or jsonb_array_length(c->'intervalos') not between 1 and 10 then return false; end if;
    if jsonb_typeof(c->'rodadas') <> 'number' or (c->>'rodadas')::numeric not between 1 and 50 then return false; end if;
    for i in select * from jsonb_array_elements(c->'intervalos') loop
      if coalesce(trim(i->>'nome'), '') = '' then return false; end if;
      if jsonb_typeof(i->'duracao_seg') <> 'number' or (i->>'duracao_seg')::numeric not between 5 and 3600 then return false; end if;
    end loop;
    return true;
  elsif c->>'modo' = 'continuo' then
    return coalesce(c->>'duracao_min', '') <> '' or coalesce(c->>'distancia_km', '') <> '';
  end if;
  return false;
end;
$$;

-- ============================================================
-- Prescrição
-- ============================================================
create table public.treino_grupos (
  id uuid primary key default gen_random_uuid(),
  treino_id uuid not null references public.treinos (id) on delete cascade,
  tipo text not null default 'biset' check (tipo in ('biset')),
  intervalo_seg integer not null default 0 check (intervalo_seg between 0 and 600),  -- entre o 1º e o 2º exercício
  descanso_seg integer check (descanso_seg between 0 and 3600)                       -- depois de completar a dupla
);
create index treino_grupos_treino on public.treino_grupos (treino_id);

alter table public.treino_exercicios
  add column tipo text not null default 'forca' check (tipo in ('forca', 'isometrico', 'cardio')),
  add column descanso_seg integer check (descanso_seg between 0 and 3600),   -- descanso padrão das séries
  add column carga_meta text check (length(carga_meta) <= 60),
  add column pse_alvo smallint check (pse_alvo between 0 and 10),
  add column progressao text,
  -- Mídia própria nesta ficha (vazia = usa a da biblioteca)
  add column imagem_path text,
  add column video_path text,
  add column video_url text,
  add column cardio jsonb check (cardio is null or public._cardio_valido(cardio)),
  add column grupo_id uuid references public.treino_grupos (id) on delete set null,
  add constraint treino_exercicios_cardio_tipo check ((tipo = 'cardio') = (cardio is not null));
create index treino_exercicios_grupo on public.treino_exercicios (grupo_id) where grupo_id is not null;

create table public.treino_substitutos (
  id uuid primary key default gen_random_uuid(),
  treino_exercicio_id uuid not null references public.treino_exercicios (id) on delete cascade,
  exercicio_id uuid not null references public.exercicios (id) on delete restrict,
  prioridade integer not null default 1,
  motivos text[] not null default array['indisponivel', 'ocupado', 'quebrado']
    check (cardinality(motivos) > 0 and motivos <@ array['indisponivel', 'ocupado', 'quebrado']),
  orientacao text,
  unique (treino_exercicio_id, exercicio_id)
);
create index treino_substitutos_te on public.treino_substitutos (treino_exercicio_id, prioridade);
create index treino_substitutos_ex on public.treino_substitutos (exercicio_id);

alter table public.series_planejadas
  add column tipo text not null default 'valida' check (tipo in ('valida', 'aquecimento', 'preparatoria', 'adicional')),
  add column descanso_seg integer check (descanso_seg between 0 and 3600),   -- vazio = descanso padrão do exercício
  add column tempo_seg integer check (tempo_seg between 1 and 3600),        -- isométrico
  add column carga_meta text check (length(carga_meta) <= 60),
  add column pse_alvo smallint check (pse_alvo between 0 and 10),
  add column destaque boolean not null default false,                       -- orientação importante
  add column tecnica text check (tecnica in ('dropset', 'myoreps')),
  add column tecnica_config jsonb,
  add constraint series_planejadas_tecnica check (public._tecnica_valida(tecnica, tecnica_config));

update public.series_planejadas set tipo = case
  when nome ~* 'aquec' then 'aquecimento'
  when nome ~* '(prepar|prepat|aproxima)' then 'preparatoria'
  else 'valida' end;

-- ============================================================
-- Registro (cópia congelada + o que o aluno fez)
-- ============================================================
alter table public.sessao_exercicios
  add column tipo text not null default 'forca',
  add column descanso_seg integer,
  add column carga_meta text,
  add column pse_alvo smallint,
  add column progressao text,
  add column grupo_muscular text,
  add column cardio jsonb,
  add column grupo_id uuid,             -- mesmo valor nos 2 exercícios do bi-set (sem FK: é só um rótulo)
  add column grupo_tipo text,
  add column grupo_intervalo_seg integer,
  add column grupo_descanso_seg integer,
  add column substitutos jsonb not null default '[]'::jsonb,   -- alternativas prescritas (cópia)
  add column substituicao jsonb,        -- alternativa escolhida pelo aluno (null = fez o original)
  add column cardio_registro jsonb;     -- o que o aluno registrou no cardio

alter table public.sessao_series
  add column tipo text not null default 'valida',
  add column descanso_seg integer,
  add column tempo_seg integer,
  add column carga_meta text,
  add column pse_alvo smallint,
  add column destaque boolean not null default false,
  add column tecnica text,
  add column tecnica_config jsonb,
  add column duracao_seg integer check (duracao_seg between 0 and 7200),   -- isométrico: tempo realizado
  add column etapas jsonb;              -- dropset: reduções; myo-reps: blocos. [{carga, repeticoes}]

update public.sessao_series set tipo = case
  when nome ~* 'aquec' then 'aquecimento'
  when nome ~* '(prepar|prepat|aproxima)' then 'preparatoria'
  else 'valida' end;

-- Série "feita" = o aluno anotou alguma coisa nela. A MESMA regra vale no app (src/lib/volume.ts).
create or replace function public._serie_feita(ss public.sessao_series)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select ss.carga is not null or ss.repeticoes is not null or ss.pse is not null
      or ss.duracao_seg is not null or coalesce(jsonb_array_length(ss.etapas), 0) > 0;
$$;

-- Volume por sessão: só séries do tipo "válida" contam como volume efetivo.
-- Dropset e myo-reps contam como 1 série válida (as reduções/blocos ficam registrados à parte).
create view public.sessoes_volume with (security_invoker = true) as
select s.id as sessao_id,
       s.aluno_id,
       count(ss.id) filter (where ss.tipo = 'valida')::int as validas_prescritas,
       count(ss.id) filter (where ss.tipo = 'valida' and public._serie_feita(ss))::int as validas_feitas,
       count(ss.id) filter (where ss.tipo <> 'valida' and public._serie_feita(ss))::int as outras_feitas
from public.sessoes s
left join public.sessao_exercicios e on e.sessao_id = s.id
left join public.sessao_series ss on ss.sessao_exercicio_id = e.id
group by s.id, s.aluno_id;

-- ============================================================
-- Segurança (mesmo padrão: só o profissional pelas tabelas; aluno só pelas funções aluno_*)
-- ============================================================
alter table public.treino_grupos enable row level security;
alter table public.treino_substitutos enable row level security;
create policy "admin total" on public.treino_grupos for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin total" on public.treino_substitutos for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.treino_grupos, public.treino_substitutos, public.sessoes_volume from anon;
revoke execute on function public._serie_feita(public.sessao_series) from anon;

-- ============================================================
-- JSON da sessão (treino, PDF, histórico) e da prévia
-- ============================================================
create or replace function public._sessao_json(p_sessao_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', s.id,
    'aluno_id', s.aluno_id,
    'treino_id', s.treino_id,
    'aluno_nome', s.aluno_nome,
    'ficha_nome', s.ficha_nome,
    'treino_nome', s.treino_nome,
    'status', s.status,
    'iniciada_em', s.iniciada_em,
    'finalizada_em', s.finalizada_em,
    'observacoes_gerais', s.observacoes_gerais,
    'exercicios', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'ordem', e.ordem,
        'nome', e.nome,
        'descricao', e.descricao,
        'imagem_path', e.imagem_path,
        'video_path', e.video_path,
        'video_url', e.video_url,
        'repeticoes', e.repeticoes,
        'instrucoes', e.instrucoes,
        'observacoes_profissional', e.observacoes_profissional,
        'observacoes_aluno', e.observacoes_aluno,
        'tipo', e.tipo,
        'descanso_seg', e.descanso_seg,
        'carga_meta', e.carga_meta,
        'pse_alvo', e.pse_alvo,
        'progressao', e.progressao,
        'grupo_muscular', e.grupo_muscular,
        'cardio', e.cardio,
        'grupo_id', e.grupo_id,
        'grupo_tipo', e.grupo_tipo,
        'grupo_intervalo_seg', e.grupo_intervalo_seg,
        'grupo_descanso_seg', e.grupo_descanso_seg,
        'substitutos', e.substitutos,
        'substituicao', e.substituicao,
        'cardio_registro', e.cardio_registro,
        'series', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', ss.id,
            'ordem', ss.ordem,
            'nome', ss.nome,
            'identificacao', ss.identificacao,
            'repeticoes_planejadas', ss.repeticoes_planejadas,
            'observacoes_planejadas', ss.observacoes_planejadas,
            'tipo', ss.tipo,
            'descanso_seg', ss.descanso_seg,
            'tempo_seg', ss.tempo_seg,
            'carga_meta', ss.carga_meta,
            'pse_alvo', ss.pse_alvo,
            'destaque', ss.destaque,
            'tecnica', ss.tecnica,
            'tecnica_config', ss.tecnica_config,
            'carga', ss.carga,
            'repeticoes', ss.repeticoes,
            'pse', ss.pse,
            'duracao_seg', ss.duracao_seg,
            'etapas', ss.etapas,
            'salvo_em', ss.salvo_em
          ) order by ss.ordem, ss.id)
          from public.sessao_series ss where ss.sessao_exercicio_id = e.id), '[]'::jsonb)
      ) order by e.ordem, e.id)
      from public.sessao_exercicios e where e.sessao_id = s.id), '[]'::jsonb)
  )
  from public.sessoes s where s.id = p_sessao_id;
$$;

-- Alternativas prescritas de um exercício da ficha, já com nome e mídia da biblioteca
create or replace function public._substitutos_json(p_te_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'exercicio_id', ex.id,
    'nome', ex.nome,
    'descricao', ex.descricao,
    'grupo_muscular', ex.grupo_muscular,
    'imagem_path', ex.imagem_path,
    'video_path', ex.video_path,
    'video_url', ex.video_url,
    'motivos', to_jsonb(su.motivos),
    'orientacao', su.orientacao
  ) order by su.prioridade, su.id), '[]'::jsonb)
  from public.treino_substitutos su join public.exercicios ex on ex.id = su.exercicio_id
  where su.treino_exercicio_id = p_te_id;
$$;

create or replace function public._treino_previa_json(p_treino_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', null,
    'aluno_id', f.aluno_id,
    'treino_id', t.id,
    'aluno_nome', a.nome,
    'ficha_nome', f.nome,
    'treino_nome', t.nome,
    'status', 'previa',
    'iniciada_em', null,
    'finalizada_em', null,
    'observacoes_gerais', null,
    'exercicios', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', te.id,
        'ordem', te.ordem,
        'nome', ex.nome,
        'descricao', ex.descricao,
        'imagem_path', coalesce(te.imagem_path, ex.imagem_path),
        'video_path', case when te.video_path is not null or te.video_url is not null then te.video_path else ex.video_path end,
        'video_url', case when te.video_path is not null or te.video_url is not null then te.video_url else ex.video_url end,
        'repeticoes', te.repeticoes,
        'instrucoes', te.instrucoes,
        'observacoes_profissional', te.observacoes,
        'observacoes_aluno', null,
        'tipo', te.tipo,
        'descanso_seg', te.descanso_seg,
        'carga_meta', te.carga_meta,
        'pse_alvo', te.pse_alvo,
        'progressao', te.progressao,
        'grupo_muscular', ex.grupo_muscular,
        'cardio', te.cardio,
        'grupo_id', te.grupo_id,
        'grupo_tipo', g.tipo,
        'grupo_intervalo_seg', g.intervalo_seg,
        'grupo_descanso_seg', g.descanso_seg,
        'substitutos', public._substitutos_json(te.id),
        'substituicao', null,
        'cardio_registro', null,
        'series', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', sp.id,
            'ordem', sp.ordem,
            'nome', sp.nome,
            'identificacao', sp.identificacao,
            'repeticoes_planejadas', sp.repeticoes,
            'observacoes_planejadas', sp.observacoes,
            'tipo', sp.tipo,
            'descanso_seg', sp.descanso_seg,
            'tempo_seg', sp.tempo_seg,
            'carga_meta', sp.carga_meta,
            'pse_alvo', sp.pse_alvo,
            'destaque', sp.destaque,
            'tecnica', sp.tecnica,
            'tecnica_config', sp.tecnica_config,
            'carga', null, 'repeticoes', null, 'pse', null, 'duracao_seg', null, 'etapas', null, 'salvo_em', null
          ) order by sp.ordem, sp.id)
          from public.series_planejadas sp where sp.treino_exercicio_id = te.id), '[]'::jsonb)
      ) order by te.ordem, te.id)
      from public.treino_exercicios te
      join public.exercicios ex on ex.id = te.exercicio_id
      left join public.treino_grupos g on g.id = te.grupo_id
      where te.treino_id = t.id), '[]'::jsonb)
  )
  from public.treinos t
  join public.fichas f on f.id = t.ficha_id
  join public.alunos a on a.id = f.aluno_id
  where t.id = p_treino_id;
$$;

-- Cria a sessão com a cópia congelada da ficha (agora com tudo o que é novo)
create or replace function public.aluno_abrir_treino(p_token text, p_treino_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.alunos;
  t record;
  v_sessao uuid;
  te record;
  v_se uuid;
begin
  a := public._aluno_do_token(p_token);

  select tr.id, tr.nome, f.nome as ficha_nome into t
  from public.treinos tr join public.fichas f on f.id = tr.ficha_id
  where tr.id = p_treino_id and f.aluno_id = a.id and f.ativa;
  if not found then
    raise exception 'treino_nao_encontrado' using errcode = 'P0001';
  end if;

  select s.id into v_sessao from public.sessoes s
  where s.aluno_id = a.id and s.treino_id = t.id and s.status = 'em_andamento';

  if v_sessao is null then
    insert into public.sessoes (aluno_id, treino_id, aluno_nome, ficha_nome, treino_nome)
    values (a.id, t.id, a.nome, t.ficha_nome, t.nome)
    returning id into v_sessao;

    for te in
      select x.*, ex.nome, ex.descricao, ex.grupo_muscular,
             ex.imagem_path as ex_imagem, ex.video_path as ex_video_path, ex.video_url as ex_video_url,
             g.tipo as g_tipo, g.intervalo_seg as g_intervalo, g.descanso_seg as g_descanso
      from public.treino_exercicios x
      join public.exercicios ex on ex.id = x.exercicio_id
      left join public.treino_grupos g on g.id = x.grupo_id
      where x.treino_id = t.id order by x.ordem, x.id
    loop
      insert into public.sessao_exercicios (sessao_id, origem_id, ordem, nome, descricao, imagem_path,
        video_path, video_url, repeticoes, instrucoes, observacoes_profissional,
        tipo, descanso_seg, carga_meta, pse_alvo, progressao, grupo_muscular, cardio,
        grupo_id, grupo_tipo, grupo_intervalo_seg, grupo_descanso_seg, substitutos)
      values (v_sessao, te.id, te.ordem, te.nome, te.descricao, coalesce(te.imagem_path, te.ex_imagem),
        case when te.video_path is not null or te.video_url is not null then te.video_path else te.ex_video_path end,
        case when te.video_path is not null or te.video_url is not null then te.video_url else te.ex_video_url end,
        te.repeticoes, te.instrucoes, te.observacoes,
        te.tipo, te.descanso_seg, te.carga_meta, te.pse_alvo, te.progressao, te.grupo_muscular, te.cardio,
        te.grupo_id, te.g_tipo, te.g_intervalo, te.g_descanso, public._substitutos_json(te.id))
      returning id into v_se;

      insert into public.sessao_series (sessao_exercicio_id, ordem, nome, identificacao,
        repeticoes_planejadas, observacoes_planejadas, tipo, descanso_seg, tempo_seg, carga_meta,
        pse_alvo, destaque, tecnica, tecnica_config)
      select v_se, sp.ordem, sp.nome, sp.identificacao, sp.repeticoes, sp.observacoes, sp.tipo,
        sp.descanso_seg, sp.tempo_seg, sp.carga_meta, sp.pse_alvo, sp.destaque, sp.tecnica, sp.tecnica_config
      from public.series_planejadas sp where sp.treino_exercicio_id = te.id;
    end loop;
  end if;

  return public._sessao_json(v_sessao)
    || public._config_json();
end;
$$;

-- ============================================================
-- Salvamento automático do aluno
-- p_dados = { "series": [{ "id", "carga", "repeticoes", "pse", "duracao_seg"?, "etapas"? }],
--             "exercicios": [{ "id", "observacoes"?, "substituicao"?: {"exercicio_id","motivo"} | null,
--                              "cardio_registro"?: {...} }],
--             "observacoes_gerais"?: "..." }
-- Campos ausentes ficam como estão (compatível com telas antigas ainda abertas).
-- ============================================================
create or replace function public._etapas_validas(e jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare x jsonb;
begin
  if e is null or e = 'null'::jsonb then return true; end if;
  if jsonb_typeof(e) <> 'array' or jsonb_array_length(e) > 12 then return false; end if;
  for x in select * from jsonb_array_elements(e) loop
    if jsonb_typeof(x) <> 'object' then return false; end if;
    if not public._num_ok(x->'carga', 0, 2000) or not public._num_ok(x->'repeticoes', 0, 1000) then return false; end if;
  end loop;
  return true;
end;
$$;

create or replace function public.aluno_salvar(p_token text, p_sessao_id uuid, p_dados jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.alunos;
  v_status public.sessao_status;
  item jsonb;
  n integer := 0;
  v_sub jsonb;
  v_alt jsonb;
  v_reg jsonb;
begin
  a := public._aluno_do_token(p_token);
  select s.status into v_status from public.sessoes s where s.id = p_sessao_id and s.aluno_id = a.id;
  if not found then
    raise exception 'sessao_nao_encontrada' using errcode = 'P0001';
  end if;
  if v_status <> 'em_andamento' then
    raise exception 'sessao_finalizada' using errcode = 'P0001';
  end if;

  for item in select * from jsonb_array_elements(coalesce(p_dados->'series', '[]'::jsonb))
  loop
    if item ? 'etapas' and not public._etapas_validas(item->'etapas') then
      raise exception 'dados_invalidos' using errcode = '22023';
    end if;
    update public.sessao_series ss
       set carga = nullif(item->>'carga', '')::numeric,
           repeticoes = nullif(item->>'repeticoes', '')::integer,
           pse = nullif(item->>'pse', '')::smallint,
           duracao_seg = case when item ? 'duracao_seg' then nullif(item->>'duracao_seg', '')::integer else ss.duracao_seg end,
           etapas = case when item ? 'etapas' then nullif(nullif(item->'etapas', 'null'::jsonb), '[]'::jsonb) else ss.etapas end,
           salvo_em = now()
      from public.sessao_exercicios e
     where ss.id = (item->>'id')::uuid
       and ss.sessao_exercicio_id = e.id
       and e.sessao_id = p_sessao_id;
    if not found then
      raise exception 'serie_nao_encontrada' using errcode = 'P0001';
    end if;
    n := n + 1;
  end loop;

  for item in select * from jsonb_array_elements(coalesce(p_dados->'exercicios', '[]'::jsonb))
  loop
    select e.substitutos into v_sub from public.sessao_exercicios e
     where e.id = (item->>'id')::uuid and e.sessao_id = p_sessao_id;
    if not found then
      raise exception 'exercicio_nao_encontrado' using errcode = 'P0001';
    end if;

    -- Substituição: só vale uma das alternativas prescritas (a cópia fica guardada na sessão)
    v_alt := null;
    if item ? 'substituicao' and jsonb_typeof(item->'substituicao') = 'object' then
      select x into v_alt from jsonb_array_elements(v_sub) x
       where x->>'exercicio_id' = item->'substituicao'->>'exercicio_id';
      if v_alt is null or coalesce(item->'substituicao'->>'motivo', '') not in ('indisponivel', 'ocupado', 'quebrado') then
        raise exception 'substituto_invalido' using errcode = 'P0001';
      end if;
      v_alt := v_alt || jsonb_build_object('motivo', item->'substituicao'->>'motivo', 'escolhido_em', now());
    end if;

    v_reg := null;
    if item ? 'cardio_registro' and jsonb_typeof(item->'cardio_registro') = 'object' then
      v_reg := item->'cardio_registro';
      if not (public._num_ok(v_reg->'duracao_seg', 0, 36000) and public._num_ok(v_reg->'distancia_km', 0, 200)
              and public._num_ok(v_reg->'fc_media', 30, 240) and public._num_ok(v_reg->'rodadas', 0, 50)) then
        raise exception 'dados_invalidos' using errcode = '22023';
      end if;
      v_reg := jsonb_strip_nulls(jsonb_build_object(
        'duracao_seg', v_reg->'duracao_seg', 'distancia_km', v_reg->'distancia_km',
        'fc_media', v_reg->'fc_media', 'rodadas', v_reg->'rodadas'));
      if v_reg = '{}'::jsonb then v_reg := null; end if;
    end if;

    update public.sessao_exercicios e
       set observacoes_aluno = case when item ? 'observacoes' then nullif(item->>'observacoes', '') else e.observacoes_aluno end,
           substituicao = case when item ? 'substituicao' then v_alt else e.substituicao end,
           cardio_registro = case when item ? 'cardio_registro' then v_reg else e.cardio_registro end
     where e.id = (item->>'id')::uuid and e.sessao_id = p_sessao_id;
    n := n + 1;
  end loop;

  if p_dados ? 'observacoes_gerais' then
    update public.sessoes set observacoes_gerais = nullif(p_dados->>'observacoes_gerais', '')
    where id = p_sessao_id;
    n := n + 1;
  else
    update public.sessoes set atualizado_em = now() where id = p_sessao_id;
  end if;

  return jsonb_build_object('ok', true, 'itens', n, 'salvo_em', now());
end;
$$;

-- ============================================================
-- Profissional: salvar o treino inteiro (atômico), com validações
-- ============================================================
create or replace function public.salvar_treino(p_dados jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_treino uuid := (p_dados->>'id')::uuid;
  ex jsonb;
  se jsonb;
  su jsonb;
  gr jsonb;
  i integer := 0;
  j integer;
  v_tipo text;
  v_ex_ids uuid[] := '{}';
  v_gr_ids uuid[] := '{}';
  v_se_ids uuid[];
  r record;
begin
  perform public._exigir_admin();

  update public.treinos set
    nome = coalesce(nullif(trim(p_dados->>'nome'), ''), nome),
    capa_path = nullif(p_dados->>'capa_path', ''),
    dias_semana = coalesce(
      (select array_agg(distinct d::smallint order by d::smallint)
         from jsonb_array_elements_text(p_dados->'dias_semana') d), '{}')
  where id = v_treino;
  if not found then
    raise exception 'treino_nao_encontrado' using errcode = 'P0001';
  end if;

  -- Bi-sets
  for gr in select * from jsonb_array_elements(coalesce(p_dados->'grupos', '[]'::jsonb))
  loop
    v_gr_ids := v_gr_ids || (gr->>'id')::uuid;
    insert into public.treino_grupos (id, treino_id, tipo, intervalo_seg, descanso_seg)
    values ((gr->>'id')::uuid, v_treino, coalesce(gr->>'tipo', 'biset'),
      coalesce(nullif(gr->>'intervalo_seg', '')::integer, 0), nullif(gr->>'descanso_seg', '')::integer)
    on conflict (id) do update set
      intervalo_seg = excluded.intervalo_seg, descanso_seg = excluded.descanso_seg
    where public.treino_grupos.treino_id = v_treino;
  end loop;

  for ex in select * from jsonb_array_elements(coalesce(p_dados->'exercicios', '[]'::jsonb))
  loop
    i := i + 1;
    v_tipo := coalesce(nullif(ex->>'tipo', ''), 'forca');
    v_ex_ids := v_ex_ids || (ex->>'id')::uuid;
    if nullif(ex->>'grupo_id', '') is not null and not ((ex->>'grupo_id')::uuid = any (v_gr_ids)) then
      raise exception 'biset_invalido' using errcode = 'P0001';
    end if;
    if v_tipo = 'cardio' and nullif(ex->>'grupo_id', '') is not null then
      raise exception 'biset_cardio' using errcode = 'P0001';
    end if;
    if v_tipo = 'cardio' and (ex->'cardio' is null or not public._cardio_valido(ex->'cardio')) then
      raise exception 'cardio_invalido' using errcode = 'P0001';
    end if;

    insert into public.treino_exercicios (id, treino_id, exercicio_id, ordem, repeticoes, instrucoes, observacoes,
      tipo, descanso_seg, carga_meta, pse_alvo, progressao, imagem_path, video_path, video_url, cardio, grupo_id)
    values ((ex->>'id')::uuid, v_treino, (ex->>'exercicio_id')::uuid, i,
      nullif(ex->>'repeticoes', ''), nullif(ex->>'instrucoes', ''), nullif(ex->>'observacoes', ''),
      v_tipo, nullif(ex->>'descanso_seg', '')::integer, nullif(trim(ex->>'carga_meta'), ''),
      nullif(ex->>'pse_alvo', '')::smallint, nullif(trim(ex->>'progressao'), ''),
      nullif(ex->>'imagem_path', ''), nullif(ex->>'video_path', ''), nullif(trim(ex->>'video_url'), ''),
      case when v_tipo = 'cardio' then ex->'cardio' end, nullif(ex->>'grupo_id', '')::uuid)
    on conflict (id) do update set
      exercicio_id = excluded.exercicio_id, ordem = excluded.ordem, repeticoes = excluded.repeticoes,
      instrucoes = excluded.instrucoes, observacoes = excluded.observacoes, tipo = excluded.tipo,
      descanso_seg = excluded.descanso_seg, carga_meta = excluded.carga_meta, pse_alvo = excluded.pse_alvo,
      progressao = excluded.progressao, imagem_path = excluded.imagem_path, video_path = excluded.video_path,
      video_url = excluded.video_url, cardio = excluded.cardio, grupo_id = excluded.grupo_id
    where public.treino_exercicios.treino_id = v_treino;

    -- Séries (cardio não tem séries)
    j := 0;
    v_se_ids := '{}';
    if v_tipo <> 'cardio' then
      for se in select * from jsonb_array_elements(coalesce(ex->'series', '[]'::jsonb))
      loop
        j := j + 1;
        v_se_ids := v_se_ids || (se->>'id')::uuid;
        if v_tipo = 'isometrico' and nullif(se->>'tempo_seg', '') is null then
          raise exception 'isometrico_sem_tempo' using errcode = 'P0001';
        end if;
        if v_tipo = 'isometrico' and nullif(se->>'tecnica', '') is not null then
          raise exception 'tecnica_isometrico' using errcode = 'P0001';
        end if;
        if not public._tecnica_valida(nullif(se->>'tecnica', ''), case when nullif(se->>'tecnica', '') is null then null else se->'tecnica_config' end) then
          raise exception 'tecnica_invalida' using errcode = 'P0001';
        end if;
        insert into public.series_planejadas (id, treino_exercicio_id, ordem, nome, identificacao, repeticoes, observacoes,
          tipo, descanso_seg, tempo_seg, carga_meta, pse_alvo, destaque, tecnica, tecnica_config)
        values ((se->>'id')::uuid, (ex->>'id')::uuid, j, coalesce(se->>'nome', ''),
          nullif(se->>'identificacao', ''), nullif(se->>'repeticoes', ''), nullif(se->>'observacoes', ''),
          coalesce(nullif(se->>'tipo', ''), 'valida'), nullif(se->>'descanso_seg', '')::integer,
          case when v_tipo = 'isometrico' then nullif(se->>'tempo_seg', '')::integer end,
          nullif(trim(se->>'carga_meta'), ''), nullif(se->>'pse_alvo', '')::smallint,
          coalesce((se->>'destaque')::boolean, false), nullif(se->>'tecnica', ''),
          case when nullif(se->>'tecnica', '') is not null then se->'tecnica_config' end)
        on conflict (id) do update set
          ordem = excluded.ordem, nome = excluded.nome, identificacao = excluded.identificacao,
          repeticoes = excluded.repeticoes, observacoes = excluded.observacoes, tipo = excluded.tipo,
          descanso_seg = excluded.descanso_seg, tempo_seg = excluded.tempo_seg, carga_meta = excluded.carga_meta,
          pse_alvo = excluded.pse_alvo, destaque = excluded.destaque, tecnica = excluded.tecnica,
          tecnica_config = excluded.tecnica_config
        where public.series_planejadas.treino_exercicio_id = (ex->>'id')::uuid;
      end loop;
    end if;
    delete from public.series_planejadas
     where treino_exercicio_id = (ex->>'id')::uuid and not (id = any (v_se_ids));

    -- Substituições (a ordem da lista é a prioridade)
    delete from public.treino_substitutos where treino_exercicio_id = (ex->>'id')::uuid;
    j := 0;
    for su in select * from jsonb_array_elements(coalesce(ex->'substitutos', '[]'::jsonb))
    loop
      j := j + 1;
      if (su->>'exercicio_id')::uuid = (ex->>'exercicio_id')::uuid then
        raise exception 'substituto_igual' using errcode = 'P0001';
      end if;
      insert into public.treino_substitutos (treino_exercicio_id, exercicio_id, prioridade, motivos, orientacao)
      values ((ex->>'id')::uuid, (su->>'exercicio_id')::uuid, j,
        coalesce((select array_agg(m) from jsonb_array_elements_text(su->'motivos') m), array['indisponivel', 'ocupado', 'quebrado']),
        nullif(trim(su->>'orientacao'), ''));
    end loop;
  end loop;

  delete from public.treino_exercicios where treino_id = v_treino and not (id = any (v_ex_ids));
  delete from public.treino_grupos where treino_id = v_treino and not (id = any (v_gr_ids));

  -- Cada bi-set: exatamente 2 exercícios, um logo depois do outro
  for r in
    select g.id, count(te.id) as n, max(te.ordem) - min(te.ordem) as dist
    from public.treino_grupos g left join public.treino_exercicios te on te.grupo_id = g.id
    where g.treino_id = v_treino group by g.id
  loop
    if r.n <> 2 or r.dist <> 1 then
      raise exception 'biset_invalido' using errcode = 'P0001';
    end if;
  end loop;

  return jsonb_build_object('ok', true);
end;
$$;

-- Copia um treino (exercícios, séries, bi-sets e substituições) para uma ficha
create or replace function public._copiar_treino(p_treino_id uuid, p_ficha_destino uuid, p_nome text, p_ordem integer)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_novo uuid;
  te record;
  v_te uuid;
  v_grupos jsonb := '{}'::jsonb;   -- id antigo -> id novo
  g record;
begin
  insert into public.treinos (ficha_id, nome, capa_path, ordem, dias_semana)
  select p_ficha_destino, coalesce(p_nome, t.nome), t.capa_path, coalesce(p_ordem, t.ordem), t.dias_semana
  from public.treinos t where t.id = p_treino_id
  returning id into v_novo;

  for g in select * from public.treino_grupos where treino_id = p_treino_id loop
    v_grupos := v_grupos || jsonb_build_object(g.id::text, gen_random_uuid());
    insert into public.treino_grupos (id, treino_id, tipo, intervalo_seg, descanso_seg)
    values ((v_grupos->>g.id::text)::uuid, v_novo, g.tipo, g.intervalo_seg, g.descanso_seg);
  end loop;

  for te in select * from public.treino_exercicios where treino_id = p_treino_id order by ordem loop
    insert into public.treino_exercicios (treino_id, exercicio_id, ordem, repeticoes, instrucoes, observacoes,
      tipo, descanso_seg, carga_meta, pse_alvo, progressao, imagem_path, video_path, video_url, cardio, grupo_id)
    values (v_novo, te.exercicio_id, te.ordem, te.repeticoes, te.instrucoes, te.observacoes,
      te.tipo, te.descanso_seg, te.carga_meta, te.pse_alvo, te.progressao, te.imagem_path, te.video_path,
      te.video_url, te.cardio, (v_grupos->>te.grupo_id::text)::uuid)
    returning id into v_te;
    insert into public.series_planejadas (treino_exercicio_id, ordem, nome, identificacao, repeticoes, observacoes,
      tipo, descanso_seg, tempo_seg, carga_meta, pse_alvo, destaque, tecnica, tecnica_config)
    select v_te, ordem, nome, identificacao, repeticoes, observacoes,
      tipo, descanso_seg, tempo_seg, carga_meta, pse_alvo, destaque, tecnica, tecnica_config
    from public.series_planejadas where treino_exercicio_id = te.id;
    insert into public.treino_substitutos (treino_exercicio_id, exercicio_id, prioridade, motivos, orientacao)
    select v_te, exercicio_id, prioridade, motivos, orientacao
    from public.treino_substitutos where treino_exercicio_id = te.id;
  end loop;
  return v_novo;
end;
$$;

revoke execute on function public._substitutos_json(uuid) from public, anon, authenticated;
revoke execute on function public._etapas_validas(jsonb) from public, anon;

-- Diagnóstico do Dev: cardio não tem séries, então não é alerta
create or replace function public.dev_diagnostico()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_tecnico() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'gerado_em', now(),
    'numeros', jsonb_build_object(
      'alunos_ativos', (select count(*) from public.alunos where status = 'ativo'),
      'alunos_suspensos', (select count(*) from public.alunos where status = 'suspenso'),
      'alunos_arquivados', (select count(*) from public.alunos where status = 'arquivado'),
      'alunos_com_senha', (select count(*) from public.alunos where status = 'ativo' and senha_definida_em is not null),
      'professores', (select count(*) from public.admins where papel = 'professor'),
      'devs', (select count(*) from public.admins where papel = 'tecnico'),
      'fichas_ativas', (select count(*) from public.fichas where ativa),
      'treinos', (select count(*) from public.treinos),
      'exercicios_biblioteca', (select count(*) from public.exercicios where not arquivado),
      'sessoes_finalizadas', (select count(*) from public.sessoes where status = 'finalizada'),
      'sessoes_hoje', (select count(*) from public.sessoes where status = 'finalizada'
                       and finalizada_em >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'),
      'sessoes_7_dias', (select count(*) from public.sessoes where status = 'finalizada' and finalizada_em > now() - interval '7 days'),
      'sessoes_em_andamento', (select count(*) from public.sessoes where status = 'em_andamento' and contagem_iniciada),
      'duracao_media_7_dias', (select round(avg(extract(epoch from finalizada_em - iniciada_em) / 60))
                               from public.sessoes where status = 'finalizada' and finalizada_em > now() - interval '7 days'
                               and finalizada_em - iniciada_em < interval '4 hours'),
      'erros_24h', (select count(*) from public.registro_erros where criado_em > now() - interval '24 hours')
    ),
    'plano_gratuito', jsonb_build_object(
      'banco_mb', round(pg_database_size(current_database()) / 1048576.0, 1),
      'banco_limite_mb', 500,
      'arquivos_mb', (select round(coalesce(sum((o.metadata->>'size')::bigint), 0) / 1048576.0, 1)
                      from storage.objects o where o.bucket_id = 'midia'),
      'arquivos_limite_mb', 1024
    ),
    'alertas', jsonb_build_object(
      'sessoes_longas', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('id', s.id, 'aluno_id', s.aluno_id, 'aluno', s.aluno_nome, 'treino', s.treino_nome,
               'minutos', round(extract(epoch from s.finalizada_em - s.iniciada_em) / 60), 'quando', s.finalizada_em) as x
        from public.sessoes s
        where s.status = 'finalizada' and s.finalizada_em - s.iniciada_em > interval '3 hours'
        order by s.finalizada_em desc limit 30) q), '[]'::jsonb),
      'sessoes_esquecidas', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('id', s.id, 'aluno_id', s.aluno_id, 'aluno', s.aluno_nome, 'treino', s.treino_nome, 'quando', s.iniciada_em) as x
        from public.sessoes s
        where s.status = 'em_andamento' and s.contagem_iniciada and s.atualizado_em < now() - interval '4 hours'
        order by s.iniciada_em limit 30) q), '[]'::jsonb),
      'alunos_sem_ficha', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('id', a.id, 'nome', a.nome) as x from public.alunos a
        where a.status = 'ativo' and not exists (select 1 from public.fichas f where f.aluno_id = a.id and f.ativa)
        order by a.nome limit 30) q), '[]'::jsonb),
      'alunos_sem_email', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('id', a.id, 'nome', a.nome) as x from public.alunos a
        where a.status = 'ativo' and (a.email is null or trim(a.email) = '')
        order by a.nome limit 30) q), '[]'::jsonb),
      'treinos_vazios', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('id', t.id, 'aluno_id', f.aluno_id, 'aluno', a.nome, 'treino', t.nome) as x
        from public.treinos t join public.fichas f on f.id = t.ficha_id join public.alunos a on a.id = f.aluno_id
        where f.ativa and a.status = 'ativo'
          and not exists (select 1 from public.treino_exercicios te where te.treino_id = t.id)
        order by a.nome limit 30) q), '[]'::jsonb),
      'exercicios_sem_series', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('treino_id', t.id, 'aluno_id', f.aluno_id, 'aluno', a.nome, 'treino', t.nome, 'exercicio', ex.nome) as x
        from public.treino_exercicios te
        join public.treinos t on t.id = te.treino_id join public.fichas f on f.id = t.ficha_id
        join public.alunos a on a.id = f.aluno_id join public.exercicios ex on ex.id = te.exercicio_id
        where f.ativa and a.status = 'ativo' and te.tipo <> 'cardio'
          and not exists (select 1 from public.series_planejadas sp where sp.treino_exercicio_id = te.id)
        order by a.nome limit 30) q), '[]'::jsonb),
      'logins_bloqueados', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('email', t.email, 'falhas', t.falhas, 'ate', t.bloqueado_ate) as x
        from public.aluno_tentativas t where t.bloqueado_ate > now() limit 30) q), '[]'::jsonb),
      'contas_sem_papel', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('email', u.email, 'criado_em', u.created_at) as x
        from auth.users u where not exists (select 1 from public.admins ad where ad.user_id = u.id) limit 30) q), '[]'::jsonb)
    )
  );
end;
$$;
