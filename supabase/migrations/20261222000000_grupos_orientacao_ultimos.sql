-- LENDATRAIN — pedido de 22/12
--   • grupos de substituição (exercícios parecidos, que podem ser trocados entre si)
--   • troca porque a academia não tem o equipamento: o escolhido vira o padrão da ficha e o
--     profissional é avisado na página do aluno (com opção de desfazer)
--   • orientação do profissional nas séries válidas: carga e repetições a bater
--   • último peso, repetições e PSE do exercício (tela do treino e relatórios)
--
-- Nada é apagado: só tabelas e colunas novas. O site antigo continua funcionando com este banco.
-- carga_meta / pse_alvo (retirados em 21/12) NÃO voltam: a orientação usa colunas novas e vazias.

-- ============================================================
-- Tabelas e colunas
-- ============================================================
create table public.grupos_exercicios (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 80),
  criado_em timestamptz not null default now()
);
create unique index grupos_exercicios_nome on public.grupos_exercicios (lower(trim(nome)));

create table public.grupos_exercicios_itens (
  grupo_id uuid not null references public.grupos_exercicios (id) on delete cascade,
  exercicio_id uuid not null references public.exercicios (id) on delete cascade,
  ordem integer not null default 1,
  primary key (grupo_id, exercicio_id)
);
create index grupos_exercicios_itens_ex on public.grupos_exercicios_itens (exercicio_id);

-- Trocas que mudaram o exercício padrão da ficha (a academia não tem o equipamento)
create table public.trocas_padrao (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  treino_id uuid references public.treinos (id) on delete set null,
  treino_nome text not null,
  treino_exercicio_id uuid references public.treino_exercicios (id) on delete set null,
  sessao_id uuid references public.sessoes (id) on delete set null,
  de_exercicio_id uuid references public.exercicios (id) on delete set null,
  de_nome text not null,
  para_exercicio_id uuid references public.exercicios (id) on delete set null,
  para_nome text not null,
  anterior jsonb not null,          -- o que valia para o exercício antigo (para poder desfazer)
  criado_em timestamptz not null default now(),
  visto_em timestamptz,
  desfeita_em timestamptz
);
create index trocas_padrao_aluno on public.trocas_padrao (aluno_id, criado_em desc);
create index trocas_padrao_te on public.trocas_padrao (treino_exercicio_id);
create index trocas_padrao_treino on public.trocas_padrao (treino_id);

alter table public.grupos_exercicios enable row level security;
alter table public.grupos_exercicios_itens enable row level security;
alter table public.trocas_padrao enable row level security;
create policy "admin total" on public.grupos_exercicios for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin total" on public.grupos_exercicios_itens for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin total" on public.trocas_padrao for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.grupos_exercicios, public.grupos_exercicios_itens, public.trocas_padrao from anon;

create trigger auditar after insert or update or delete on public.grupos_exercicios
  for each row execute function public._auditar();

alter table public.series_planejadas
  add column carga_orientada numeric(6, 2) check (carga_orientada between 0 and 2000),
  add column reps_orientadas integer check (reps_orientadas between 1 and 1000);
alter table public.sessao_series
  add column carga_orientada numeric(6, 2),
  add column reps_orientadas integer;

-- Qual exercício da biblioteca foi copiado (sem FK: o histórico não depende da biblioteca)
alter table public.sessao_exercicios add column exercicio_id uuid;
update public.sessao_exercicios e set exercicio_id = te.exercicio_id
  from public.treino_exercicios te join public.exercicios ex on ex.id = te.exercicio_id
 where te.id = e.origem_id and ex.nome = e.nome;
-- Ficha alterada depois: acha pelo nome, só quando há um único exercício com aquele nome
update public.sessao_exercicios e set exercicio_id = u.id
  from (select nome, (array_agg(id))[1] as id from public.exercicios group by nome having count(*) = 1) u
 where e.exercicio_id is null and u.nome = e.nome;

-- ============================================================
-- Substitutos: os escolhidos na ficha + os do mesmo grupo
-- ============================================================
-- Ordem: primeiro os da ficha (com os motivos marcados pelo profissional), depois os do grupo
-- (valem para qualquer motivo). Fica de fora do grupo o que este aluno já disse não ter na academia.
create or replace function public._substitutos_json(p_te_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with te as (
    select x.id, x.exercicio_id, f.aluno_id
    from public.treino_exercicios x
    join public.treinos t on t.id = x.treino_id
    join public.fichas f on f.id = t.ficha_id
    where x.id = p_te_id
  ), opcoes as (
    select su.exercicio_id, su.motivos, su.orientacao, 0 as origem, su.prioridade as pos, ''::text as grupo
    from public.treino_substitutos su where su.treino_exercicio_id = p_te_id
    union all
    select q.exercicio_id, array['indisponivel', 'ocupado', 'quebrado'], null, 1, q.pos, q.grupo
    from (
      select distinct on (outro.exercicio_id) outro.exercicio_id, outro.ordem as pos, g.nome as grupo
      from te
      join public.grupos_exercicios_itens meu on meu.exercicio_id = te.exercicio_id
      join public.grupos_exercicios g on g.id = meu.grupo_id
      join public.grupos_exercicios_itens outro on outro.grupo_id = meu.grupo_id and outro.exercicio_id <> te.exercicio_id
      join public.exercicios ex on ex.id = outro.exercicio_id and not ex.arquivado
      where not exists (select 1 from public.treino_substitutos su
                        where su.treino_exercicio_id = te.id and su.exercicio_id = outro.exercicio_id)
        and not exists (select 1 from public.trocas_padrao tp
                        where tp.aluno_id = te.aluno_id and tp.de_exercicio_id = outro.exercicio_id and tp.desfeita_em is null)
      order by outro.exercicio_id, g.nome
    ) q
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'exercicio_id', ex.id,
    'nome', ex.nome,
    'descricao', ex.descricao,
    'grupo_muscular', ex.grupo_muscular,
    'imagem_path', ex.imagem_path,
    'video_path', ex.video_path,
    'video_url', ex.video_url,
    'motivos', to_jsonb(o.motivos),
    'orientacao', o.orientacao
  ) order by o.origem, o.grupo, o.pos, ex.nome), '[]'::jsonb)
  from opcoes o join public.exercicios ex on ex.id = o.exercicio_id;
$$;

-- ============================================================
-- Última vez que o aluno fez cada exercício (só séries válidas)
-- ============================================================
-- { "<exercicio_id>": {"quando": "...", "series": [{carga, repeticoes, pse, duracao_seg} | null, ...]} }
-- Traz o exercício original e os substitutos, para a tela trocar sem nova consulta. "Última vez" é
-- sempre anterior a esta sessão: o PDF de um treino antigo não muda depois.
create or replace function public._ultimos_json(p_sessao_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with atual as (
    select s.id, s.aluno_id, coalesce(s.finalizada_em, 'infinity'::timestamptz) as ate
    from public.sessoes s where s.id = p_sessao_id
  ), alvos as (
    select e.exercicio_id as id from public.sessao_exercicios e where e.sessao_id = p_sessao_id and e.exercicio_id is not null
    union
    select (x->>'exercicio_id')::uuid from public.sessao_exercicios e, jsonb_array_elements(e.substitutos) x where e.sessao_id = p_sessao_id
    union
    select (e.substituicao->>'exercicio_id')::uuid from public.sessao_exercicios e where e.sessao_id = p_sessao_id and e.substituicao is not null
  ), feitos as (
    select distinct on (v.ex_id) v.ex_id, v.se_id, v.finalizada_em
    from (
      select coalesce((e.substituicao->>'exercicio_id')::uuid, e.exercicio_id) as ex_id, e.id as se_id, e.ordem, s.finalizada_em
      from atual a
      join public.sessoes s on s.aluno_id = a.aluno_id and s.status = 'finalizada' and s.id <> a.id and s.finalizada_em < a.ate
      join public.sessao_exercicios e on e.sessao_id = s.id
    ) v
    join alvos on alvos.id = v.ex_id
    where exists (select 1 from public.sessao_series ss
                  where ss.sessao_exercicio_id = v.se_id and ss.tipo = 'valida' and public._serie_feita(ss))
    order by v.ex_id, v.finalizada_em desc, v.ordem
  )
  select coalesce(jsonb_object_agg(f.ex_id, jsonb_build_object(
    'quando', f.finalizada_em,
    'series', (select jsonb_agg(case when public._serie_feita(ss) then jsonb_build_object(
                 'carga', ss.carga, 'repeticoes', ss.repeticoes, 'pse', ss.pse, 'duracao_seg', ss.duracao_seg) end
                 order by ss.ordem, ss.id)
               from public.sessao_series ss where ss.sessao_exercicio_id = f.se_id and ss.tipo = 'valida')
  )), '{}'::jsonb)
  from feitos f;
$$;

-- Mesma informação para o painel (histórico e PDF do profissional)
create or replace function public.sessao_ultimos(p_sessao_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._exigir_admin();
  return public._ultimos_json(p_sessao_id);
end;
$$;

-- ============================================================
-- Troca definitiva: ao finalizar, o exercício escolhido por falta de equipamento vira o padrão
-- ============================================================
-- Só no fim do treino: até lá o aluno pode voltar atrás.
create or replace function public._aplicar_trocas_padrao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select e.exercicio_id as de, e.nome as de_nome, (e.substituicao->>'exercicio_id')::uuid as para,
           nullif(e.substituicao->>'orientacao', '') as orientacao, ex.nome as para_nome, te.*
    from public.sessao_exercicios e
    join public.treino_exercicios te on te.id = e.origem_id and te.exercicio_id = e.exercicio_id  -- a ficha não mudou nesse meio-tempo
    join public.exercicios ex on ex.id = (e.substituicao->>'exercicio_id')::uuid
    where e.sessao_id = new.id and e.substituicao->>'motivo' = 'indisponivel'
  loop
    insert into public.trocas_padrao (aluno_id, treino_id, treino_nome, treino_exercicio_id, sessao_id, de_exercicio_id, de_nome,
      para_exercicio_id, para_nome, anterior)
    values (new.aluno_id, r.treino_id, new.treino_nome, r.id, new.id, r.de, r.de_nome, r.para, r.para_nome, jsonb_build_object(
      'instrucoes', r.instrucoes, 'imagem_path', r.imagem_path, 'video_path', r.video_path, 'video_url', r.video_url,
      'cargas', (select coalesce(jsonb_object_agg(sp.id, sp.carga_orientada), '{}'::jsonb) from public.series_planejadas sp
                 where sp.treino_exercicio_id = r.id and sp.carga_orientada is not null),
      'substituto', (select jsonb_build_object('prioridade', su.prioridade, 'motivos', to_jsonb(su.motivos), 'orientacao', su.orientacao)
                     from public.treino_substitutos su where su.treino_exercicio_id = r.id and su.exercicio_id = r.para)));
    -- Mídia, orientação de execução e carga orientada eram do exercício antigo: não valem para o novo
    update public.treino_exercicios
       set exercicio_id = r.para, instrucoes = r.orientacao, imagem_path = null, video_path = null, video_url = null
     where id = r.id;
    update public.series_planejadas set carga_orientada = null where treino_exercicio_id = r.id and carga_orientada is not null;
    delete from public.treino_substitutos where treino_exercicio_id = r.id and exercicio_id = r.para;
  end loop;
  return null;
end;
$$;
create trigger aplicar_trocas_padrao after update of status on public.sessoes
  for each row when (new.status = 'finalizada' and old.status <> 'finalizada')
  execute function public._aplicar_trocas_padrao();

-- Profissional: voltar ao exercício original
create or replace function public.desfazer_troca_padrao(p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  t public.trocas_padrao;
  c record;
begin
  perform public._exigir_admin();
  select * into t from public.trocas_padrao where id = p_id and desfeita_em is null for update;
  if not found or t.de_exercicio_id is null then
    raise exception 'troca_indisponivel' using errcode = 'P0001';
  end if;
  update public.treino_exercicios
     set exercicio_id = t.de_exercicio_id, instrucoes = t.anterior->>'instrucoes', imagem_path = t.anterior->>'imagem_path',
         video_path = t.anterior->>'video_path', video_url = t.anterior->>'video_url'
   where id = t.treino_exercicio_id and exercicio_id = t.para_exercicio_id;
  if not found then
    raise exception 'troca_indisponivel' using errcode = 'P0001';
  end if;
  -- As cargas orientadas agora são as do exercício original (as do substituto não valem para ele)
  update public.series_planejadas sp
     set carga_orientada = (t.anterior->'cargas'->>sp.id::text)::numeric
   where sp.treino_exercicio_id = t.treino_exercicio_id;
  delete from public.treino_substitutos where treino_exercicio_id = t.treino_exercicio_id and exercicio_id = t.de_exercicio_id;
  if jsonb_typeof(t.anterior->'substituto') = 'object' then
    insert into public.treino_substitutos (treino_exercicio_id, exercicio_id, prioridade, motivos, orientacao)
    values (t.treino_exercicio_id, t.para_exercicio_id, (t.anterior->'substituto'->>'prioridade')::integer,
      array(select jsonb_array_elements_text(t.anterior->'substituto'->'motivos')), t.anterior->'substituto'->>'orientacao')
    on conflict (treino_exercicio_id, exercicio_id) do nothing;
  end if;
  update public.trocas_padrao set desfeita_em = now(), visto_em = coalesce(visto_em, now()) where id = p_id;
end;
$$;

-- Profissional: criar ou alterar um grupo de uma vez (nome + exercícios)
create or replace function public.salvar_grupo_exercicios(p_id uuid, p_nome text, p_exercicios uuid[])
returns uuid
language plpgsql
set search_path = ''
as $$
declare v_id uuid := p_id;
begin
  perform public._exigir_admin();
  if coalesce(cardinality(p_exercicios), 0) < 2 then
    raise exception 'grupo_pequeno' using errcode = 'P0001';
  end if;
  if v_id is null then
    insert into public.grupos_exercicios (nome) values (trim(p_nome)) returning id into v_id;
  else
    update public.grupos_exercicios set nome = trim(p_nome) where id = v_id;
    if not found then
      raise exception 'grupo_nao_encontrado' using errcode = 'P0001';
    end if;
  end if;
  delete from public.grupos_exercicios_itens where grupo_id = v_id;
  insert into public.grupos_exercicios_itens (grupo_id, exercicio_id, ordem)
  select v_id, x.id, min(x.n) from unnest(p_exercicios) with ordinality as x(id, n) group by x.id;
  return v_id;
end;
$$;

-- ============================================================
-- Funções existentes, agora com as informações novas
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
    'ultimos', public._ultimos_json(s.id),
    'exercicios', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'ordem', e.ordem,
        'exercicio_id', e.exercicio_id,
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
            'carga_orientada', ss.carga_orientada,
            'reps_orientadas', ss.reps_orientadas,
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
        'exercicio_id', te.exercicio_id,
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
            'carga_orientada', sp.carga_orientada,
            'reps_orientadas', sp.reps_orientadas,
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
      insert into public.sessao_exercicios (sessao_id, origem_id, exercicio_id, ordem, nome, descricao, imagem_path,
        video_path, video_url, repeticoes, instrucoes, observacoes_profissional,
        tipo, descanso_seg, carga_meta, pse_alvo, progressao, grupo_muscular, cardio,
        grupo_id, grupo_tipo, grupo_intervalo_seg, grupo_descanso_seg, substitutos)
      values (v_sessao, te.id, te.exercicio_id, te.ordem, te.nome, te.descricao, coalesce(te.imagem_path, te.ex_imagem),
        case when te.video_path is not null or te.video_url is not null then te.video_path else te.ex_video_path end,
        case when te.video_path is not null or te.video_url is not null then te.video_url else te.ex_video_url end,
        te.repeticoes, te.instrucoes, te.observacoes,
        te.tipo, te.descanso_seg, te.carga_meta, te.pse_alvo, te.progressao, te.grupo_muscular, te.cardio,
        te.grupo_id, te.g_tipo, te.g_intervalo, te.g_descanso, public._substitutos_json(te.id))
      returning id into v_se;

      insert into public.sessao_series (sessao_exercicio_id, ordem, nome, identificacao,
        repeticoes_planejadas, observacoes_planejadas, tipo, descanso_seg, tempo_seg, carga_meta,
        pse_alvo, destaque, tecnica, tecnica_config, carga_orientada, reps_orientadas)
      select v_se, sp.ordem, sp.nome, sp.identificacao, sp.repeticoes, sp.observacoes, sp.tipo,
        sp.descanso_seg, sp.tempo_seg, sp.carga_meta, sp.pse_alvo, sp.destaque, sp.tecnica, sp.tecnica_config,
        sp.carga_orientada, sp.reps_orientadas
      from public.series_planejadas sp where sp.treino_exercicio_id = te.id;
    end loop;
  end if;

  return public._sessao_json(v_sessao)
    || public._config_json();
end;
$$;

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
          tipo, descanso_seg, tempo_seg, carga_meta, pse_alvo, destaque, tecnica, tecnica_config,
          carga_orientada, reps_orientadas)
        values ((se->>'id')::uuid, (ex->>'id')::uuid, j, coalesce(se->>'nome', ''),
          nullif(se->>'identificacao', ''), nullif(se->>'repeticoes', ''), nullif(se->>'observacoes', ''),
          coalesce(nullif(se->>'tipo', ''), 'valida'), nullif(se->>'descanso_seg', '')::integer,
          case when v_tipo = 'isometrico' then nullif(se->>'tempo_seg', '')::integer end,
          nullif(trim(se->>'carga_meta'), ''), nullif(se->>'pse_alvo', '')::smallint,
          coalesce((se->>'destaque')::boolean, false), nullif(se->>'tecnica', ''),
          case when nullif(se->>'tecnica', '') is not null then se->'tecnica_config' end,
          -- Orientação do profissional: só existe em série válida (e repetições não se aplicam a isometria)
          case when coalesce(nullif(se->>'tipo', ''), 'valida') = 'valida' then nullif(se->>'carga_orientada', '')::numeric end,
          case when coalesce(nullif(se->>'tipo', ''), 'valida') = 'valida' and v_tipo <> 'isometrico' then nullif(se->>'reps_orientadas', '')::integer end)
        on conflict (id) do update set
          ordem = excluded.ordem, nome = excluded.nome, identificacao = excluded.identificacao,
          repeticoes = excluded.repeticoes, observacoes = excluded.observacoes, tipo = excluded.tipo,
          descanso_seg = excluded.descanso_seg, tempo_seg = excluded.tempo_seg, carga_meta = excluded.carga_meta,
          pse_alvo = excluded.pse_alvo, destaque = excluded.destaque, tecnica = excluded.tecnica,
          tecnica_config = excluded.tecnica_config, carga_orientada = excluded.carga_orientada,
          reps_orientadas = excluded.reps_orientadas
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
      tipo, descanso_seg, tempo_seg, carga_meta, pse_alvo, destaque, tecnica, tecnica_config,
      carga_orientada, reps_orientadas)
    select v_te, ordem, nome, identificacao, repeticoes, observacoes,
      tipo, descanso_seg, tempo_seg, carga_meta, pse_alvo, destaque, tecnica, tecnica_config,
      carga_orientada, reps_orientadas
    from public.series_planejadas where treino_exercicio_id = te.id;
    insert into public.treino_substitutos (treino_exercicio_id, exercicio_id, prioridade, motivos, orientacao)
    select v_te, exercicio_id, prioridade, motivos, orientacao
    from public.treino_substitutos where treino_exercicio_id = te.id;
  end loop;
  return v_novo;
end;
$$;

-- ============================================================
-- Permissões
-- ============================================================
revoke execute on function public._ultimos_json(uuid) from public, anon, authenticated;
revoke execute on function public._aplicar_trocas_padrao() from public, anon, authenticated;
revoke execute on function public.sessao_ultimos(uuid) from public, anon;
revoke execute on function public.desfazer_troca_padrao(uuid) from public, anon;
revoke execute on function public.salvar_grupo_exercicios(uuid, text, uuid[]) from public, anon;
grant execute on function public.sessao_ultimos(uuid) to authenticated;
grant execute on function public.desfazer_troca_padrao(uuid) to authenticated;
grant execute on function public.salvar_grupo_exercicios(uuid, text, uuid[]) to authenticated;
