// Textos do que foi realizado, usados no PDF, no histórico do painel e na tela de conclusão do aluno.
import { relogio, rotuloModalidade, rotuloMotivo, textoTempo } from "@/lib/prescricao";
import type { ExercicioSessao, SerieSessao } from "@/lib/tipos";

const n = (v: number | null | undefined) => (v === null || v === undefined ? "—" : String(v).replace(".", ","));

/** Planejado da série: "8–10 reps", "30 s", com técnica. */
export function planejadoSerie(s: SerieSessao, ex: ExercicioSessao): string {
  const base = ex.tipo === "isometrico" && s.tempo_seg ? textoTempo(s.tempo_seg) : s.repeticoes_planejadas || "—";
  const meta = s.carga_meta || ex.carga_meta;
  return [base, meta && `meta ${meta}`].filter(Boolean).join(" · ");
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
