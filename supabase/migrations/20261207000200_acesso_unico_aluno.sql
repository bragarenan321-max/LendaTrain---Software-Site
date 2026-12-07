-- LENDATRAIN — link único para todos os alunos (/aluno): entrada com e-mail + código de 6 dígitos.
-- O código fica visível só para o administrador (RLS), para ele poder reenviar a qualquer momento.
-- Após entrar, o celular guarda o acesso; trocar o código desconecta os aparelhos do aluno.

create or replace function public.gerar_codigo()
returns text
language sql
volatile
set search_path = ''
as $$
  select lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
$$;

alter table public.alunos add column codigo text not null default public.gerar_codigo()
  check (codigo ~ '^[0-9]{6}$');

-- Um e-mail identifica um único aluno (ignorando maiúsculas e espaços)
update public.alunos set email = nullif(lower(trim(email)), '')
  where email is distinct from nullif(lower(trim(email)), '');
alter table public.alunos add constraint alunos_email_formato check (email is null or email = lower(trim(email)));
create unique index alunos_email_unico on public.alunos (email) where email is not null;

-- Proteção contra tentativa e erro: 5 erros seguidos bloqueiam o e-mail por 15 minutos
create table public.aluno_tentativas (
  email text primary key,
  falhas integer not null default 0,
  bloqueado_ate timestamptz
);
-- RLS ligado e sem regras: ninguém lê ou altera pela API (só a função aluno_entrar).
alter table public.aluno_tentativas enable row level security;

create or replace function public.aluno_entrar(p_email text, p_codigo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_codigo text := regexp_replace(coalesce(p_codigo, ''), '\D', '', 'g');
  t public.aluno_tentativas;
  a public.alunos;
begin
  if v_email = '' or length(v_email) > 254 or v_codigo = '' then
    return jsonb_build_object('erro', 'dados_invalidos');
  end if;

  select * into t from public.aluno_tentativas where email = v_email;
  if t.bloqueado_ate is not null and t.bloqueado_ate > now() then
    return jsonb_build_object('erro', 'bloqueado', 'ate', t.bloqueado_ate);
  end if;

  select * into a from public.alunos where email = v_email and status <> 'arquivado';
  if not found or a.codigo <> v_codigo then
    insert into public.aluno_tentativas as x (email, falhas) values (v_email, 1)
    on conflict (email) do update set
      falhas = case when x.bloqueado_ate is not null and x.bloqueado_ate <= now() then 1 else x.falhas + 1 end,
      bloqueado_ate = case
        when (case when x.bloqueado_ate is not null and x.bloqueado_ate <= now() then 1 else x.falhas + 1 end) >= 5
        then now() + interval '15 minutes' else null end;
    return jsonb_build_object('erro', 'credenciais');
  end if;

  delete from public.aluno_tentativas where email = v_email;
  if a.status <> 'ativo' then
    return jsonb_build_object('erro', 'aluno_inativo');
  end if;
  return jsonb_build_object('token', a.token);
end;
$$;

-- "Gerar novo acesso": troca o código e desconecta os aparelhos (novo token interno)
create or replace function public.gerar_novo_link(p_aluno_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare v_token text;
begin
  perform public._exigir_admin();
  update public.alunos set token = public.gerar_token(), codigo = public.gerar_codigo()
  where id = p_aluno_id returning token into v_token;
  if v_token is null then
    raise exception 'aluno_nao_encontrado' using errcode = 'P0001';
  end if;
  return v_token;
end;
$$;

grant execute on function public.aluno_entrar(text, text) to anon, authenticated;
grant execute on function public.gerar_codigo() to authenticated;
