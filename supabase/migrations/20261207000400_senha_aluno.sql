-- LENDATRAIN — senha própria do aluno.
-- Primeiro acesso: e-mail + código de 6 números (enviado pelo treinador).
-- Depois, o aluno cria uma senha. A partir daí o código deixa de valer e ele entra com e-mail + senha.
-- Trocar a senha desconecta os outros aparelhos (novo token interno).
-- Esqueceu a senha? Só o administrador técnico redefine o acesso (gera um código novo).
-- Não há recuperação por e-mail.

-- Data em que o aluno criou a senha (visível ao painel; o hash fica em tabela separada).
alter table public.alunos add column senha_definida_em timestamptz;

-- Hash da senha (bcrypt). RLS ligado e sem regras: ninguém lê pela API, nem o administrador.
create table public.aluno_senhas (
  aluno_id uuid primary key references public.alunos (id) on delete cascade,
  hash text not null
);
alter table public.aluno_senhas enable row level security;

-- Conta uma tentativa errada (5 seguidas bloqueiam por 15 minutos)
create or replace function public._aluno_registrar_falha(p_email text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.aluno_tentativas as x (email, falhas) values (p_email, 1)
  on conflict (email) do update set
    falhas = case when x.bloqueado_ate is not null and x.bloqueado_ate <= now() then 1 else x.falhas + 1 end,
    bloqueado_ate = case
      when (case when x.bloqueado_ate is not null and x.bloqueado_ate <= now() then 1 else x.falhas + 1 end) >= 5
      then now() + interval '15 minutes' else null end;
$$;

-- Entrada do aluno: e-mail + código (antes de criar a senha) ou e-mail + senha (depois).
create or replace function public.aluno_entrar(p_email text, p_codigo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_segredo text := coalesce(p_codigo, '');
  t public.aluno_tentativas;
  a public.alunos;
  v_hash text;
  v_ok boolean := false;
begin
  if v_email = '' or length(v_email) > 254 or trim(v_segredo) = '' or length(v_segredo) > 200 then
    return jsonb_build_object('erro', 'dados_invalidos');
  end if;

  select * into t from public.aluno_tentativas where email = v_email;
  if t.bloqueado_ate is not null and t.bloqueado_ate > now() then
    return jsonb_build_object('erro', 'bloqueado', 'ate', t.bloqueado_ate);
  end if;

  select * into a from public.alunos where email = v_email and status <> 'arquivado';
  if found then
    select s.hash into v_hash from public.aluno_senhas s where s.aluno_id = a.id;
    if v_hash is not null then
      v_ok := extensions.crypt(v_segredo, v_hash) = v_hash;
    else
      v_ok := a.codigo = regexp_replace(v_segredo, '\D', '', 'g');
    end if;
  end if;

  if not v_ok then
    perform public._aluno_registrar_falha(v_email);
    return jsonb_build_object('erro', 'credenciais');
  end if;

  delete from public.aluno_tentativas where email = v_email;
  if a.status <> 'ativo' then
    return jsonb_build_object('erro', 'aluno_inativo');
  end if;
  return jsonb_build_object('token', a.token);
end;
$$;

-- O aluno (pelo aparelho já conectado) cria ou troca a própria senha.
-- Para trocar uma senha existente, precisa informar a senha atual.
-- Devolve um token novo: os outros aparelhos são desconectados.
create or replace function public.aluno_definir_senha(p_token text, p_senha_atual text, p_senha_nova text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  a public.alunos;
  t public.aluno_tentativas;
  v_hash text;
  v_token text;
begin
  a := public._aluno_do_token(p_token);

  if p_senha_nova is null or length(p_senha_nova) < 8 or length(p_senha_nova) > 72 then
    raise exception 'senha_fraca' using errcode = 'P0001';
  end if;
  if p_senha_nova ~ '^[0-9]{6}$' then
    raise exception 'senha_fraca' using errcode = 'P0001';
  end if;

  select s.hash into v_hash from public.aluno_senhas s where s.aluno_id = a.id;
  if v_hash is not null then
    select * into t from public.aluno_tentativas where email = a.email;
    if t.bloqueado_ate is not null and t.bloqueado_ate > now() then
      raise exception 'bloqueado' using errcode = 'P0001';
    end if;
    if p_senha_atual is null or extensions.crypt(p_senha_atual, v_hash) <> v_hash then
      if a.email is not null then
        perform public._aluno_registrar_falha(a.email);
      end if;
      raise exception 'senha_atual_incorreta' using errcode = 'P0001';
    end if;
  end if;

  insert into public.aluno_senhas (aluno_id, hash)
  values (a.id, extensions.crypt(p_senha_nova, extensions.gen_salt('bf', 10)))
  on conflict (aluno_id) do update set hash = excluded.hash;

  update public.alunos
     set senha_definida_em = now(), token = public.gerar_token(), codigo = public.gerar_codigo()
   where id = a.id
  returning token into v_token;

  if a.email is not null then
    delete from public.aluno_tentativas where email = a.email;
  end if;
  return jsonb_build_object('token', v_token);
end;
$$;

-- Tela inicial do aluno: agora informa se ele já criou a senha.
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

-- "Gerar novo código" / "Redefinir acesso":
--   aluno sem senha  → qualquer administrador pode gerar um código novo;
--   aluno com senha  → só o administrador técnico (apaga a senha; o aluno entra com o código novo e cria outra).
-- Em todos os casos os aparelhos do aluno são desconectados.
create or replace function public.gerar_novo_link(p_aluno_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_token text;
  v_tem_senha boolean;
begin
  perform public._exigir_admin();
  select a.senha_definida_em is not null into v_tem_senha from public.alunos a where a.id = p_aluno_id;
  if v_tem_senha is null then
    raise exception 'aluno_nao_encontrado' using errcode = 'P0001';
  end if;
  if v_tem_senha then
    if not public.is_tecnico() then
      raise exception 'acesso_negado' using errcode = '42501';
    end if;
    perform public._aluno_apagar_senha(p_aluno_id);
  end if;
  update public.alunos set token = public.gerar_token(), codigo = public.gerar_codigo(), senha_definida_em = null
  where id = p_aluno_id returning token into v_token;
  return v_token;
end;
$$;

-- Apaga o hash (a tabela não tem regras de RLS; só funções SECURITY DEFINER mexem nela)
create or replace function public._aluno_apagar_senha(p_aluno_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_tecnico() then
    raise exception 'acesso_negado' using errcode = '42501';
  end if;
  delete from public.aluno_senhas where aluno_id = p_aluno_id;
end;
$$;

-- Se o administrador trocar o e-mail do aluno, as tentativas antigas não importam; nada a fazer aqui.

revoke execute on function public._aluno_registrar_falha(text) from public, anon, authenticated;
revoke execute on function public._aluno_apagar_senha(uuid) from public, anon;
grant execute on function public._aluno_apagar_senha(uuid) to authenticated;
grant execute on function public.aluno_definir_senha(text, text, text) to anon, authenticated;
grant execute on function public.aluno_entrar(text, text) to anon, authenticated;
grant execute on function public.aluno_inicio(text) to anon, authenticated;
grant execute on function public.gerar_novo_link(uuid) to authenticated;
