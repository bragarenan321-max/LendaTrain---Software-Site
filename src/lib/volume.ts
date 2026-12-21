// Contagem de séries e volume. Regra única para tela do aluno, painel, resumo e PDF.
// No banco, a mesma regra está em public._serie_feita e na visão public.sessoes_volume.
import type { ExercicioSessao, SerieSessao, Sessao } from "@/lib/tipos";

/** A série conta como feita quando o aluno anotou algo nela. */
export function serieFeita(s: Pick<SerieSessao, "carga" | "repeticoes" | "pse" | "duracao_seg" | "etapas">): boolean {
  return s.carga !== null || s.repeticoes !== null || s.pse !== null || (s.duracao_seg ?? null) !== null || (s.etapas?.length ?? 0) > 0;
}

/** Só séries "válidas" são volume efetivo. Aquecimento, preparatória e extras ficam fora.
 *  Dropset e myo-reps contam como 1 série válida (as etapas são registradas à parte). */
export const ehValida = (s: Pick<SerieSessao, "tipo">) => (s.tipo ?? "valida") === "valida";

export type Volume = {
  validasPrescritas: number;
  validasFeitas: number;
  outrasPrescritas: number;
  outrasFeitas: number;
  cardioPrescritos: number;
  cardioFeitos: number;
};

export const cardioFeito = (e: ExercicioSessao) => e.tipo === "cardio" && !!e.cardio_registro && Object.keys(e.cardio_registro).length > 0;

export function volumeExercicio(e: ExercicioSessao, feita: (s: SerieSessao) => boolean = serieFeita) {
  const validas = e.series.filter(ehValida);
  const outras = e.series.filter((s) => !ehValida(s));
  return {
    validasPrescritas: validas.length,
    validasFeitas: validas.filter(feita).length,
    outrasPrescritas: outras.length,
    outrasFeitas: outras.filter(feita).length,
  };
}

export function volumeSessao(sessao: Pick<Sessao, "exercicios">, feita: (s: SerieSessao) => boolean = serieFeita): Volume {
  const v: Volume = { validasPrescritas: 0, validasFeitas: 0, outrasPrescritas: 0, outrasFeitas: 0, cardioPrescritos: 0, cardioFeitos: 0 };
  for (const e of sessao.exercicios) {
    if (e.tipo === "cardio") {
      v.cardioPrescritos++;
      if (cardioFeito(e)) v.cardioFeitos++;
      continue;
    }
    const x = volumeExercicio(e, feita);
    v.validasPrescritas += x.validasPrescritas;
    v.validasFeitas += x.validasFeitas;
    v.outrasPrescritas += x.outrasPrescritas;
    v.outrasFeitas += x.outrasFeitas;
  }
  return v;
}

/** "3 séries válidas" / "3 válidas + 2 aquecimento/prep." para cabeçalhos. */
export function textoSeriesExercicio(e: ExercicioSessao): string {
  const x = volumeExercicio(e);
  const base = `${x.validasPrescritas} série${x.validasPrescritas === 1 ? "" : "s"} válida${x.validasPrescritas === 1 ? "" : "s"}`;
  return x.outrasPrescritas ? `${base} + ${x.outrasPrescritas} de preparo` : base;
}
