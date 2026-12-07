-- LENDATRAIN — funções do aluno (acesso por link) e do administrador

-- ============================================================
-- Aluno: todas as funções recebem o código secreto do link.
-- SECURITY DEFINER: rodam com permissão própria, mas só devolvem dados
-- do aluno dono do código. Um aluno nunca chega aos dados de outro.
-- ============================================================

create or replace function public._aluno_do_token(p_token text)
returns public.alunos
language plpgsql
stable
security definer
set search_path = ''
as $$
declare a public.alunos;
begin
  if p_token is null or length(p_token) < 20 then
    raise exception 'link_invalido' using errcode = 'P0001';
  end if;
  select * into a from public.alunos where token = p_token;
  if not found then
    raise exception 'link_invalido' using errcode = 'P0001';
  end if;
  if a.status <> 'ativo' then
    raise exception 'aluno_inativo' using errcode = 'P0001';
  end if;
  return a;
end;
$$;

-- JSON completo de uma sessão (usado na tela do treino, no PDF e no histórico)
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
        'series', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', ss.id,
            'ordem', ss.ordem,
            'nome', ss.nome,
            'identificacao', ss.identificacao,
            'repeticoes_planejadas', ss.repeticoes_planejadas,
            'observacoes_planejadas', ss.observacoes_planejadas,
            'carga', ss.carga,
            'repeticoes', ss.repeticoes,
            'pse', ss.pse,
            'salvo_em', ss.salvo_em
          ) order by ss.ordem, ss.id)
          from public.sessao_series ss where ss.sessao_exercicio_id = e.id), '[]'::jsonb)
      ) order by e.ordem, e.id)
      from public.sessao_exercicios e where e.sessao_id = s.id), '[]'::jsonb)
  )
  from public.sessoes s where s.id = p_sessao_id;
$$;

-- Dados do profissional exibidos ao aluno (WhatsApp e nome no relatório)
create or replace function public._config_json()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select jsonb_build_object('whatsapp', c.whatsapp, 'profissional', c.nome_profissional)
    from public.configuracoes c limit 1), '{}'::jsonb);
$$;

-- Tela inicial do aluno
create or replace function public.aluno_inicio(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare a public.alunos;
begin
  a := public._aluno_do_token(p_token);
  return jsonb_build_object(
    'aluno', jsonb_build_object('nome', a.nome),
    'whatsapp', public._config_json()->>'whatsapp',
    'treinos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'nome', t.nome,
        'capa_path', t.capa_path,
        'dias_semana', t.dias_semana,
        'n_exercicios', (select count(*) from public.treino_exercicios te where te.treino_id = t.id),
        'sessao_em_andamento', (select s.id from public.sessoes s
           where s.aluno_id = a.id and s.treino_id = t.id and s.status = 'em_andamento' limit 1)
      ) order by t.ordem, t.criado_em)
      from public.treinos t
      join public.fichas f on f.id = t.ficha_id
      where f.aluno_id = a.id and f.ativa), '[]'::jsonb),
    'ultimas_sessoes', coalesce((
      select jsonb_agg(x order by x->>'finalizada_em' desc) from (
        select jsonb_build_object('id', s.id, 'treino_nome', s.treino_nome, 'finalizada_em', s.finalizada_em) as x
        from public.sessoes s
        where s.aluno_id = a.id and s.status = 'finalizada'
        order by s.finalizada_em desc limit 5) q), '[]'::jsonb)
  );
end;
$$;

-- Abre (ou continua) um treino: cria a sessão com a cópia congelada da ficha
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
      select x.*, ex.nome, ex.descricao, ex.imagem_path, ex.video_path, ex.video_url
      from public.treino_exercicios x join public.exercicios ex on ex.id = x.exercicio_id
      where x.treino_id = t.id order by x.ordem, x.id
    loop
      insert into public.sessao_exercicios (sessao_id, origem_id, ordem, nome, descricao, imagem_path,
        video_path, video_url, repeticoes, instrucoes, observacoes_profissional)
      values (v_sessao, te.id, te.ordem, te.nome, te.descricao, te.imagem_path,
        te.video_path, te.video_url, te.repeticoes, te.instrucoes, te.observacoes)
      returning id into v_se;

      insert into public.sessao_series (sessao_exercicio_id, ordem, nome, identificacao,
        repeticoes_planejadas, observacoes_planejadas)
      select v_se, sp.ordem, sp.nome, sp.identificacao, sp.repeticoes, sp.observacoes
      from public.series_planejadas sp where sp.treino_exercicio_id = te.id;
    end loop;
  end if;

  return public._sessao_json(v_sessao)
    || public._config_json();
end;
$$;

-- Lê uma sessão do próprio aluno (tela de conclusão / PDF)
create or replace function public.aluno_sessao(p_token text, p_sessao_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare a public.alunos;
begin
  a := public._aluno_do_token(p_token);
  if not exists (select 1 from public.sessoes s where s.id = p_sessao_id and s.aluno_id = a.id) then
    raise exception 'sessao_nao_encontrada' using errcode = 'P0001';
  end if;
  return public._sessao_json(p_sessao_id)
    || public._config_json();
end;
$$;

-- Salvamento automático em lote.
-- p_dados = { "series": [{ "id", "carga", "repeticoes", "pse" }],
--             "exercicios": [{ "id", "observacoes" }],
--             "observacoes_gerais": "..." (opcional) }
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
  v_carga numeric;
  v_reps integer;
  v_pse smallint;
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
    v_carga := nullif(item->>'carga', '')::numeric;
    v_reps := nullif(item->>'repeticoes', '')::integer;
    v_pse := nullif(item->>'pse', '')::smallint;
    update public.sessao_series ss
       set carga = v_carga, repeticoes = v_reps, pse = v_pse, salvo_em = now()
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
    update public.sessao_exercicios e
       set observacoes_aluno = nullif(item->>'observacoes', '')
     where e.id = (item->>'id')::uuid and e.sessao_id = p_sessao_id;
    if not found then
      raise exception 'exercicio_nao_encontrado' using errcode = 'P0001';
    end if;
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

create or replace function public.aluno_finalizar(p_token text, p_sessao_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare a public.alunos;
begin
  a := public._aluno_do_token(p_token);
  update public.sessoes
     set status = 'finalizada', finalizada_em = coalesce(finalizada_em, now())
   where id = p_sessao_id and aluno_id = a.id;
  if not found then
    raise exception 'sessao_nao_encontrada' using errcode = 'P0001';
  end if;
  return public._sessao_json(p_sessao_id)
    || public._config_json();
end;
$$;

-- Descarta um treino em andamento (para começar do zero)
create or replace function public.aluno_descartar(p_token text, p_sessao_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare a public.alunos;
begin
  a := public._aluno_do_token(p_token);
  delete from public.sessoes
   where id = p_sessao_id and aluno_id = a.id and status = 'em_andamento';
  if not found then
    raise exception 'sessao_nao_encontrada' using errcode = 'P0001';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- Administrador (SECURITY INVOKER: respeitam as regras RLS)
-- ============================================================

create or replace function public._exigir_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
end;
$$;

-- Salva um treino inteiro de uma vez (nome, dias, capa, exercícios e séries).
-- Itens ausentes do payload são excluídos. Atômico: tudo ou nada.
create or replace function public.salvar_treino(p_dados jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_treino uuid := (p_dados->>'id')::uuid;
  ex jsonb;
  se jsonb;
  i integer := 0;
  j integer;
  v_ex_ids uuid[] := '{}';
  v_se_ids uuid[];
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

  for ex in select * from jsonb_array_elements(coalesce(p_dados->'exercicios', '[]'::jsonb))
  loop
    i := i + 1;
    v_ex_ids := v_ex_ids || (ex->>'id')::uuid;
    insert into public.treino_exercicios (id, treino_id, exercicio_id, ordem, repeticoes, instrucoes, observacoes)
    values ((ex->>'id')::uuid, v_treino, (ex->>'exercicio_id')::uuid, i,
      nullif(ex->>'repeticoes', ''), nullif(ex->>'instrucoes', ''), nullif(ex->>'observacoes', ''))
    on conflict (id) do update set
      exercicio_id = excluded.exercicio_id, ordem = excluded.ordem, repeticoes = excluded.repeticoes,
      instrucoes = excluded.instrucoes, observacoes = excluded.observacoes
    where public.treino_exercicios.treino_id = v_treino;

    j := 0;
    v_se_ids := '{}';
    for se in select * from jsonb_array_elements(coalesce(ex->'series', '[]'::jsonb))
    loop
      j := j + 1;
      v_se_ids := v_se_ids || (se->>'id')::uuid;
      insert into public.series_planejadas (id, treino_exercicio_id, ordem, nome, identificacao, repeticoes, observacoes)
      values ((se->>'id')::uuid, (ex->>'id')::uuid, j, coalesce(se->>'nome', ''),
        nullif(se->>'identificacao', ''), nullif(se->>'repeticoes', ''), nullif(se->>'observacoes', ''))
      on conflict (id) do update set
        ordem = excluded.ordem, nome = excluded.nome, identificacao = excluded.identificacao,
        repeticoes = excluded.repeticoes, observacoes = excluded.observacoes
      where public.series_planejadas.treino_exercicio_id = (ex->>'id')::uuid;
    end loop;
    delete from public.series_planejadas
     where treino_exercicio_id = (ex->>'id')::uuid and not (id = any (v_se_ids));
  end loop;

  delete from public.treino_exercicios where treino_id = v_treino and not (id = any (v_ex_ids));
  return jsonb_build_object('ok', true);
end;
$$;

-- Copia um treino (com exercícios e séries) para uma ficha
create or replace function public._copiar_treino(p_treino_id uuid, p_ficha_destino uuid, p_nome text, p_ordem integer)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_novo uuid;
  te record;
  v_te uuid;
begin
  insert into public.treinos (ficha_id, nome, capa_path, ordem, dias_semana)
  select p_ficha_destino, coalesce(p_nome, t.nome), t.capa_path, coalesce(p_ordem, t.ordem), t.dias_semana
  from public.treinos t where t.id = p_treino_id
  returning id into v_novo;

  for te in select * from public.treino_exercicios where treino_id = p_treino_id order by ordem loop
    insert into public.treino_exercicios (treino_id, exercicio_id, ordem, repeticoes, instrucoes, observacoes)
    values (v_novo, te.exercicio_id, te.ordem, te.repeticoes, te.instrucoes, te.observacoes)
    returning id into v_te;
    insert into public.series_planejadas (treino_exercicio_id, ordem, nome, identificacao, repeticoes, observacoes)
    select v_te, ordem, nome, identificacao, repeticoes, observacoes
    from public.series_planejadas where treino_exercicio_id = te.id;
  end loop;
  return v_novo;
end;
$$;

create or replace function public.duplicar_treino(p_treino_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  t public.treinos;
  v_novo uuid;
begin
  perform public._exigir_admin();
  select * into t from public.treinos where id = p_treino_id;
  if not found then
    raise exception 'treino_nao_encontrado' using errcode = 'P0001';
  end if;
  update public.treinos set ordem = ordem + 1 where ficha_id = t.ficha_id and ordem > t.ordem;
  v_novo := public._copiar_treino(t.id, t.ficha_id, t.nome || ' (cópia)', t.ordem + 1);
  return v_novo;
end;
$$;

-- Duplica uma ficha inteira (para o mesmo aluno ou para outro)
create or replace function public.duplicar_ficha(p_ficha_id uuid, p_aluno_destino uuid, p_nome text default null)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  f public.fichas;
  v_nova uuid;
  t record;
begin
  perform public._exigir_admin();
  select * into f from public.fichas where id = p_ficha_id;
  if not found then
    raise exception 'ficha_nao_encontrada' using errcode = 'P0001';
  end if;
  insert into public.fichas (aluno_id, nome, ativa)
  values (coalesce(p_aluno_destino, f.aluno_id),
    coalesce(nullif(trim(p_nome), ''), f.nome || case when p_aluno_destino is null or p_aluno_destino = f.aluno_id then ' (cópia)' else '' end),
    false)
  returning id into v_nova;
  for t in select id from public.treinos where ficha_id = f.id order by ordem, criado_em loop
    perform public._copiar_treino(t.id, v_nova, null, null);
  end loop;
  return v_nova;
end;
$$;

-- Ativa uma ficha (e desativa as outras do mesmo aluno)
create or replace function public.ativar_ficha(p_ficha_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare v_aluno uuid;
begin
  perform public._exigir_admin();
  select aluno_id into v_aluno from public.fichas where id = p_ficha_id;
  if v_aluno is null then
    raise exception 'ficha_nao_encontrada' using errcode = 'P0001';
  end if;
  update public.fichas set ativa = false where aluno_id = v_aluno and ativa and id <> p_ficha_id;
  update public.fichas set ativa = true where id = p_ficha_id;
end;
$$;

-- Move um treino para cima (-1) ou para baixo (+1) na ficha
create or replace function public.mover_treino(p_treino_id uuid, p_direcao integer)
returns void
language plpgsql
set search_path = ''
as $$
declare
  ids uuid[];
  pos integer;
  alvo integer;
  v_ficha uuid;
begin
  perform public._exigir_admin();
  select ficha_id into v_ficha from public.treinos where id = p_treino_id;
  select array_agg(id order by ordem, criado_em) into ids from public.treinos where ficha_id = v_ficha;
  pos := array_position(ids, p_treino_id);
  alvo := pos + sign(p_direcao)::integer;
  if pos is null or alvo < 1 or alvo > array_length(ids, 1) then
    return;
  end if;
  ids[pos] := ids[alvo];
  ids[alvo] := p_treino_id;
  update public.treinos t set ordem = x.ord
  from unnest(ids) with ordinality as x(id, ord) where t.id = x.id;
end;
$$;

create or replace function public.gerar_novo_link(p_aluno_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare v_token text;
begin
  perform public._exigir_admin();
  update public.alunos set token = public.gerar_token() where id = p_aluno_id returning token into v_token;
  if v_token is null then
    raise exception 'aluno_nao_encontrado' using errcode = 'P0001';
  end if;
  return v_token;
end;
$$;

-- ============================================================
-- Permissões de execução
-- ============================================================
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.aluno_inicio(text) to anon, authenticated;
grant execute on function public.aluno_abrir_treino(text, uuid) to anon, authenticated;
grant execute on function public.aluno_sessao(text, uuid) to anon, authenticated;
grant execute on function public.aluno_salvar(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.aluno_finalizar(text, uuid) to anon, authenticated;
grant execute on function public.aluno_descartar(text, uuid) to anon, authenticated;

grant execute on function public.is_admin() to authenticated;
grant execute on function public._exigir_admin() to authenticated;
grant execute on function public.salvar_treino(jsonb) to authenticated;
grant execute on function public._copiar_treino(uuid, uuid, text, integer) to authenticated;
grant execute on function public.duplicar_treino(uuid) to authenticated;
grant execute on function public.duplicar_ficha(uuid, uuid, text) to authenticated;
grant execute on function public.ativar_ficha(uuid) to authenticated;
grant execute on function public.mover_treino(uuid, integer) to authenticated;
grant execute on function public.gerar_novo_link(uuid) to authenticated;
grant execute on function public.gerar_token() to authenticated;
grant execute on function public.tocar_atualizado_em() to authenticated;

-- Funções futuras não ficam abertas por padrão
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
