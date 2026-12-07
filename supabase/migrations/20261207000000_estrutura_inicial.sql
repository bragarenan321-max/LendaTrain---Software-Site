-- LENDATRAIN — estrutura inicial do banco de dados
-- Prescrição (fichas, treinos, exercícios, séries) separada do registro (sessões).
-- Sessões guardam uma cópia "congelada" da ficha: editar a ficha nunca altera o histórico.

-- ============================================================
-- Administradores
-- ============================================================
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

-- O primeiro usuário criado no Supabase Auth vira administrador automaticamente.
-- Depois disso, novos usuários NÃO ganham acesso (e o cadastro público deve ficar desligado).
create or replace function public.primeiro_usuario_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.admins) then
    insert into public.admins (user_id) values (new.id);
  end if;
  return new;
end;
$$;

create trigger primeiro_usuario_admin
  after insert on auth.users
  for each row execute function public.primeiro_usuario_admin();

-- ============================================================
-- Utilitários
-- ============================================================
create or replace function public.gerar_token()
returns text
language sql
volatile
set search_path = ''
as $$
  -- 24 caracteres base62 (~142 bits): impossível de adivinhar.
  select string_agg(
    substr('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', (get_byte(b, i) % 62) + 1, 1),
    '' order by i)
  from (select extensions.gen_random_bytes(24) as b) s, generate_series(0, 23) as i;
$$;

create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- ============================================================
-- Configurações gerais (uma única linha)
-- ============================================================
create table public.configuracoes (
  id boolean primary key default true check (id),
  nome_profissional text,
  whatsapp text,
  atualizado_em timestamptz not null default now()
);
insert into public.configuracoes (id) values (true);

-- ============================================================
-- Escala PSE LENDATRAIN
-- ============================================================
create table public.escala_pse (
  valor smallint primary key check (valor between 0 and 10),
  rotulo text
);
insert into public.escala_pse (valor, rotulo) values
  (0, 'Extremamente fácil'), (1, null), (2, 'Fácil'), (3, null),
  (4, 'Relativamente fácil'), (5, null), (6, 'Relativamente difícil'), (7, null),
  (8, 'Difícil'), (9, null), (10, 'Extremamente difícil');

-- ============================================================
-- Cadastro
-- ============================================================
create type public.aluno_status as enum ('ativo', 'suspenso', 'arquivado');

create table public.alunos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) > 0),
  email text,
  identificacao text,
  observacoes text,
  status public.aluno_status not null default 'ativo',
  token text not null unique default public.gerar_token(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create trigger alunos_atualizado before update on public.alunos
  for each row execute function public.tocar_atualizado_em();

-- ============================================================
-- Biblioteca de exercícios
-- ============================================================
create table public.exercicios (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) > 0),
  descricao text,
  imagem_path text,          -- arquivo no Storage (bucket "midia")
  video_path text,           -- vídeo enviado ao Storage
  video_url text,            -- ou link externo (YouTube, Vimeo, etc.)
  arquivado boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create trigger exercicios_atualizado before update on public.exercicios
  for each row execute function public.tocar_atualizado_em();

-- ============================================================
-- Prescrição
-- ============================================================
create table public.fichas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  ativa boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index fichas_uma_ativa_por_aluno on public.fichas (aluno_id) where ativa;
create index fichas_aluno on public.fichas (aluno_id);
create trigger fichas_atualizado before update on public.fichas
  for each row execute function public.tocar_atualizado_em();

create table public.treinos (
  id uuid primary key default gen_random_uuid(),
  ficha_id uuid not null references public.fichas (id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  capa_path text,
  ordem integer not null default 0,
  dias_semana smallint[] not null default '{}'
    check (dias_semana <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index treinos_ficha on public.treinos (ficha_id, ordem);
create trigger treinos_atualizado before update on public.treinos
  for each row execute function public.tocar_atualizado_em();

create table public.treino_exercicios (
  id uuid primary key default gen_random_uuid(),
  treino_id uuid not null references public.treinos (id) on delete cascade,
  exercicio_id uuid not null references public.exercicios (id) on delete restrict,
  ordem integer not null default 0,
  repeticoes text,             -- faixa planejada, ex.: "6–8"
  instrucoes text,             -- descrição / instruções complementares
  observacoes text             -- observações específicas do profissional
);
create index treino_exercicios_treino on public.treino_exercicios (treino_id, ordem);
create index treino_exercicios_exercicio on public.treino_exercicios (exercicio_id);

create table public.series_planejadas (
  id uuid primary key default gen_random_uuid(),
  treino_exercicio_id uuid not null references public.treino_exercicios (id) on delete cascade,
  ordem integer not null default 0,
  nome text not null default '',      -- nome livre: "Preparo", "Top set", "Back-off"...
  identificacao text,                 -- número ou identificação: "1", "A", "2B"...
  repeticoes text,                    -- faixa planejada da série
  observacoes text
);
create index series_planejadas_te on public.series_planejadas (treino_exercicio_id, ordem);

-- ============================================================
-- Registro (sessões realizadas) — cópia congelada da ficha
-- ============================================================
create type public.sessao_status as enum ('em_andamento', 'finalizada');

create table public.sessoes (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  treino_id uuid references public.treinos (id) on delete set null,
  aluno_nome text not null,
  ficha_nome text,
  treino_nome text not null,
  status public.sessao_status not null default 'em_andamento',
  iniciada_em timestamptz not null default now(),
  finalizada_em timestamptz,
  observacoes_gerais text,
  atualizado_em timestamptz not null default now()
);
create index sessoes_aluno on public.sessoes (aluno_id, iniciada_em desc);
create index sessoes_status on public.sessoes (status, finalizada_em desc);
create unique index sessoes_uma_em_andamento on public.sessoes (aluno_id, treino_id)
  where status = 'em_andamento';
create trigger sessoes_atualizado before update on public.sessoes
  for each row execute function public.tocar_atualizado_em();

create table public.sessao_exercicios (
  id uuid primary key default gen_random_uuid(),
  sessao_id uuid not null references public.sessoes (id) on delete cascade,
  origem_id uuid,                     -- treino_exercicios.id de origem (sem FK de propósito)
  ordem integer not null default 0,
  nome text not null,
  descricao text,
  imagem_path text,
  video_path text,
  video_url text,
  repeticoes text,
  instrucoes text,
  observacoes_profissional text,
  observacoes_aluno text
);
create index sessao_exercicios_sessao on public.sessao_exercicios (sessao_id, ordem);

create table public.sessao_series (
  id uuid primary key default gen_random_uuid(),
  sessao_exercicio_id uuid not null references public.sessao_exercicios (id) on delete cascade,
  ordem integer not null default 0,
  nome text not null default '',
  identificacao text,
  repeticoes_planejadas text,
  observacoes_planejadas text,
  carga numeric(6, 2) check (carga >= 0 and carga <= 2000),
  repeticoes integer check (repeticoes >= 0 and repeticoes <= 1000),
  pse smallint check (pse between 0 and 10),
  salvo_em timestamptz
);
create index sessao_series_se on public.sessao_series (sessao_exercicio_id, ordem);

-- ============================================================
-- Segurança: RLS. Somente administradores leem/escrevem pelas tabelas.
-- O aluno nunca acessa as tabelas: usa apenas as funções aluno_* abaixo,
-- que exigem o código secreto do link.
-- ============================================================
alter table public.admins enable row level security;
alter table public.configuracoes enable row level security;
alter table public.escala_pse enable row level security;
alter table public.alunos enable row level security;
alter table public.exercicios enable row level security;
alter table public.fichas enable row level security;
alter table public.treinos enable row level security;
alter table public.treino_exercicios enable row level security;
alter table public.series_planejadas enable row level security;
alter table public.sessoes enable row level security;
alter table public.sessao_exercicios enable row level security;
alter table public.sessao_series enable row level security;

create policy "admin lê admins" on public.admins for select to authenticated using ((select public.is_admin()));
create policy "todos leem a escala" on public.escala_pse for select to anon, authenticated using (true);

do $$
declare t text;
begin
  foreach t in array array['configuracoes', 'alunos', 'exercicios', 'fichas', 'treinos',
    'treino_exercicios', 'series_planejadas', 'sessoes', 'sessao_exercicios', 'sessao_series']
  loop
    execute format(
      'create policy "admin total" on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',
      t);
  end loop;
end;
$$;

-- Nada para o papel anônimo nas tabelas.
revoke all on all tables in schema public from anon;
grant select on public.escala_pse to anon;

-- ============================================================
-- Storage: imagens e vídeos de demonstração e capas
-- Bucket público para leitura (entrega rápida via CDN, caminhos aleatórios).
-- Não guarda dados pessoais de alunos. Só o administrador envia/apaga.
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('midia', 'midia', true, 52428800,
  array['image/webp', 'image/jpeg', 'image/png', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do nothing;

create policy "admin envia midia" on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and (select public.is_admin()));
create policy "admin atualiza midia" on storage.objects for update to authenticated
  using (bucket_id = 'midia' and (select public.is_admin()));
create policy "admin apaga midia" on storage.objects for delete to authenticated
  using (bucket_id = 'midia' and (select public.is_admin()));
create policy "admin lista midia" on storage.objects for select to authenticated
  using (bucket_id = 'midia' and (select public.is_admin()));
