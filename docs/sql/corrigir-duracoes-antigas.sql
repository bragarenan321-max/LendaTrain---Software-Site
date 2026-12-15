-- LENDATRAIN — OPCIONAL: corrige a duração dos treinos antigos que contaram tempo demais
-- (antes do botão "Iniciar sessão", o relógio começava quando o aluno só ABRIA o treino).
--
-- O que faz, só nos treinos finalizados com mais de 3 horas:
--   início = 5 minutos antes da primeira série anotada
--   fim    = 15 minutos depois da última série anotada (se o fim registrado for depois disso)
-- Os horários originais ficam guardados nas colunas *_original (dá para desfazer; veja no fim).
-- Treinos sem nenhuma série anotada não são alterados.

alter table public.sessoes add column if not exists iniciada_em_original timestamptz;
alter table public.sessoes add column if not exists finalizada_em_original timestamptz;

with anot as (
  select e.sessao_id, min(ss.salvo_em) as primeira, max(ss.salvo_em) as ultima
  from public.sessao_exercicios e join public.sessao_series ss on ss.sessao_exercicio_id = e.id
  where ss.salvo_em is not null
  group by e.sessao_id
)
update public.sessoes s
   set iniciada_em_original = coalesce(s.iniciada_em_original, s.iniciada_em),
       finalizada_em_original = coalesce(s.finalizada_em_original, s.finalizada_em),
       iniciada_em = greatest(s.iniciada_em, a.primeira - interval '5 minutes'),
       finalizada_em = least(s.finalizada_em, a.ultima + interval '15 minutes')
  from anot a
 where a.sessao_id = s.id
   and s.status = 'finalizada'
   and s.finalizada_em - s.iniciada_em > interval '3 hours'
returning s.aluno_nome, s.treino_nome,
  round(extract(epoch from s.finalizada_em_original - s.iniciada_em_original) / 60) as minutos_antes,
  round(extract(epoch from s.finalizada_em - s.iniciada_em) / 60) as minutos_agora;

-- PARA DESFAZER (se precisar):
-- update public.sessoes set iniciada_em = iniciada_em_original, finalizada_em = finalizada_em_original
--  where iniciada_em_original is not null;
