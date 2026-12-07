-- LENDATRAIN — dois papéis no painel:
--   tecnico   = administrador técnico (Renan): tudo + página "Equipe" para liberar/remover professores
--   professor = usa o painel de treinos (alunos, fichas, biblioteca, histórico, configurações)
-- Ninguém cria conta sozinho (cadastro público desligado). Uma conta nova só entra no painel
-- depois que o administrador técnico a libera na página "Equipe".

alter table public.admins add column papel text not null default 'professor'
  check (papel in ('tecnico', 'professor'));

-- Quem já era administrador (o primeiro usuário) vira o administrador técnico
update public.admins set papel = 'tecnico' where papel <> 'tecnico';

create or replace function public.primeiro_usuario_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.admins) then
    insert into public.admins (user_id, papel) values (new.id, 'tecnico');
  end if;
  return new;
end;
$$;

create or replace function public.is_tecnico()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()) and a.papel = 'tecnico');
$$;

create or replace function public.meu_papel()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select a.papel from public.admins a where a.user_id = (select auth.uid());
$$;

-- Lista as contas do Auth com o papel de cada uma (só o administrador técnico)
create or replace function public.equipe_listar()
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
      'id', u.id,
      'email', u.email,
      'criado_em', u.created_at,
      'ultimo_acesso', u.last_sign_in_at,
      'papel', a.papel,
      'eu', u.id = (select auth.uid())
    ) order by (a.papel = 'tecnico') desc nulls last, (a.papel is null) desc, u.created_at)
    from auth.users u left join public.admins a on a.user_id = u.id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.equipe_liberar_professor(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_tecnico() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'usuario_nao_encontrado' using errcode = 'P0001';
  end if;
  insert into public.admins (user_id, papel) values (p_user_id, 'professor')
  on conflict (user_id) do nothing;
end;
$$;

create or replace function public.equipe_remover_professor(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_tecnico() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  delete from public.admins where user_id = p_user_id and papel = 'professor';
end;
$$;

grant execute on function public.is_tecnico() to authenticated;
grant execute on function public.meu_papel() to authenticated;
grant execute on function public.equipe_listar() to authenticated;
grant execute on function public.equipe_liberar_professor(uuid) to authenticated;
grant execute on function public.equipe_remover_professor(uuid) to authenticated;
