-- LENDATRAIN — (1) contagem do tempo de treino só a partir de "Iniciar sessão"
--              (2) conta "Dev" (papel 'tecnico' no banco): diagnóstico, registro de erros e criação de professores
--
-- Nada aqui apaga dados de treino. As sessões antigas com tempo exagerado continuam como estão;
-- a correção delas é um SQL separado e opcional (docs/sql/corrigir-duracoes-antigas.sql).

-- ============================================================
-- (1) Tempo de treino
-- ============================================================

-- true = o aluno apertou "Iniciar sessão". Antes disso a sessão não existe (ou, nas antigas, só foi aberta).
alter table public.sessoes add column contagem_iniciada boolean not null default false;

-- Sessões já finalizadas e sessões em andamento com alguma série anotada: o aluno estava treinando.
update public.sessoes s set contagem_iniciada = true
where s.status = 'finalizada'
   or exists (select 1 from public.sessao_exercicios e join public.sessao_series ss on ss.sessao_exercicio_id = e.id
              where e.sessao_id = s.id and ss.salvo_em is not null)
   or s.observacoes_gerais is not null;

-- Prévia do treino (o que o aluno vai fazer), no mesmo formato da sessão, sem criar nada no banco.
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
        'imagem_path', ex.imagem_path,
        'video_path', ex.video_path,
        'video_url', ex.video_url,
        'repeticoes', te.repeticoes,
        'instrucoes', te.instrucoes,
        'observacoes_profissional', te.observacoes,
        'observacoes_aluno', null,
        'series', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', sp.id,
            'ordem', sp.ordem,
            'nome', sp.nome,
            'identificacao', sp.identificacao,
            'repeticoes_planejadas', sp.repeticoes,
            'observacoes_planejadas', sp.observacoes,
            'carga', null, 'repeticoes', null, 'pse', null, 'salvo_em', null
          ) order by sp.ordem, sp.id)
          from public.series_planejadas sp where sp.treino_exercicio_id = te.id), '[]'::jsonb)
      ) order by te.ordem, te.id)
      from public.treino_exercicios te join public.exercicios ex on ex.id = te.exercicio_id
      where te.treino_id = t.id), '[]'::jsonb)
  )
  from public.treinos t
  join public.fichas f on f.id = t.ficha_id
  join public.alunos a on a.id = f.aluno_id
  where t.id = p_treino_id;
$$;

-- Abrir o treino: se já foi iniciado, devolve a sessão em andamento; senão, só a prévia (sem cronômetro).
create or replace function public.aluno_ver_treino(p_token text, p_treino_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  a public.alunos;
  v_sessao uuid;
begin
  a := public._aluno_do_token(p_token);
  if not exists (select 1 from public.treinos tr join public.fichas f on f.id = tr.ficha_id
                 where tr.id = p_treino_id and f.aluno_id = a.id and f.ativa) then
    raise exception 'treino_nao_encontrado' using errcode = 'P0001';
  end if;

  select s.id into v_sessao from public.sessoes s
  where s.aluno_id = a.id and s.treino_id = p_treino_id and s.status = 'em_andamento' and s.contagem_iniciada;

  if v_sessao is not null then
    return public._sessao_json(v_sessao) || public._config_json();
  end if;
  return public._treino_previa_json(p_treino_id) || public._config_json();
end;
$$;

-- "Iniciar sessão": cria a sessão (cópia congelada da ficha) e começa a contar a partir de agora.
-- Se havia uma sessão antiga só aberta (nunca iniciada), reaproveita e zera o relógio dela.
create or replace function public.aluno_iniciar_treino(p_token text, p_treino_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.alunos;
  v_sessao uuid;
  v_iniciada boolean;
begin
  a := public._aluno_do_token(p_token);

  select s.id, s.contagem_iniciada into v_sessao, v_iniciada from public.sessoes s
  where s.aluno_id = a.id and s.treino_id = p_treino_id and s.status = 'em_andamento';

  if v_sessao is null then
    -- Cria a sessão com a cópia da ficha (valida que o treino é do aluno e da ficha ativa)
    v_sessao := (public.aluno_abrir_treino(p_token, p_treino_id)->>'id')::uuid;
    v_iniciada := false;
  end if;

  if not v_iniciada then
    update public.sessoes set contagem_iniciada = true, iniciada_em = now() where id = v_sessao;
  end if;

  return public._sessao_json(v_sessao) || public._config_json();
end;
$$;

-- Finalizar: se o aluno esqueceu de apertar "Finalizar" e só fez isso muito depois
-- (mais de 45 min sem anotar nada), o fim conta a partir da última anotação, não de agora.
create or replace function public.aluno_finalizar(p_token text, p_sessao_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.alunos;
  v_ultima timestamptz;
begin
  a := public._aluno_do_token(p_token);
  select s.atualizado_em into v_ultima from public.sessoes s where s.id = p_sessao_id and s.aluno_id = a.id;
  if not found then
    raise exception 'sessao_nao_encontrada' using errcode = 'P0001';
  end if;
  update public.sessoes
     set status = 'finalizada',
         contagem_iniciada = true,
         finalizada_em = coalesce(finalizada_em,
           case when now() - v_ultima > interval '45 minutes' then greatest(v_ultima, iniciada_em) else now() end)
   where id = p_sessao_id and aluno_id = a.id;
  return public._sessao_json(p_sessao_id)
    || public._config_json();
end;
$$;

-- Tela inicial: "Em andamento" só para treinos que o aluno realmente iniciou.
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
    'senha_definida', a.senha_definida_em is not null,
    'whatsapp', public._config_json()->>'whatsapp',
    'treinos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'nome', t.nome,
        'capa_path', t.capa_path,
        'dias_semana', t.dias_semana,
        'n_exercicios', (select count(*) from public.treino_exercicios te where te.treino_id = t.id),
        'sessao_em_andamento', (select s.id from public.sessoes s
           where s.aluno_id = a.id and s.treino_id = t.id and s.status = 'em_andamento' and s.contagem_iniciada limit 1)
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

revoke execute on function public._treino_previa_json(uuid) from public, anon, authenticated;
grant execute on function public.aluno_ver_treino(text, uuid) to anon, authenticated;
grant execute on function public.aluno_iniciar_treino(text, uuid) to anon, authenticated;
grant execute on function public.aluno_finalizar(text, uuid) to anon, authenticated;
grant execute on function public.aluno_inicio(text) to anon, authenticated;

-- ============================================================
-- (2) Conta Dev (papel 'tecnico' no banco; na tela aparece como "Dev")
-- Toda função abaixo confere o papel NO BANCO (is_tecnico). A tela só esconde/mostra.
-- ============================================================

-- Registro de erros do aplicativo (para o diagnóstico diário do Dev)
create table public.registro_erros (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  origem text not null,           -- "aluno", "painel", "servidor"...
  mensagem text not null,
  detalhe text,
  caminho text
);
create index registro_erros_data on public.registro_erros (criado_em desc);
alter table public.registro_erros enable row level security;
create policy "dev lê erros" on public.registro_erros for select to authenticated using ((select public.is_tecnico()));
revoke all on public.registro_erros from anon;

-- Qualquer tela pode registrar um erro (inclusive a do aluno). Textos cortados, no máximo
-- 120 registros a cada 10 minutos e só os 2.000 mais recentes ficam guardados.
create or replace function public.registrar_erro(p_origem text, p_mensagem text, p_detalhe text default null, p_caminho text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.registro_erros where criado_em > now() - interval '10 minutes') >= 120 then
    return;
  end if;
  insert into public.registro_erros (origem, mensagem, detalhe, caminho)
  values (left(coalesce(nullif(trim(p_origem), ''), 'desconhecida'), 40),
          left(coalesce(nullif(trim(p_mensagem), ''), '(sem mensagem)'), 500),
          left(p_detalhe, 4000),
          left(p_caminho, 300));
  delete from public.registro_erros where id <= (select max(id) - 2000 from public.registro_erros);
end;
$$;

create or replace function public.dev_limpar_erros()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_tecnico() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  delete from public.registro_erros where true;
end;
$$;

-- Painel técnico: números gerais, uso do plano gratuito e sinais de problema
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
        where f.ativa and a.status = 'ativo'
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

-- Todos os alunos com a situação de cada um (para a aba Dev)
create or replace function public.dev_alunos()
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
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id,
      'nome', a.nome,
      'email', a.email,
      'status', a.status,
      'token', a.token,
      'senha', a.senha_definida_em is not null,
      'ficha', (select f.nome from public.fichas f where f.aluno_id = a.id and f.ativa limit 1),
      'n_treinos', (select count(*) from public.treinos t join public.fichas f on f.id = t.ficha_id where f.aluno_id = a.id and f.ativa),
      'n_sessoes', (select count(*) from public.sessoes s where s.aluno_id = a.id and s.status = 'finalizada'),
      'ultima_sessao', (select max(s.finalizada_em) from public.sessoes s where s.aluno_id = a.id and s.status = 'finalizada'),
      'em_andamento', exists (select 1 from public.sessoes s where s.aluno_id = a.id and s.status = 'em_andamento' and s.contagem_iniciada)
    ) order by (a.status = 'ativo') desc, a.nome)
    from public.alunos a
  ), '[]'::jsonb);
end;
$$;

-- Criar professor direto pelo aplicativo (sem abrir o Supabase).
-- A conta nasce confirmada e já liberada como professor; ele troca a senha em Configurações.
create or replace function public.dev_criar_professor(p_email text, p_senha text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
  v_id uuid := gen_random_uuid();
begin
  if not public.is_tecnico() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'email_invalido' using errcode = 'P0001';
  end if;
  if length(coalesce(p_senha, '')) < 8 or length(p_senha) > 72 then
    raise exception 'senha_curta' using errcode = 'P0001';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'email_ja_existe' using errcode = 'P0001';
  end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_senha, extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}'::jsonb, '{}'::jsonb, now(), now(),
    '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
    'email', now(), now(), now());

  insert into public.admins (user_id, papel) values (v_id, 'professor') on conflict (user_id) do nothing;
  return v_id;
end;
$$;

revoke execute on function public.registrar_erro(text, text, text, text) from public;
grant execute on function public.registrar_erro(text, text, text, text) to anon, authenticated;
revoke execute on function public.dev_limpar_erros() from public, anon;
revoke execute on function public.dev_diagnostico() from public, anon;
revoke execute on function public.dev_alunos() from public, anon;
revoke execute on function public.dev_criar_professor(text, text) from public, anon;
grant execute on function public.dev_limpar_erros() to authenticated;
grant execute on function public.dev_diagnostico() to authenticated;
grant execute on function public.dev_alunos() to authenticated;
grant execute on function public.dev_criar_professor(text, text) to authenticated;
