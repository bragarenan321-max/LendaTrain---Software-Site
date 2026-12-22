// Textos do que foi realizado, usados no PDF, no histórico do painel e na tela de conclusão do aluno.
import { relogio, rotuloModalidade, rotuloMotivo, textoTempo } from "@/lib/prescricao";
import { formatarData } from "@/lib/datas";
import { textoPse } from "@/lib/pse";
import type { ExercicioSessao, SerieAnterior, SerieSessao, Sessao } from "@/lib/tipos";
import { ehValida, serieFeita } from "@/lib/volume";

const n = (v: number | null | undefined) => (v === null || v === undefined ? "—" : String(v).replace(".", ","));

/** Planejado da série: "8–10 reps" ou "30 s". */
export function planejadoSerie(s: SerieSessao, ex: ExercicioSessao): string {
  return ex.tipo === "isometrico" && s.tempo_seg ? textoTempo(s.tempo_seg) : s.repeticoes_planejadas || "—";
}

/** Etapas do dropset / blocos do myo-reps registrados: "↓ 24 kg × 8 · ↓ 18 kg × 6". */
export function textoEtapas(s: SerieSessao): string {
  if (!s.etapas?.length) return "";
  if (s.tecnica === "myoreps") return "Blocos: " + s.etapas.map((e) => n(e.repeticoes)).join(" + ") + " reps";
  return s.etapas.map((e, k) => `Redução ${k + 1}: ${n(e.carga)} kg × ${n(e.repeticoes)}`).join(" · ");
}

/** Nome que aparece no histórico: o original e, se houve troca, o que foi feito de verdade. */
export function nomeRealizado(ex: ExercicioSessao): { nome: string; nota: string | null } {
  if (!ex.substituicao) return { nome: ex.nome, nota: null };
  return { nome: ex.substituicao.nome, nota: `Substituiu ${ex.nome} (${rotuloMotivo(ex.substituicao.motivo).toLowerCase()})` };
}

/** Resumo do cardio prescrito e realizado. */
export function textoCardio(ex: ExercicioSessao): { prescrito: string; realizado: string } {
  const c = ex.cardio;
  const r = ex.cardio_registro;
  const prescrito = !c
    ? ""
    : `${rotuloModalidade(c.modalidade)} · ` +
      (c.modo === "intervalado"
        ? `${(c.intervalos ?? []).map((i) => `${i.nome} ${textoTempo(i.duracao_seg)}`).join(" + ")} × ${c.rodadas}`
        : [c.duracao_min && `${c.duracao_min} min`, c.distancia_km && `${n(c.distancia_km)} km`, c.velocidade, c.inclinacao].filter(Boolean).join(" · ")) +
      (c.intensidade ? ` · ${c.intensidade}` : "");
  const realizado = !r
    ? "Não registrado"
    : [r.duracao_seg !== undefined && relogio(r.duracao_seg), r.distancia_km !== undefined && `${n(r.distancia_km)} km`, r.fc_media !== undefined && `FC ${r.fc_media} bpm`, r.rodadas !== undefined && c?.modo === "intervalado" && `${r.rodadas}/${c.rodadas} rodadas`]
        .filter(Boolean)
        .join(" · ");
  return { prescrito, realizado };
}

export const textoCarga = (v: number | null) => (v === null || v === undefined ? "—" : `${n(v)} kg`);

/** Orientação do profissional para a série: "40 kg · 10 reps" (null = não orientou). A carga foi
 *  pensada para o exercício original, então não vale quando o aluno fez um substituto. */
export function textoOrientacao(s: SerieSessao, trocado: boolean): string | null {
  if (!ehValida(s)) return null;
  const partes = [
    (s.carga_orientada ?? null) !== null && !trocado && `${n(s.carga_orientada)} kg`,
    (s.reps_orientadas ?? null) !== null && `${s.reps_orientadas} reps`,
  ].filter(Boolean);
  return partes.length ? partes.join(" · ") : null;
}

export type ResultadoOrientacao = { orientacao: string; situacao: "atingiu" | "nao" | "sem_registro"; texto: string };

/** O aluno bateu a orientação? Atinge quando fez pelo menos a carga E as repetições orientadas. */
export function resultadoOrientacao(s: SerieSessao, ex: Pick<ExercicioSessao, "substituicao">): ResultadoOrientacao | null {
  const trocado = !!ex.substituicao;
  const orientacao = textoOrientacao(s, trocado);
  if (!orientacao) return null;
  if (!serieFeita(s)) return { orientacao, situacao: "sem_registro", texto: "Série não registrada" };
  const abaixo: string[] = [];
  const falta: string[] = [];
  const conferir = (alvo: number | null, feito: number | null, nome: string) => {
    if ((alvo ?? null) === null) return;
    if (feito === null) falta.push(nome);
    else if (Number(feito) < Number(alvo)) abaixo.push(nome);
  };
  if (!trocado) conferir(s.carga_orientada, s.carga, "carga");
  conferir(s.reps_orientadas, s.repeticoes, "repetições");
  if (abaixo.length) return { orientacao, situacao: "nao", texto: `Não atingiu (${abaixo.join(" e ")} abaixo)` };
  if (falta.length) return { orientacao, situacao: "sem_registro", texto: `Sem registro de ${falta.join(" e ")}` };
  return { orientacao, situacao: "atingiu", texto: "Atingiu" };
}

/** Quantas séries orientadas foram atingidas no treino (null = nenhuma orientação). */
export function resumoOrientacao(sessao: Pick<Sessao, "exercicios">): { atingidas: number; total: number } | null {
  const r = sessao.exercicios.flatMap((ex) => ex.series.map((s) => resultadoOrientacao(s, ex))).filter((x) => x !== null);
  return r.length ? { atingidas: r.filter((x) => x.situacao === "atingiu").length, total: r.length } : null;
}

/**
 * O que o aluno fez na última vez, na mesma série válida (1ª com 1ª, 2ª com 2ª...). Se naquele dia
 * essa série não existia ou ficou em branco, usa a válida anterior mais próxima.
 * "exercicioId" = exercício que está sendo feito (o original ou o substituto).
 */
export function ultimaVez(sessao: Pick<Sessao, "ultimos">, ex: ExercicioSessao, s: SerieSessao, exercicioId: string | null): (SerieAnterior & { quando: string }) | null {
  const u = exercicioId ? sessao.ultimos?.[exercicioId] : undefined;
  if (!u || !ehValida(s)) return null;
  const pos = ex.series.filter(ehValida).findIndex((x) => x.id === s.id);
  const serie = u.series.slice(0, pos + 1).findLast((x) => x !== null) ?? u.series.find((x) => x !== null);
  return serie ? { ...serie, quando: u.quando } : null;
}

export const exercicioFeito = (ex: ExercicioSessao) => ex.substituicao?.exercicio_id ?? ex.exercicio_id;

/** "Última vez (15/12/2026): 40 kg · 10 reps · PSE 8 — Difícil", para os relatórios. */
export function textoUltimaVez(sessao: Pick<Sessao, "ultimos">, ex: ExercicioSessao, s: SerieSessao): string | null {
  const u = ultimaVez(sessao, ex, s, exercicioFeito(ex));
  if (!u) return null;
  const partes = [
    u.carga !== null && `${n(u.carga)} kg`,
    ex.tipo === "isometrico" ? u.duracao_seg !== null && `${u.duracao_seg} s` : u.repeticoes !== null && `${u.repeticoes} reps`,
    u.pse !== null && `PSE ${textoPse(u.pse)}`,
  ].filter(Boolean);
  return partes.length ? `Última vez (${formatarData(u.quando)}): ${partes.join(" · ")}` : null;
}
