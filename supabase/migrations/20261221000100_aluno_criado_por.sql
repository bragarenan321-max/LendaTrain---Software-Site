-- LENDATRAIN — Quem cadastrou cada aluno (área Dev).
-- Guarda no próprio aluno quem o criou, para sempre (o histórico de alterações só
-- mantém as últimas 5000 linhas). Alunos antigos são preenchidos a partir do histórico,
-- quando ele existir (o histórico começou em 15/12; antes disso fica "não registrado").

alter table public.alunos
  add column if not exists criado_por uuid,
  add column if not exists criado_por_email text;

-- Preenche os alunos que já existem, sem gerar linhas novas no histórico
-- nem mexer na data de "atualizado em".
alter table public.alunos disable trigger auditar;
alter table public.alunos disable trigger alunos_atualizado;
update public.alunos a
   set criado_por = au.user_id,
       criado_por_email = au.quem
  from (
    select distinct on (registro_id) registro_id, user_id, quem
      from public.auditoria
     where tabela = 'alunos' and acao = 'criou'
     order by registro_id, criado_em
  ) au
 where au.registro_id = a.id::text
   and a.criado_por_email is null;
alter table public.alunos enable trigger alunos_atualizado;
alter table public.alunos enable trigger auditar;

-- Ao criar: carimba quem está logado (o site não consegue informar outro nome).
-- Ao alterar: o carimbo nunca muda.
create or replace function public._aluno_criado_por()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.criado_por := auth.uid();
    new.criado_por_email := (select u.email from auth.users u where u.id = auth.uid());
    new.criado_em := now();
  else
    new.criado_por := old.criado_por;
    new.criado_por_email := old.criado_por_email;
    new.criado_em := old.criado_em;
  end if;
  return new;
end;
$$;
revoke execute on function public._aluno_criado_por() from public, anon, authenticated;

drop trigger if exists aluno_criado_por on public.alunos;
create trigger aluno_criado_por before insert or update on public.alunos
  for each row execute function public._aluno_criado_por();

-- Lista do Dev: agora com quem criou, quando, e a última alteração.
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
      'em_andamento', exists (select 1 from public.sessoes s where s.aluno_id = a.id and s.status = 'em_andamento' and s.contagem_iniciada),
      'criado_em', a.criado_em,
      'criado_por', a.criado_por_email,
      'criado_por_papel', (select ad.papel from public.admins ad where ad.user_id = a.criado_por),
      'ultima_alteracao', (
        select jsonb_build_object('quando', au.criado_em, 'quem', au.quem, 'campos', au.campos)
          from public.auditoria au
         where au.tabela = 'alunos' and au.acao = 'alterou' and au.registro_id = a.id::text
         order by au.criado_em desc
         limit 1)
    ) order by (a.status = 'ativo') desc, a.nome)
    from public.alunos a
  ), '[]'::jsonb);
end;
$$;
revoke execute on function public.dev_alunos() from public, anon;
grant execute on function public.dev_alunos() to authenticated;
