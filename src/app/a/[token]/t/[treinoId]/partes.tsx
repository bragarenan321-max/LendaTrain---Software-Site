"use client";

import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from "react";
import { duracaoProtocolo, relogio, resumoTecnica, rotuloModalidade, rotuloTipoSerie, textoTempo, type ConfigDropset, type ConfigMyo } from "@/lib/prescricao";
import type { ExercicioSessao, SerieSessao } from "@/lib/tipos";
import { FaixaReps } from "./Repeticoes";

/** Blocos da ficha: exercício sozinho ou bi-set (os 2 exercícios juntos, na ordem). */
export type Bloco = { tipo: "unico"; ex: ExercicioSessao; indice: number } | { tipo: "biset"; a: ExercicioSessao; b: ExercicioSessao; indice: number; letra: string };

export function montarBlocos(exercicios: ExercicioSessao[]): Bloco[] {
  const blocos: Bloco[] = [];
  let letra = 0;
  for (let i = 0; i < exercicios.length; i++) {
    const ex = exercicios[i];
    const prox = exercicios[i + 1];
    if (ex.grupo_id && prox?.grupo_id === ex.grupo_id) {
      blocos.push({ tipo: "biset", a: ex, b: prox, indice: i, letra: String.fromCharCode(65 + letra++) });
      i++;
    } else blocos.push({ tipo: "unico", ex, indice: i });
  }
  return blocos;
}

/** Campo de texto que cresce sozinho, sem a alça de redimensionar. */
export function TextoAuto(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [props.value]);
  return <textarea ref={ref} rows={1} {...props} className={`resize-none overflow-hidden ${props.className ?? ""}`} />;
}

/** Selo do tipo da série (só para as que NÃO são válidas, para não poluir). */
export function SeloTipo({ serie }: { serie: Pick<SerieSessao, "tipo"> }) {
  if ((serie.tipo ?? "valida") === "valida") return null;
  return <span className="self-start rounded-md border border-borda px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-cinza uppercase">{rotuloTipoSerie(serie.tipo)}</span>;
}

/** Metas da série: reps ou tempo, carga e PSE prescrita. */
export function MetasSerie({ serie, ex }: { serie: SerieSessao; ex: ExercicioSessao }) {
  const carga = serie.carga_meta || ex.carga_meta;
  const pse = serie.pse_alvo ?? ex.pse_alvo;
  const metas = [carga && `Carga ${carga}`, pse !== null && pse !== undefined && `PSE ${pse}`].filter(Boolean) as string[];
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {ex.tipo === "isometrico" && serie.tempo_seg ? (
        <span className="titulo shrink-0 rounded-xl border-2 border-vermelho bg-vermelho/15 px-3 py-1 leading-none">
          <span className="sr-only">Meta: </span>
          <span className="text-[26px]">{serie.tempo_seg}</span> <span className="text-[15px] text-vermelho-texto">seg</span>
        </span>
      ) : (
        <FaixaReps valor={serie.repeticoes_planejadas} />
      )}
      {metas.length > 0 && (
        <span className="w-full text-right text-[12px] font-semibold text-white/85">{metas.join(" · ")}</span>
      )}
    </div>
  );
}

/** Orientação da série. Destaque = caixa chamativa; normal = texto discreto. */
export function OrientacaoSerie({ serie }: { serie: SerieSessao }) {
  if (!serie.observacoes_planejadas) return null;
  if (serie.destaque)
    return (
      <p className="flex gap-2 rounded-xl border-l-4 border-vermelho-texto bg-vermelho/15 px-3 py-2 text-[14px] font-semibold leading-snug">
        <span aria-hidden="true">❗</span>
        <span><span className="sr-only">Importante: </span>{serie.observacoes_planejadas}</span>
      </p>
    );
  return <p className="-mt-1 text-[13px] text-cinza">{serie.observacoes_planejadas}</p>;
}

/** Explicação da técnica especial (dropset / myo-reps). */
export function DescricaoTecnica({ serie }: { serie: SerieSessao }) {
  if (!serie.tecnica) return null;
  const orientacao = serie.tecnica === "dropset" ? (serie.tecnica_config as ConfigDropset)?.orientacao : (serie.tecnica_config as ConfigMyo)?.criterio;
  return (
    <div className="rounded-xl border border-vermelho/50 bg-vermelho/10 px-3 py-2 text-[13px] leading-snug">
      <p className="font-bold text-vermelho-texto uppercase">{serie.tecnica === "dropset" ? "Dropset" : "Myo-reps"}</p>
      <p>{resumoTecnica(serie.tecnica, serie.tecnica_config).replace(/^(Dropset|Myo-reps): /, "")}</p>
      {orientacao && <p className="text-cinza">{serie.tecnica === "myoreps" ? "Encerrar: " : ""}{orientacao}</p>}
    </div>
  );
}

/** Orientações do exercício (execução, progressão, observações). */
export function OrientacoesExercicio({ ex, compacto = false }: { ex: ExercicioSessao; compacto?: boolean }) {
  const metas = [
    ex.tipo !== "cardio" && ex.carga_meta && ["Meta de carga", ex.carga_meta],
    ex.tipo !== "cardio" && ex.pse_alvo !== null && ex.pse_alvo !== undefined && ["PSE prescrita", String(ex.pse_alvo)],
    ex.tipo !== "cardio" && ex.descanso_seg && ["Descanso", textoTempo(ex.descanso_seg)],
  ].filter(Boolean) as [string, string][];
  const textos = [
    ex.instrucoes && ["Orientação", ex.instrucoes],
    ex.descricao && [ex.instrucoes ? "Como fazer" : "Orientação", ex.descricao],
    ex.observacoes_profissional && ["Observação do treinador", ex.observacoes_profissional],
    ex.progressao && ["Progressão", ex.progressao],
  ].filter(Boolean) as [string, string][];
  if (!metas.length && !textos.length) return null;
  return (
    <div className={`flex flex-col gap-2 ${compacto ? "" : "rounded-xl bg-superficie px-3.5 py-3"} text-[14px] leading-relaxed text-[#c8c8c8]`}>
      {metas.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {metas.map(([r, v]) => (
            <span key={r} className="rounded-lg bg-white/10 px-2.5 py-1 text-[13px] text-white">
              {r}: <strong>{v}</strong>
            </span>
          ))}
        </div>
      )}
      {textos.map(([r, v]) => (
        <p key={r} className="whitespace-pre-wrap">
          <strong className="text-white">{r}: </strong>
          {v}
        </p>
      ))}
    </div>
  );
}

/** Resumo da prescrição de cardio. */
export function ResumoCardio({ ex }: { ex: ExercicioSessao }) {
  const c = ex.cardio;
  if (!c) return null;
  const itens = [
    c.modo === "continuo" && c.duracao_min && ["Duração", `${c.duracao_min} min`],
    c.modo === "continuo" && c.distancia_km && ["Distância", `${String(c.distancia_km).replace(".", ",")} km`],
    c.modo === "continuo" && c.velocidade && ["Velocidade", c.velocidade],
    c.modo === "continuo" && c.inclinacao && ["Inclinação", c.inclinacao],
    c.intensidade && ["Intensidade", c.intensidade],
    c.fc && ["Frequência cardíaca", c.fc],
    c.modo === "intervalado" && ["Total", relogio(duracaoProtocolo(c))],
  ].filter(Boolean) as [string, string][];
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] font-bold tracking-wide text-vermelho-texto uppercase">
        {rotuloModalidade(c.modalidade)} · {c.modo === "intervalado" ? `Intervalado · ${c.rodadas}×` : "Contínuo"}
      </p>
      <dl className="grid grid-cols-2 gap-2">
        {itens.map(([r, v]) => (
          <div key={r} className="rounded-xl bg-superficie px-3 py-2">
            <dt className="text-[11px] text-cinza uppercase">{r}</dt>
            <dd className="text-[16px] font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      {c.modo === "intervalado" && (
        <ol className="flex flex-col gap-1.5" aria-label="Etapas de cada rodada">
          {(c.intervalos ?? []).map((it, k) => (
            <li key={k} className="flex items-center justify-between gap-2 rounded-xl border border-linha px-3 py-2">
              <span className="font-semibold">{k + 1}. {it.nome}</span>
              <span className="text-right text-[13px] text-cinza">
                <strong className="text-white">{textoTempo(it.duracao_seg)}</strong>
                {[it.intensidade, it.velocidade, it.inclinacao].filter(Boolean).map((x) => ` · ${x}`)}
              </span>
            </li>
          ))}
          <li className="text-center text-[13px] text-cinza">Repetir {c.rodadas} vezes</li>
        </ol>
      )}
      {c.observacoes && <p className="text-[14px] text-[#c8c8c8]"><strong className="text-white">Observação: </strong>{c.observacoes}</p>}
    </div>
  );
}
