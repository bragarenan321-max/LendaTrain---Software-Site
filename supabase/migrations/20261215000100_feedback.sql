-- LENDATRAIN — Feedback de alunos e professores, lido só pela conta Dev.
-- (Por enquanto só dentro do app; e-mail pode entrar depois.)

create table public.feedbacks (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  origem text not null check (origem in ('aluno', 'professor', 'dev')),
  tipo text not null check (tipo in ('problema', 'sugestao', 'elogio')),
  mensagem text not null check (length(trim(mensagem)) between 1 and 2000),
  autor_nome text,
  autor_email text,
  aluno_id uuid references public.alunos (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  caminho text,
  aparelho text,
  status text not null default 'novo' check (status in ('novo', 'visto', 'resolvido')),
  atualizado_em timestamptz not null default now()
);
create index feedbacks_data on public.feedbacks (criado_em desc);
create index feedbacks_status on public.feedbacks (status) where status = 'novo';
create trigger feedbacks_atualizado before update on public.feedbacks
  for each row execute function public.tocar_atualizado_em();

-- Só o Dev lê. Ninguém grava direto na tabela: só pelas funções abaixo.
alter table public.feedbacks enable row level security;
create policy "dev lê feedbacks" on public.feedbacks for select to authenticated using ((select public.is_tecnico()));
revoke all on public.feedbacks from anon;
revoke insert, update, delete on public.feedbacks from authenticated;

create or replace function public._feedback_validar(p_tipo text, p_mensagem text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_tipo not in ('problema', 'sugestao', 'elogio') then
    raise exception 'tipo_invalido' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(p_mensagem, ''))) = 0 then
    raise exception 'mensagem_vazia' using errcode = 'P0001';
  end if;
end;
$$;

-- Aluno envia (protegido pelo código de acesso). No máximo 10 por dia por aluno.
create or replace function public.aluno_enviar_feedback(p_token text, p_tipo text, p_mensagem text, p_caminho text default null, p_aparelho text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare a public.alunos;
begin
  a := public._aluno_do_token(p_token);
  perform public._feedback_validar(p_tipo, p_mensagem);
  if (select count(*) from public.feedbacks f where f.aluno_id = a.id and f.criado_em > now() - interval '1 day') >= 10 then
    raise exception 'limite_feedback' using errcode = 'P0001';
  end if;
  insert into public.feedbacks (origem, tipo, mensagem, autor_nome, autor_email, aluno_id, caminho, aparelho)
  values ('aluno', p_tipo, left(trim(p_mensagem), 2000), a.nome, a.email, a.id, left(p_caminho, 300), left(p_aparelho, 300));
  return jsonb_build_object('ok', true);
end;
$$;

-- Professor (ou Dev) envia pelo painel. No máximo 30 por dia por conta.
create or replace function public.enviar_feedback(p_tipo text, p_mensagem text, p_caminho text default null, p_aparelho text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_papel text;
begin
  select ad.papel into v_papel from public.admins ad where ad.user_id = (select auth.uid());
  if v_papel is null then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  perform public._feedback_validar(p_tipo, p_mensagem);
  if (select count(*) from public.feedbacks f where f.user_id = (select auth.uid()) and f.criado_em > now() - interval '1 day') >= 30 then
    raise exception 'limite_feedback' using errcode = 'P0001';
  end if;
  insert into public.feedbacks (origem, tipo, mensagem, autor_email, user_id, caminho, aparelho)
  values (case when v_papel = 'tecnico' then 'dev' else 'professor' end, p_tipo, left(trim(p_mensagem), 2000),
          (select u.email from auth.users u where u.id = (select auth.uid())), (select auth.uid()),
          left(p_caminho, 300), left(p_aparelho, 300));
  return jsonb_build_object('ok', true);
end;
$$;

-- Dev marca como visto / resolvido / novo
create or replace function public.dev_feedback_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_tecnico() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  if p_status not in ('novo', 'visto', 'resolvido') then
    raise exception 'status_invalido' using errcode = 'P0001';
  end if;
  update public.feedbacks set status = p_status where id = p_id;
end;
$$;

revoke execute on function public._feedback_validar(text, text) from public, anon, authenticated;
revoke execute on function public.aluno_enviar_feedback(text, text, text, text, text) from public;
revoke execute on function public.enviar_feedback(text, text, text, text) from public, anon;
revoke execute on function public.dev_feedback_status(uuid, text) from public, anon;
grant execute on function public.aluno_enviar_feedback(text, text, text, text, text) to anon, authenticated;
grant execute on function public.enviar_feedback(text, text, text, text) to authenticated;
grant execute on function public.dev_feedback_status(uuid, text) to authenticated;
