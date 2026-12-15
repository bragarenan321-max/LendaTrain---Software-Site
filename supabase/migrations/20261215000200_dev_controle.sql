-- LENDATRAIN — Área Dev: histórico de alterações, segurança, ações rápidas e resumo do dia.
-- Todas as funções conferem o papel Dev no banco (is_tecnico).

-- ============================================================
-- Histórico de alterações (quem mudou o quê, e quando)
-- ============================================================
create table public.auditoria (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  user_id uuid,
  quem text,                      -- e-mail da conta do painel, ou "aluno/sistema"
  tabela text not null,
  acao text not null check (acao in ('criou', 'alterou', 'excluiu')),
  registro_id text,
  nome text,                      -- nome do aluno, treino, exercício... para leitura rápida
  campos text[]                   -- colunas alteradas (em "alterou")
);
create index auditoria_data on public.auditoria (criado_em desc);
alter table public.auditoria enable row level security;
create policy "dev lê auditoria" on public.auditoria for select to authenticated using ((select public.is_tecnico()));
revoke all on public.auditoria from anon;
revoke insert, update, delete on public.auditoria from authenticated;

create or replace function public._auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_novo jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_velho jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_reg jsonb := coalesce(v_novo, v_velho);
  v_campos text[];
  v_uid uuid := auth.uid();
begin
  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into v_campos
    from jsonb_object_keys(v_novo) k
    where v_novo->k is distinct from v_velho->k
      and k not in ('atualizado_em', 'ordem', 'token', 'codigo');
    if v_campos is null then
      return null;   -- só mudou ordem/data: não registra
    end if;
  end if;
  insert into public.auditoria (user_id, quem, tabela, acao, registro_id, nome, campos)
  values (v_uid,
    coalesce((select u.email from auth.users u where u.id = v_uid), 'aluno/sistema'),
    tg_table_name,
    case tg_op when 'INSERT' then 'criou' when 'UPDATE' then 'alterou' else 'excluiu' end,
    coalesce(v_reg->>'id', v_reg->>'user_id'),
    left(coalesce(v_reg->>'nome', v_reg->>'treino_nome', v_reg->>'papel'), 120),
    v_campos);
  delete from public.auditoria where id <= (select max(id) - 5000 from public.auditoria);
  return null;
end;
$$;
revoke execute on function public._auditar() from public, anon, authenticated;

create trigger auditar after insert or update or delete on public.alunos for each row execute function public._auditar();
create trigger auditar after insert or update or delete on public.fichas for each row execute function public._auditar();
create trigger auditar after insert or update or delete on public.treinos for each row execute function public._auditar();
create trigger auditar after insert or update or delete on public.exercicios for each row execute function public._auditar();
create trigger auditar after insert or update or delete on public.admins for each row execute function public._auditar();
create trigger auditar after update on public.configuracoes for each row execute function public._auditar();
create trigger auditar after delete on public.sessoes for each row execute function public._auditar();

-- ============================================================
-- Segurança (visão do Dev)
-- ============================================================
create or replace function public.dev_seguranca()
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
    'contas', coalesce((select jsonb_agg(jsonb_build_object(
        'email', u.email, 'papel', a.papel, 'criado_em', u.created_at, 'ultimo_acesso', u.last_sign_in_at
      ) order by u.last_sign_in_at desc nulls last)
      from auth.users u left join public.admins a on a.user_id = u.id), '[]'::jsonb),
    'contas_novas_30d', (select count(*) from auth.users u where u.created_at > now() - interval '30 days'),
    'mudancas_de_acesso', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('quando', au.criado_em, 'quem', au.quem, 'acao', au.acao, 'papel', au.nome,
               'conta', (select u.email from auth.users u where u.id::text = au.registro_id)) as x
        from public.auditoria au where au.tabela = 'admins' order by au.criado_em desc limit 30) q), '[]'::jsonb),
    'alunos_bloqueados_agora', coalesce((select jsonb_agg(jsonb_build_object('email', t.email, 'falhas', t.falhas, 'ate', t.bloqueado_ate))
        from public.aluno_tentativas t where t.bloqueado_ate > now()), '[]'::jsonb),
    'alunos_com_erros_de_login', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('email', t.email, 'falhas', t.falhas, 'bloqueado_ate', t.bloqueado_ate) as x
        from public.aluno_tentativas t where t.falhas > 0 order by t.falhas desc limit 30) q), '[]'::jsonb),
    'emails_desconhecidos_tentando', (select count(*) from public.aluno_tentativas t
        where t.falhas > 0 and not exists (select 1 from public.alunos a where a.email = t.email)),
    'sessoes_excluidas_30d', (select count(*) from public.auditoria au where au.tabela = 'sessoes' and au.acao = 'excluiu' and au.criado_em > now() - interval '30 days'),
    'erros_7d', (select count(*) from public.registro_erros e where e.criado_em > now() - interval '7 days')
  );
end;
$$;

-- ============================================================
-- Ações rápidas
-- ============================================================
alter table public.sessoes add column if not exists iniciada_em_original timestamptz;
alter table public.sessoes add column if not exists finalizada_em_original timestamptz;

-- Encerra um treino que o aluno esqueceu aberto: o fim é a última anotação (ou o início, se não anotou nada).
create or replace function public.dev_encerrar_sessao(p_sessao_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_tecnico() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  update public.sessoes s
     set status = 'finalizada', contagem_iniciada = true,
         finalizada_em = greatest(s.iniciada_em, coalesce((
           select max(ss.salvo_em) + interval '5 minutes' from public.sessao_exercicios e
           join public.sessao_series ss on ss.sessao_exercicio_id = e.id where e.sessao_id = s.id), s.iniciada_em))
   where s.id = p_sessao_id and s.status = 'em_andamento';
  if not found then
    raise exception 'sessao_nao_encontrada' using errcode = 'P0001';
  end if;
end;
$$;

-- Corrige a duração de um treino que contou tempo demais (guarda os horários originais).
create or replace function public.dev_corrigir_duracao(p_sessao_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_primeira timestamptz; v_ultima timestamptz;
begin
  if not public.is_tecnico() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  select min(ss.salvo_em), max(ss.salvo_em) into v_primeira, v_ultima
  from public.sessao_exercicios e join public.sessao_series ss on ss.sessao_exercicio_id = e.id
  where e.sessao_id = p_sessao_id and ss.salvo_em is not null;
  if v_primeira is null then
    raise exception 'sem_anotacoes' using errcode = 'P0001';
  end if;
  update public.sessoes s
     set iniciada_em_original = coalesce(s.iniciada_em_original, s.iniciada_em),
         finalizada_em_original = coalesce(s.finalizada_em_original, s.finalizada_em),
         iniciada_em = greatest(s.iniciada_em, v_primeira - interval '5 minutes'),
         finalizada_em = least(s.finalizada_em, v_ultima + interval '15 minutes')
   where s.id = p_sessao_id and s.status = 'finalizada';
end;
$$;

-- ============================================================
-- Resumo do dia (horário de Brasília)
-- ============================================================
create or replace function public.dev_resumo_dia()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_ini timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  if not public.is_tecnico() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'treinos', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'aluno', s.aluno_nome, 'treino', s.treino_nome,
        'minutos', round(extract(epoch from s.finalizada_em - s.iniciada_em) / 60), 'quando', s.finalizada_em) order by s.finalizada_em desc)
      from public.sessoes s where s.status = 'finalizada' and s.finalizada_em >= v_ini), '[]'::jsonb),
    'em_andamento', (select count(*) from public.sessoes s where s.status = 'em_andamento' and s.contagem_iniciada),
    'alunos_distintos', (select count(distinct s.aluno_id) from public.sessoes s where s.status = 'finalizada' and s.finalizada_em >= v_ini),
    'feedbacks_novos', (select count(*) from public.feedbacks f where f.criado_em >= v_ini),
    'erros', (select count(*) from public.registro_erros e where e.criado_em >= v_ini),
    'alteracoes', (select count(*) from public.auditoria a where a.criado_em >= v_ini),
    'acessos_painel', (select count(*) from auth.users u where u.last_sign_in_at >= v_ini)
  );
end;
$$;

revoke execute on function public.dev_seguranca() from public, anon;
revoke execute on function public.dev_encerrar_sessao(uuid) from public, anon;
revoke execute on function public.dev_corrigir_duracao(uuid) from public, anon;
revoke execute on function public.dev_resumo_dia() from public, anon;
grant execute on function public.dev_seguranca() to authenticated;
grant execute on function public.dev_encerrar_sessao(uuid) to authenticated;
grant execute on function public.dev_corrigir_duracao(uuid) to authenticated;
grant execute on function public.dev_resumo_dia() to authenticated;
