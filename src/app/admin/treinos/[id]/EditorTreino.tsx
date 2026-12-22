"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Fragment, useEffect, useMemo, useState, useTransition } from "react";
import { CamposMidia, linkDeVideoInvalido } from "@/components/CamposMidia";
import { MidiaExercicio } from "@/components/Midia";
import { DIAS_CURTOS } from "@/lib/datas";
import { urlMidia } from "@/lib/midia";
import {
  MODALIDADES_CARDIO,
  MOTIVOS,
  TIPOS_EXERCICIO,
  TIPOS_SERIE,
  cardioPadrao,
  dropsetPadrao,
  duracaoProtocolo,
  myoPadrao,
  relogio,
  GRUPOS_MUSCULARES,
  validarTreino,
  type Cardio,
  type ConfigDropset,
  type ConfigMyo,
  type GrupoPrescrito,
  type ItemPrescrito,
  type SeriePrescrita,
  type SubstitutoPrescrito,
  type TipoExercicio,
} from "@/lib/prescricao";
import { enviarImagem } from "@/lib/upload";
import { salvarExercicio, salvarTreino, type PayloadTreino } from "../../actions";

export type ExercicioBiblioteca = {
  id: string;
  nome: string;
  imagem_path: string | null;
  video_path: string | null;
  video_url: string | null;
  grupo_muscular: string | null;
  padrao_movimento: string | null;
  arquivado: boolean;
};

/** Grupo de substituição: exercícios parecidos que o aluno pode trocar entre si. */
export type GrupoSubstituicao = { id: string; nome: string; exercicios: string[] };

export type ItemTreino = ItemPrescrito;
type Estado = { id: string; nome: string; capa_path: string | null; dias_semana: number[]; grupos: GrupoPrescrito[]; exercicios: ItemPrescrito[] };

const SUGESTOES_SERIE = ["Aquecimento", "Preparo", "Aproximação", "Série válida", "Top set", "Back-off", "Drop set", "Myo-reps", "Série máxima"];

function mover<T>(lista: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= lista.length) return lista;
  const nova = [...lista];
  [nova[i], nova[j]] = [nova[j], nova[i]];
  return nova;
}

/** Número de um campo de texto ("" = vazio). */
const numero = (v: string): number | null => (v.trim() === "" || !Number.isFinite(Number(v.replace(",", "."))) ? null : Number(v.replace(",", ".")));
const txt = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

export const novaSerie = (anterior?: Partial<SeriePrescrita>, n: number | string = 1): SeriePrescrita => ({
  id: crypto.randomUUID(),
  nome: anterior?.nome ?? "Série válida",
  identificacao: String(n),
  repeticoes: anterior?.repeticoes ?? "",
  observacoes: "",
  tipo: anterior?.tipo ?? "valida",
  descanso_seg: anterior?.descanso_seg ?? null,
  tempo_seg: anterior?.tempo_seg ?? null,
  carga_orientada: anterior?.carga_orientada ?? null,
  reps_orientadas: anterior?.reps_orientadas ?? null,
  tecnica: null,
  tecnica_config: null,
});

/** Remove bi-sets que deixaram de ter 2 exercícios vizinhos (ex.: depois de mover ou remover). */
function normalizarGrupos(e: Estado): Estado {
  const validos = e.grupos.filter((g) => {
    const pos = e.exercicios.flatMap((x, i) => (x.grupo_id === g.id ? [i] : []));
    return pos.length === 2 && pos[1] - pos[0] === 1;
  });
  const ids = new Set(validos.map((g) => g.id));
  return { ...e, grupos: validos, exercicios: e.exercicios.map((x) => (x.grupo_id && !ids.has(x.grupo_id) ? { ...x, grupo_id: null } : x)) };
}

export function EditorTreino({ inicial, biblioteca: bibliotecaInicial, gruposSubstituicao, fichaId }: { inicial: Estado; biblioteca: ExercicioBiblioteca[]; gruposSubstituicao: GrupoSubstituicao[]; fichaId: string }) {
  const [estado, setEstado] = useState<Estado>(inicial);
  const [salvo, setSalvo] = useState(JSON.stringify(inicial));
  const [biblioteca, setBiblioteca] = useState(bibliotecaInicial);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(0);
  const [pendente, iniciar] = useTransition();
  const alterado = JSON.stringify(estado) !== salvo;
  const porId = useMemo(() => new Map(biblioteca.map((b) => [b.id, b])), [biblioteca]);

  useEffect(() => {
    const aviso = (e: BeforeUnloadEvent) => {
      if (alterado) e.preventDefault();
    };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [alterado]);

  const set = (parcial: Partial<Estado>) => setEstado((e) => normalizarGrupos({ ...e, ...parcial }));
  const setItem = (i: number, parcial: Partial<ItemPrescrito>) =>
    setEstado((e) => ({ ...e, exercicios: e.exercicios.map((x, k) => (k === i ? { ...x, ...parcial } : x)) }));
  const marcarEnvio = (sim: boolean) => setEnviando((n) => Math.max(0, n + (sim ? 1 : -1)));

  function salvar() {
    setMsg(null);
    const payload: PayloadTreino = { ...estado, nome: estado.nome.trim().toUpperCase() };
    const problema = validarTreino(payload.exercicios, payload.grupos);
    if (problema) {
      setMsg({ tipo: "erro", texto: problema });
      return;
    }
    if (payload.exercicios.some((x) => linkDeVideoInvalido(x))) {
      setMsg({ tipo: "erro", texto: "Há um link de vídeo inválido na mídia de um exercício." });
      return;
    }
    iniciar(async () => {
      const r = await salvarTreino(payload);
      if (r.ok) {
        const novo = { ...estado, nome: payload.nome };
        setEstado(novo);
        setSalvo(JSON.stringify(novo));
        setMsg({ tipo: "ok", texto: "Treino salvo. O aluno já vê a nova versão nos próximos treinos." });
      } else setMsg({ tipo: "erro", texto: r.erro ?? "Erro ao salvar." });
    });
  }

  async function trocarCapa(arquivo: File | undefined) {
    if (!arquivo) return;
    marcarEnvio(true);
    setMsg(null);
    try {
      const path = await enviarImagem("capas", arquivo, 1200);
      set({ capa_path: path });
    } catch (e) {
      setMsg({ tipo: "erro", texto: (e as Error).message });
    } finally {
      marcarEnvio(false);
    }
  }

  function adicionarExercicio() {
    setEstado((e) => ({
      ...e,
      exercicios: [
        ...e.exercicios,
        {
          id: crypto.randomUUID(),
          exercicio_id: "",
          tipo: "forca",
          repeticoes: "",
          instrucoes: "",
          observacoes: "",
          descanso_seg: null,
          imagem_path: null,
          video_path: null,
          video_url: null,
          cardio: null,
          grupo_id: null,
          substitutos: [],
          series: [novaSerie({ nome: "Preparo", tipo: "preparatoria" }, 1), novaSerie(undefined, 2), novaSerie(undefined, 3)],
        },
      ],
    }));
  }

  function agrupar(i: number) {
    const g: GrupoPrescrito = { id: crypto.randomUUID(), tipo: "biset", intervalo_seg: 0, descanso_seg: estado.exercicios[i + 1]?.descanso_seg ?? 90 };
    setEstado((e) => ({
      ...e,
      grupos: [...e.grupos, g],
      exercicios: e.exercicios.map((x, k) => (k === i || k === i + 1 ? { ...x, grupo_id: g.id } : x)),
    }));
  }
  function desagrupar(grupoId: string) {
    setEstado((e) => ({ ...e, grupos: e.grupos.filter((g) => g.id !== grupoId), exercicios: e.exercicios.map((x) => (x.grupo_id === grupoId ? { ...x, grupo_id: null } : x)) }));
  }
  const setGrupo = (id: string, p: Partial<GrupoPrescrito>) => setEstado((e) => ({ ...e, grupos: e.grupos.map((g) => (g.id === id ? { ...g, ...p } : g)) }));

  return (
    <div className="flex flex-col gap-6 pb-28">
      {/* Dados do treino */}
      <section className="cartao-admin grid gap-5 lg:grid-cols-[260px_1fr]">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] text-cinza">Imagem de capa</span>
          <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border-2 border-vermelho bg-[#111]">
            {estado.capa_path ? (
              <img src={urlMidia(estado.capa_path)!} alt="Prévia da capa" className="h-full w-full object-cover" />
            ) : (
              <span className="text-sm text-cinza-escuro">Sem capa</span>
            )}
          </div>
          <div className="flex gap-2">
            <label className="botao-secundario h-9 flex-1 cursor-pointer px-3 text-sm">
              {estado.capa_path ? "Trocar capa" : "Enviar capa"}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => trocarCapa(e.target.files?.[0])} />
            </label>
            {estado.capa_path && (
              <button type="button" className="botao-perigo h-9 px-3 text-sm" onClick={() => set({ capa_path: null })}>Remover</button>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-5">
          <label className="rotulo">
            Nome do treino
            <input
              value={estado.nome}
              onChange={(e) => set({ nome: e.target.value })}
              placeholder="LOWER 1, UPPER 1, PUSH, PULL…"
              className="campo-admin titulo h-14 text-3xl"
            />
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-[13px] text-cinza">Dias da semana</legend>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const marcado = estado.dias_semana.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={marcado}
                    onClick={() => set({ dias_semana: marcado ? estado.dias_semana.filter((x) => x !== d) : [...estado.dias_semana, d] })}
                    className={`h-11 w-14 rounded-lg border text-sm font-semibold ${marcado ? "border-vermelho bg-vermelho" : "border-borda text-cinza hover:border-cinza"}`}
                  >
                    {DIAS_CURTOS[d]}
                  </button>
                );
              })}
            </div>
            <p className="text-[13px] text-cinza">O treino do dia aparece em destaque para o aluno.</p>
          </fieldset>
        </div>
      </section>

      {/* Exercícios */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="titulo text-3xl">Exercícios</h2>
        <Link href="/admin/exercicios" className="text-sm text-cinza underline hover:text-white" target="_blank">
          Abrir biblioteca de exercícios
        </Link>
      </div>

      {!estado.exercicios.length && <p className="cartao-admin text-cinza">Nenhum exercício ainda. Adicione o primeiro abaixo.</p>}

      <ol className="flex flex-col gap-5">
        {estado.exercicios.map((item, i) => {
          const proximo = estado.exercicios[i + 1];
          const grupo = item.grupo_id ? estado.grupos.find((g) => g.id === item.grupo_id) : undefined;
          const primeiroDoGrupo = !!grupo && proximo?.grupo_id === grupo.id;
          const letraGrupo = grupo ? String.fromCharCode(65 + estado.grupos.findIndex((g) => g.id === grupo.id)) : "";
          const podeAgrupar = !item.grupo_id && proximo && !proximo.grupo_id && item.tipo !== "cardio" && proximo.tipo !== "cardio";
          return (
            <Fragment key={item.id}>
              <CartaoItem
                item={item}
                i={i}
                total={estado.exercicios.length}
                rotuloGrupo={grupo ? `Bi-set ${letraGrupo}${primeiroDoGrupo ? 1 : 2}` : null}
                biblioteca={biblioteca}
                gruposSubstituicao={gruposSubstituicao}
                porId={porId}
                onMudar={(p) => setItem(i, p)}
                onMover={(d) => set({ exercicios: mover(estado.exercicios, i, d) })}
                onRemover={() => {
                  if (confirm("Remover este exercício do treino?")) set({ exercicios: estado.exercicios.filter((_, k) => k !== i) });
                }}
                onCriado={(novo) => setBiblioteca((b) => [...b, novo].sort((a, z) => a.nome.localeCompare(z.nome)))}
                onEnviando={marcarEnvio}
              />
              {primeiroDoGrupo && grupo && (
                <li className="-my-3 ml-4 flex flex-col gap-3 border-l-4 border-vermelho bg-vermelho/10 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-end" aria-label={`Configuração do bi-set ${letraGrupo}`}>
                  <p className="titulo self-center text-xl text-vermelho-texto">Bi-set {letraGrupo}</p>
                  <p className="self-center text-[13px] text-cinza">O aluno faz 1 série do {i + 1} e logo 1 série do {i + 2}, e repete.</p>
                  <label className="rotulo">
                    Intervalo entre os 2 exercícios (s)
                    <input inputMode="numeric" value={txt(grupo.intervalo_seg)} onChange={(e) => setGrupo(grupo.id, { intervalo_seg: numero(e.target.value) ?? 0 })} className="campo-admin h-9 w-40" />
                  </label>
                  <label className="rotulo">
                    <span>Descanso após a dupla (s)</span>
                    <input inputMode="numeric" value={txt(grupo.descanso_seg)} onChange={(e) => setGrupo(grupo.id, { descanso_seg: numero(e.target.value) })} placeholder="Ex.: 90" className="campo-admin h-9 w-40" />
                  </label>
                  <button type="button" className="botao-perigo h-9 text-sm sm:ml-auto" onClick={() => desagrupar(grupo.id)}>Desfazer bi-set</button>
                </li>
              )}
              {podeAgrupar && (
                <li className="-my-3 flex justify-center">
                  <button type="button" className="rounded-full border border-dashed border-borda px-4 py-1.5 text-[13px] text-cinza hover:border-vermelho-texto hover:text-white" onClick={() => agrupar(i)}>
                    ⇅ Agrupar {i + 1} e {i + 2} em bi-set
                  </button>
                </li>
              )}
            </Fragment>
          );
        })}
      </ol>
      <datalist id="grupos-musculares-editor">
        {GRUPOS_MUSCULARES.map((g) => <option key={g} value={g} />)}
      </datalist>
      <datalist id="sugestoes-serie">
        {SUGESTOES_SERIE.map((s) => <option key={s} value={s} />)}
      </datalist>

      <button type="button" onClick={adicionarExercicio} className="botao-secundario h-14 border-dashed text-base">
        + Adicionar exercício
      </button>

      {/* Barra de salvar */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-linha bg-black/95 px-4 py-3 backdrop-blur md:left-[232px] md:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className={`text-sm ${msg?.tipo === "erro" ? "text-vermelho-texto" : msg ? "text-sucesso" : "text-cinza"}`}>
            {msg?.texto ?? (enviando ? "Enviando arquivo…" : alterado ? "Há alterações não salvas." : "Tudo salvo.")}
          </p>
          <div className="flex gap-2">
            <Link href={`/admin/fichas/${fichaId}`} className="botao-secundario">Voltar à ficha</Link>
            <button type="button" onClick={salvar} disabled={pendente || !alterado || enviando > 0} className="botao-primario min-w-40">
              {pendente ? "Salvando…" : "Salvar alterações"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CartaoItem({
  item,
  i,
  total,
  rotuloGrupo,
  biblioteca,
  gruposSubstituicao,
  porId,
  onMudar,
  onMover,
  onRemover,
  onCriado,
  onEnviando,
}: {
  item: ItemPrescrito;
  i: number;
  total: number;
  rotuloGrupo: string | null;
  biblioteca: ExercicioBiblioteca[];
  gruposSubstituicao: GrupoSubstituicao[];
  porId: Map<string, ExercicioBiblioteca>;
  onMudar: (p: Partial<ItemPrescrito>) => void;
  onMover: (d: -1 | 1) => void;
  onRemover: () => void;
  onCriado: (e: ExercicioBiblioteca) => void;
  onEnviando: (sim: boolean) => void;
}) {
  const ex = porId.get(item.exercicio_id);
  const temMidiaPropria = !!(item.imagem_path || item.video_path || item.video_url);
  const videoProprio = !!(item.video_path || item.video_url);
  const midia = {
    imagem_path: item.imagem_path ?? ex?.imagem_path ?? null,
    video_path: videoProprio ? item.video_path : (ex?.video_path ?? null),
    video_url: videoProprio ? item.video_url : (ex?.video_url ?? null),
  };
  const [abrirMidia, setAbrirMidia] = useState(temMidiaPropria);

  function mudarTipo(tipo: TipoExercicio) {
    if (tipo === item.tipo) return;
    if (tipo === "cardio") {
      if (item.series.length && !confirm("Cardio não usa séries. As séries deste exercício serão removidas. Continuar?")) return;
      onMudar({ tipo, cardio: item.cardio ?? cardioPadrao(), series: [], grupo_id: null });
      return;
    }
    const series = item.series.length ? item.series : [novaSerie(undefined, 1), novaSerie(undefined, 2), novaSerie(undefined, 3)];
    onMudar({
      tipo,
      cardio: null,
      series: series.map((s) => (tipo === "isometrico" ? { ...s, tempo_seg: s.tempo_seg ?? 30, tecnica: null, tecnica_config: null } : { ...s, tempo_seg: null })),
    });
  }

  return (
    <li className={`cartao-admin flex flex-col gap-5 ${rotuloGrupo ? "border-l-4 border-l-vermelho" : ""}`} aria-label={`Exercício ${i + 1}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="titulo flex items-center gap-2 text-2xl text-vermelho-texto">
          {i + 1} · {ex?.nome ?? "Escolha o exercício"}
          {rotuloGrupo && <span className="rounded-md bg-vermelho px-2 py-0.5 text-sm text-white not-italic">{rotuloGrupo}</span>}
        </span>
        <div className="flex gap-1">
          <button type="button" aria-label="Mover exercício para cima" disabled={i === 0} className="botao-secundario h-9 px-3" onClick={() => onMover(-1)}>↑</button>
          <button type="button" aria-label="Mover exercício para baixo" disabled={i === total - 1} className="botao-secundario h-9 px-3" onClick={() => onMover(1)}>↓</button>
          <button type="button" className="botao-perigo h-9 px-3" onClick={onRemover}>Remover</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de exercício">
        {TIPOS_EXERCICIO.map((t) => (
          <button key={t.valor} type="button" aria-pressed={item.tipo === t.valor} onClick={() => mudarTipo(t.valor)} title={t.dica}
            className={`botao h-9 border text-sm ${item.tipo === t.valor ? "border-vermelho bg-vermelho" : "border-borda text-cinza hover:border-cinza"}`}>
            {t.rotulo}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <div className="flex flex-col gap-2">
          <div className="aspect-square overflow-hidden rounded-xl border border-linha bg-[#111]">
            {ex || temMidiaPropria ? (
              <MidiaExercicio key={`${midia.imagem_path}-${midia.video_path}-${midia.video_url}`} {...midia} nome={ex?.nome ?? "Exercício"} />
            ) : (
              <div className="flex h-full items-center justify-center p-4 text-center text-sm text-cinza-escuro">Prévia da imagem ou vídeo</div>
            )}
          </div>
          <p className="text-center text-[12px] text-cinza">{temMidiaPropria ? "Mídia própria desta ficha" : "Mídia da biblioteca"}</p>
        </div>
        <div className="flex flex-col gap-4">
          <SeletorExercicio valor={item.exercicio_id} biblioteca={biblioteca} onEscolher={(id) => onMudar({ exercicio_id: id })}
            onCriado={(novo) => { onCriado(novo); onMudar({ exercicio_id: novo.id }); }} />
          {item.tipo !== "cardio" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="rotulo">
                {item.tipo === "isometrico" ? "Meta (texto livre)" : "Faixa de repetições"}
                <input value={item.repeticoes} onChange={(e) => onMudar({ repeticoes: e.target.value })} placeholder={item.tipo === "isometrico" ? "Ex.: 3 × 30 s" : "Ex.: 10 a 12"} className="campo-admin" />
              </label>
              <label className="rotulo">
                Descanso padrão (s)
                <input inputMode="numeric" value={txt(item.descanso_seg)} onChange={(e) => onMudar({ descanso_seg: numero(e.target.value) })} placeholder="Ex.: 90" className="campo-admin" />
              </label>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="rotulo">
              Orientação de execução
              <input value={item.instrucoes} onChange={(e) => onMudar({ instrucoes: e.target.value })} placeholder="Ex.: controle a descida, ombros apoiados no banco" className="campo-admin" />
            </label>
            <label className="rotulo">
              Observações do profissional
              <input value={item.observacoes} onChange={(e) => onMudar({ observacoes: e.target.value })} placeholder="Ex.: atenção ao joelho esquerdo" className="campo-admin" />
            </label>
          </div>
        </div>
      </div>

      <details open={abrirMidia} onToggle={(e) => setAbrirMidia((e.target as HTMLDetailsElement).open)} className="rounded-lg border border-linha">
        <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold">
          Imagem e vídeo nesta ficha {temMidiaPropria ? <span className="text-sucesso">· personalizado</span> : <span className="font-normal text-cinza">· usando a da biblioteca</span>}
        </summary>
        <div className="flex flex-col gap-3 border-t border-linha p-4">
          <p className="text-[13px] text-cinza">Vale só para este treino. A biblioteca não muda. Sem nada aqui, o aluno vê a mídia da biblioteca.</p>
          <CamposMidia prefixo={`Exercício ${i + 1}: `} valor={{ imagem_path: item.imagem_path, video_path: item.video_path, video_url: item.video_url }} onMudar={(v) => onMudar(v)} onEnviando={onEnviando} />
          {temMidiaPropria && (
            <button type="button" className="botao-secundario self-start text-sm" onClick={() => onMudar({ imagem_path: null, video_path: null, video_url: null })}>
              Voltar a usar a mídia da biblioteca
            </button>
          )}
        </div>
      </details>

      {item.tipo === "cardio" && item.cardio ? (
        <EditorCardio valor={item.cardio} onMudar={(c) => onMudar({ cardio: c })} />
      ) : (
        <EditorSeries item={item} onMudar={(series) => onMudar({ series })} />
      )}

      {item.tipo !== "cardio" && (
        <EditorSubstitutos item={item} original={ex} biblioteca={biblioteca} grupos={gruposSubstituicao} onMudar={(substitutos) => onMudar({ substitutos })} />
      )}
    </li>
  );
}


/** Campo de carga que aceita vírgula ("22,5") enquanto a pessoa digita. */
function CampoCarga({ valor, onMudar }: { valor: number | null; onMudar: (v: number | null) => void }) {
  const [texto, setTexto] = useState(txt(valor).replace(".", ","));
  return (
    <input
      aria-label="Carga orientada (kg)"
      inputMode="decimal"
      value={texto}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, "");
        setTexto(t);
        onMudar(numero(t));
      }}
      onBlur={() => setTexto(txt(valor).replace(".", ","))}
      placeholder="Ex.: 40"
      className="campo-admin h-9 w-32"
    />
  );
}

function EditorSeries({ item, onMudar }: { item: ItemPrescrito; onMudar: (s: SeriePrescrita[]) => void }) {
  const [aberta, setAberta] = useState<string | null>(null);
  const iso = item.tipo === "isometrico";
  const setSerie = (j: number, p: Partial<SeriePrescrita>) => onMudar(item.series.map((s, k) => (k === j ? { ...s, ...p } : s)));
  const validas = item.series.filter((s) => s.tipo === "valida").length;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] font-semibold tracking-wide text-cinza uppercase">
        Séries · {validas} válida{validas === 1 ? "" : "s"}{item.series.length > validas ? ` + ${item.series.length - validas} de preparo/extra` : ""}
      </p>
      <ul className="flex flex-col gap-2">
        {item.series.map((s, j) => {
          const expandida = aberta === s.id;
          const extras = [s.tecnica === "dropset" && "dropset", s.tecnica === "myoreps" && "myo-reps", s.observacoes && "observação"].filter(Boolean);
          return (
            <li key={s.id} className={`rounded-lg border ${s.tipo === "valida" ? "border-linha" : "border-dashed border-borda"} bg-preto/40 p-2`} aria-label={`Série ${j + 1}`}>
              <div className="grid grid-cols-[auto_56px_1fr_auto] items-end gap-2 sm:grid-cols-[auto_56px_150px_1fr_110px_110px_auto_auto]">
                <div className="flex gap-1">
                  <button type="button" aria-label="Subir série" disabled={j === 0} className="botao-secundario h-9 w-9 px-0" onClick={() => onMudar(mover(item.series, j, -1))}>↑</button>
                  <button type="button" aria-label="Descer série" disabled={j === item.series.length - 1} className="botao-secundario h-9 w-9 px-0" onClick={() => onMudar(mover(item.series, j, 1))}>↓</button>
                </div>
                <label className="rotulo text-[11px]">
                  Nº
                  <input aria-label="Número ou identificação da série" value={s.identificacao} onChange={(e) => setSerie(j, { identificacao: e.target.value })} className="campo-admin h-9 px-1 text-center" />
                </label>
                <label className="rotulo text-[11px] max-sm:order-last max-sm:col-span-4">
                  Tipo
                  <select aria-label="Tipo da série" value={s.tipo} onChange={(e) => setSerie(j, { tipo: e.target.value as SeriePrescrita["tipo"] })} className={`campo-admin h-9 ${s.tipo === "valida" ? "font-semibold text-sucesso" : ""}`}>
                    {TIPOS_SERIE.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
                  </select>
                </label>
                <label className="rotulo text-[11px]">
                  <span>Nome</span>
                  <input aria-label="Nome da série" list="sugestoes-serie" value={s.nome} onChange={(e) => setSerie(j, { nome: e.target.value })} placeholder="Ex.: Top set" className="campo-admin h-9 font-semibold" />
                </label>
                {iso ? (
                  <label className="rotulo text-[11px] max-sm:col-span-2">
                    Tempo (s) *
                    <input aria-label="Tempo da série em segundos" inputMode="numeric" value={txt(s.tempo_seg)} onChange={(e) => setSerie(j, { tempo_seg: numero(e.target.value) })} placeholder="30" className="campo-admin h-9" />
                  </label>
                ) : (
                  <label className="rotulo text-[11px] max-sm:col-span-2">
                    <span>Reps</span>
                    <input aria-label="Repetições planejadas" value={s.repeticoes} onChange={(e) => setSerie(j, { repeticoes: e.target.value })} placeholder="8–10" className="campo-admin h-9" />
                  </label>
                )}
                <label className="rotulo text-[11px] max-sm:col-span-2">
                  Descanso (s)
                  <input aria-label="Descanso após a série em segundos" inputMode="numeric" value={txt(s.descanso_seg)} onChange={(e) => setSerie(j, { descanso_seg: numero(e.target.value) })}
                    placeholder={item.descanso_seg !== null ? `padrão ${item.descanso_seg}` : "—"} className="campo-admin h-9" />
                </label>
                <button type="button" aria-expanded={expandida} aria-label="Mais opções da série" className={`botao-secundario h-9 px-2 text-sm max-sm:col-span-3 ${extras.length ? "border-vermelho-texto" : ""}`}
                  onClick={() => setAberta(expandida ? null : s.id)}>
                  {expandida ? "Fechar" : `Técnica e observação${extras.length ? ` (${extras.length})` : ""}`}
                </button>
                <button type="button" aria-label="Excluir série" className="botao-perigo h-9 w-9 px-0" onClick={() => onMudar(item.series.filter((_, k) => k !== j))}>×</button>
              </div>
              {s.tipo === "valida" && (
                <div className="mt-2 flex flex-wrap items-end gap-2 border-t border-linha pt-2" role="group" aria-label="Orientação do profissional">
                  <p className="w-full text-[12px] text-cinza sm:w-auto sm:self-center">Orientação para o aluno <span className="text-cinza-escuro">(opcional)</span></p>
                  <label className="rotulo text-[11px]">
                    Carga (kg)
                    <CampoCarga valor={s.carga_orientada} onMudar={(v) => setSerie(j, { carga_orientada: v })} />
                  </label>
                  {!iso && (
                    <label className="rotulo text-[11px]">
                      Repetições a bater
                      <input aria-label="Repetições orientadas" inputMode="numeric" value={txt(s.reps_orientadas)} onChange={(e) => setSerie(j, { reps_orientadas: numero(e.target.value.replace(/\D/g, "")) })} placeholder="Ex.: 10" className="campo-admin h-9 w-32" />
                    </label>
                  )}
                </div>
              )}
              {!expandida && extras.length > 0 && <p className="mt-1.5 pl-1 text-[12px] text-cinza">{extras.join(" · ")}</p>}
              {expandida && (
                <div className="mt-3 flex flex-col gap-3 border-t border-linha pt-3">
                  <label className="rotulo">
                    Observação da série
                    <input aria-label="Observação da série" value={s.observacoes} onChange={(e) => setSerie(j, { observacoes: e.target.value })} placeholder="Opcional" className="campo-admin h-9" />
                  </label>
                  {!iso && (
                    <EditorTecnica serie={s} onMudar={(p) => setSerie(j, p)} />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="botao-secundario h-9 text-sm" onClick={() => onMudar([...item.series, novaSerie(item.series.at(-1), item.series.length + 1)])}>
          + Adicionar série
        </button>
        <button type="button" className="botao-secundario h-9 text-sm" onClick={() => onMudar([novaSerie({ nome: "Aquecimento", tipo: "aquecimento", repeticoes: "15", tempo_seg: iso ? 20 : null }, "Aq"), ...item.series])}>
          + Série de aquecimento no início
        </button>
      </div>
    </div>
  );
}

function EditorTecnica({ serie, onMudar }: { serie: SeriePrescrita; onMudar: (p: Partial<SeriePrescrita>) => void }) {
  const drop = serie.tecnica === "dropset" ? (serie.tecnica_config as ConfigDropset) : null;
  const myo = serie.tecnica === "myoreps" ? (serie.tecnica_config as ConfigMyo) : null;
  const setDrop = (p: Partial<ConfigDropset>) => onMudar({ tecnica_config: { ...drop!, ...p } });
  const setMyo = (p: Partial<ConfigMyo>) => onMudar({ tecnica_config: { ...myo!, ...p } });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Técnica especial">
        <span className="text-[13px] text-cinza">Técnica:</span>
        {[
          { v: null, r: "Nenhuma" },
          { v: "dropset" as const, r: "Dropset" },
          { v: "myoreps" as const, r: "Myo-reps" },
        ].map((t) => (
          <button key={t.r} type="button" aria-pressed={serie.tecnica === t.v}
            className={`botao h-8 border px-3 text-sm ${serie.tecnica === t.v ? "border-vermelho bg-vermelho" : "border-borda text-cinza"}`}
            onClick={() => onMudar({ tecnica: t.v, tecnica_config: t.v === "dropset" ? dropsetPadrao() : t.v === "myoreps" ? myoPadrao() : null })}>
            {t.r}
          </button>
        ))}
      </div>
      {drop && (
        <div className="flex flex-col gap-2 rounded-lg bg-superficie p-3" aria-label="Configuração do dropset">
          <p className="text-[13px] text-cinza">Série principal: a carga e as reps desta série. Depois, cada redução abaixo (sem contar como nova série válida).</p>
          {drop.etapas.map((e, k) => (
            <div key={k} className="flex flex-wrap items-end gap-2">
              <span className="w-24 pb-2 text-sm font-semibold">Redução {k + 1}</span>
              <label className="rotulo text-[11px]">
                Reduzir (%)
                <input aria-label={`Redução ${k + 1} em porcentagem`} inputMode="decimal" value={txt(e.reducao_pct)} onChange={(ev) => setDrop({ etapas: drop.etapas.map((x, z) => (z === k ? { ...x, reducao_pct: numero(ev.target.value), carga: numero(ev.target.value) !== null ? null : x.carga } : x)) })} className="campo-admin h-9 w-24" placeholder="20" />
              </label>
              <span className="pb-2 text-sm text-cinza">ou</span>
              <label className="rotulo text-[11px]">
                <span>Carga (kg)</span>
                <input aria-label={`Redução ${k + 1} carga em kg`} inputMode="decimal" value={txt(e.carga)} onChange={(ev) => setDrop({ etapas: drop.etapas.map((x, z) => (z === k ? { ...x, carga: numero(ev.target.value), reducao_pct: numero(ev.target.value) !== null ? null : x.reducao_pct } : x)) })} className="campo-admin h-9 w-24" />
              </label>
              <label className="rotulo text-[11px]">
                Reps
                <input aria-label={`Redução ${k + 1} repetições`} value={e.repeticoes ?? ""} onChange={(ev) => setDrop({ etapas: drop.etapas.map((x, z) => (z === k ? { ...x, repeticoes: ev.target.value } : x)) })} className="campo-admin h-9 w-24" placeholder="até a falha" />
              </label>
              <button type="button" aria-label={`Excluir redução ${k + 1}`} disabled={drop.etapas.length === 1} className="botao-perigo h-9 w-9 px-0" onClick={() => setDrop({ etapas: drop.etapas.filter((_, z) => z !== k) })}>×</button>
            </div>
          ))}
          <div className="flex flex-wrap items-end gap-3">
            <button type="button" disabled={drop.etapas.length >= 6} className="botao-secundario h-9 text-sm" onClick={() => setDrop({ etapas: [...drop.etapas, { reducao_pct: 20, repeticoes: "" }] })}>+ Redução</button>
            <label className="rotulo text-[11px]">
              <span>Descanso entre etapas (s, 0 = sem descanso)</span>
              <input aria-label="Descanso entre as etapas do dropset" inputMode="numeric" value={txt(drop.descanso_seg)} onChange={(ev) => setDrop({ descanso_seg: numero(ev.target.value) })} className="campo-admin h-9 w-32" />
            </label>
            <label className="rotulo flex-1 text-[11px]">
              <span>Orientação do dropset</span>
              <input aria-label="Orientação do dropset" value={drop.orientacao ?? ""} onChange={(ev) => setDrop({ orientacao: ev.target.value })} placeholder="Ex.: troque o pino rápido, sem soltar o aparelho" className="campo-admin h-9" />
            </label>
          </div>
        </div>
      )}
      {myo && (
        <div className="grid gap-3 rounded-lg bg-superficie p-3 sm:grid-cols-4" aria-label="Configuração do myo-reps">
          <label className="rotulo text-[11px]">
            <span>Série de ativação (reps)</span>
            <input aria-label="Repetições da ativação" value={myo.ativacao_reps} onChange={(e) => setMyo({ ativacao_reps: e.target.value })} className="campo-admin h-9" />
          </label>
          <label className="rotulo text-[11px]">
            Pausa curta (s)
            <input aria-label="Pausa entre blocos em segundos" inputMode="numeric" value={txt(myo.descanso_seg)} onChange={(e) => setMyo({ descanso_seg: numero(e.target.value) ?? 0 })} className="campo-admin h-9" />
          </label>
          <label className="rotulo text-[11px]">
            <span>Reps por bloco</span>
            <input aria-label="Repetições por bloco" value={myo.bloco_reps} onChange={(e) => setMyo({ bloco_reps: e.target.value })} className="campo-admin h-9" />
          </label>
          <label className="rotulo text-[11px]">
            Quantidade de blocos
            <input aria-label="Quantidade de blocos" inputMode="numeric" value={txt(myo.blocos)} onChange={(e) => setMyo({ blocos: numero(e.target.value) ?? 0 })} className="campo-admin h-9" />
          </label>
          <label className="rotulo text-[11px] sm:col-span-4">
            Critério de encerramento
            <input aria-label="Critério de encerramento" value={myo.criterio ?? ""} onChange={(e) => setMyo({ criterio: e.target.value })} className="campo-admin h-9" />
          </label>
        </div>
      )}
    </div>
  );
}

function EditorCardio({ valor: c, onMudar }: { valor: Cardio; onMudar: (c: Cardio) => void }) {
  const set = (p: Partial<Cardio>) => onMudar({ ...c, ...p });
  const mod = MODALIDADES_CARDIO.find((m) => m.valor === c.modalidade);
  const intervalos = c.intervalos ?? [];
  const setIntervalo = (k: number, p: Partial<NonNullable<Cardio["intervalos"]>[number]>) => set({ intervalos: intervalos.map((x, z) => (z === k ? { ...x, ...p } : x)) });
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-linha p-4" aria-label="Configuração do cardio">
      <div className="flex flex-wrap items-end gap-3">
        <label className="rotulo">
          Modalidade
          <select value={c.modalidade} onChange={(e) => set({ modalidade: e.target.value })} className="campo-admin w-56">
            {MODALIDADES_CARDIO.map((m) => <option key={m.valor} value={m.valor}>{m.rotulo}</option>)}
          </select>
        </label>
        <div className="flex gap-2" role="group" aria-label="Formato do cardio">
          {([["continuo", "Contínuo"], ["intervalado", "Intervalado / HIIT"]] as const).map(([v, r]) => (
            <button key={v} type="button" aria-pressed={c.modo === v} onClick={() => set({ modo: v, intervalos: v === "intervalado" && !intervalos.length ? [{ nome: "Caminhada", duracao_seg: 120, intensidade: "Leve" }, { nome: "Corrida", duracao_seg: 60, intensidade: "Forte" }] : c.intervalos, rodadas: c.rodadas ?? 6 })}
              className={`botao h-11 border text-sm ${c.modo === v ? "border-vermelho bg-vermelho" : "border-borda text-cinza"}`}>{r}</button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {c.modo === "continuo" && (
          <>
            <label className="rotulo">Duração (min)<input inputMode="decimal" aria-label="Duração em minutos" value={txt(c.duracao_min)} onChange={(e) => set({ duracao_min: numero(e.target.value) })} className="campo-admin" /></label>
            <label className="rotulo">Distância (km)<input inputMode="decimal" aria-label="Distância em km" value={txt(c.distancia_km)} onChange={(e) => set({ distancia_km: numero(e.target.value) })} className="campo-admin" /></label>
            <label className="rotulo">Velocidade<input value={c.velocidade ?? ""} onChange={(e) => set({ velocidade: e.target.value })} placeholder={mod?.valor === "bicicleta" ? "Ex.: 80 rpm" : "Ex.: 6 km/h"} className="campo-admin" /></label>
            {mod?.temInclinacao !== false && (
              <label className="rotulo">Inclinação<input value={c.inclinacao ?? ""} onChange={(e) => set({ inclinacao: e.target.value })} placeholder="Ex.: 2%" className="campo-admin" /></label>
            )}
          </>
        )}
        <label className="rotulo">Intensidade<input value={c.intensidade ?? ""} onChange={(e) => set({ intensidade: e.target.value })} placeholder="Ex.: moderada" className="campo-admin" /></label>
        <label className="rotulo">Frequência cardíaca<input value={c.fc ?? ""} onChange={(e) => set({ fc: e.target.value })} placeholder="Ex.: 130–150 bpm" className="campo-admin" /></label>
      </div>
      {c.modo === "intervalado" && (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-semibold tracking-wide text-cinza uppercase">Etapas de cada rodada</p>
          {intervalos.map((it, k) => (
            <div key={k} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_110px_1fr_1fr_1fr_auto]" aria-label={`Etapa ${k + 1}`}>
              <label className="rotulo text-[11px]">Etapa<input aria-label={`Nome da etapa ${k + 1}`} value={it.nome} onChange={(e) => setIntervalo(k, { nome: e.target.value })} className="campo-admin h-9" /></label>
              <label className="rotulo text-[11px]">Duração (s)<input aria-label={`Duração da etapa ${k + 1} em segundos`} inputMode="numeric" value={txt(it.duracao_seg)} onChange={(e) => setIntervalo(k, { duracao_seg: numero(e.target.value) ?? 0 })} className="campo-admin h-9" /></label>
              <label className="rotulo text-[11px]">Intensidade<input aria-label={`Intensidade da etapa ${k + 1}`} value={it.intensidade ?? ""} onChange={(e) => setIntervalo(k, { intensidade: e.target.value })} className="campo-admin h-9" /></label>
              <label className="rotulo text-[11px]">Velocidade<input aria-label={`Velocidade da etapa ${k + 1}`} value={it.velocidade ?? ""} onChange={(e) => setIntervalo(k, { velocidade: e.target.value })} className="campo-admin h-9" /></label>
              <label className="rotulo text-[11px]">Inclinação<input aria-label={`Inclinação da etapa ${k + 1}`} value={it.inclinacao ?? ""} onChange={(e) => setIntervalo(k, { inclinacao: e.target.value })} className="campo-admin h-9" /></label>
              <button type="button" aria-label={`Excluir etapa ${k + 1}`} className="botao-perigo h-9 w-9 px-0" onClick={() => set({ intervalos: intervalos.filter((_, z) => z !== k) })}>×</button>
            </div>
          ))}
          <div className="flex flex-wrap items-end gap-3">
            <button type="button" className="botao-secundario h-9 text-sm" onClick={() => set({ intervalos: [...intervalos, { nome: "", duracao_seg: 60 }] })}>+ Etapa</button>
            <label className="rotulo text-[11px]">Repetir (vezes)<input aria-label="Quantidade de rodadas" inputMode="numeric" value={txt(c.rodadas)} onChange={(e) => set({ rodadas: numero(e.target.value) ?? undefined })} className="campo-admin h-9 w-24" /></label>
            <p className="pb-2 text-sm text-cinza">Total: <strong className="text-white">{relogio(duracaoProtocolo(c))}</strong></p>
          </div>
        </div>
      )}
      <label className="rotulo">
        Observações do cardio
        <input value={c.observacoes ?? ""} onChange={(e) => set({ observacoes: e.target.value })} placeholder="Ex.: se sentir tontura, reduza a velocidade" className="campo-admin" />
      </label>
    </section>
  );
}

function EditorSubstitutos({ item, original, biblioteca, grupos, onMudar }: { item: ItemPrescrito; original?: ExercicioBiblioteca; biblioteca: ExercicioBiblioteca[]; grupos: GrupoSubstituicao[]; onMudar: (s: SubstitutoPrescrito[]) => void }) {
  const lista = item.substitutos;
  // Exercícios que já aparecem sozinhos para o aluno por estarem no mesmo grupo
  const doGrupo = grupos
    .filter((g) => g.exercicios.includes(item.exercicio_id))
    .map((g) => ({
      ...g,
      nomes: g.exercicios
        .filter((id) => id !== item.exercicio_id && !lista.some((s) => s.exercicio_id === id))
        .map((id) => biblioteca.find((b) => b.id === id && !b.arquivado)?.nome)
        .filter(Boolean),
    }));
  const totalGrupo = new Set(doGrupo.flatMap((g) => g.nomes)).size;
  const set = (k: number, p: Partial<SubstitutoPrescrito>) => onMudar(lista.map((x, z) => (z === k ? { ...x, ...p } : x)));
  // Mesmo grupo muscular / padrão de movimento primeiro
  const parecidos = biblioteca.filter((b) => !b.arquivado && b.id !== item.exercicio_id && original &&
    ((original.grupo_muscular && b.grupo_muscular === original.grupo_muscular) || (original.padrao_movimento && b.padrao_movimento === original.padrao_movimento)));
  const outros = biblioteca.filter((b) => !b.arquivado && b.id !== item.exercicio_id && !parecidos.includes(b));
  return (
    <details open={lista.length > 0 || totalGrupo > 0} className="rounded-lg border border-linha">
      <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold">
        Substituições {lista.length + totalGrupo ? <span className="text-sucesso">· {lista.length + totalGrupo} alternativa{lista.length + totalGrupo === 1 ? "" : "s"}</span> : <span className="font-normal text-cinza">· se a máquina estiver ocupada, quebrada ou indisponível</span>}
      </summary>
      <div className="flex flex-col gap-3 border-t border-linha p-4">
        {doGrupo.map((g) => (
          <p key={g.id} className="rounded-lg border border-verde/50 bg-verde/10 px-3 py-2 text-[14px]">
            Pelo grupo <strong>{g.nome}</strong>, o aluno já pode trocar por: {g.nomes.length ? g.nomes.join(", ") : "nenhum outro exercício"}.
          </p>
        ))}
        {!doGrupo.length && item.exercicio_id && (
          <p className="text-[13px] text-cinza">
            Este exercício não está em nenhum grupo. <Link href="/admin/exercicios/grupos" target="_blank" className="text-white underline">Criar grupos de substituição</Link>
          </p>
        )}
        <p className="text-[13px] text-cinza">
          Abaixo, alternativas só deste treino (aparecem antes das do grupo). A ordem é a prioridade. O aluno escolhe o motivo e vê só as alternativas marcadas para ele. O exercício original continua na ficha.
          {original?.grupo_muscular && <> Sugestões do mesmo grupo ({original.grupo_muscular}) aparecem primeiro.</>}
        </p>
        {lista.map((su, k) => (
          <div key={k} className="flex flex-col gap-2 rounded-lg bg-superficie p-3" aria-label={`Substituição ${k + 1}`}>
            <div className="flex flex-wrap items-end gap-2">
              <span className="pb-2 text-sm font-bold">{k + 1}º</span>
              <label className="rotulo min-w-56 flex-1 text-[11px]">
                Exercício substituto
                <select aria-label={`Exercício substituto ${k + 1}`} value={su.exercicio_id} onChange={(e) => set(k, { exercicio_id: e.target.value })} className="campo-admin h-9">
                  <option value="">Selecione…</option>
                  {parecidos.length > 0 && (
                    <optgroup label="Mesmo grupo / movimento">
                      {parecidos.map((b) => <option key={b.id} value={b.id}>{b.nome}{b.grupo_muscular ? ` · ${b.grupo_muscular}` : ""}</option>)}
                    </optgroup>
                  )}
                  <optgroup label={parecidos.length ? "Outros" : "Biblioteca"}>
                    {outros.map((b) => <option key={b.id} value={b.id}>{b.nome}{b.grupo_muscular ? ` · ${b.grupo_muscular}` : ""}</option>)}
                  </optgroup>
                </select>
              </label>
              <div className="flex gap-1">
                <button type="button" aria-label="Aumentar prioridade" disabled={k === 0} className="botao-secundario h-9 w-9 px-0" onClick={() => onMudar(mover(lista, k, -1))}>↑</button>
                <button type="button" aria-label="Diminuir prioridade" disabled={k === lista.length - 1} className="botao-secundario h-9 w-9 px-0" onClick={() => onMudar(mover(lista, k, 1))}>↓</button>
                <button type="button" aria-label={`Excluir substituição ${k + 1}`} className="botao-perigo h-9 w-9 px-0" onClick={() => onMudar(lista.filter((_, z) => z !== k))}>×</button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-[13px] text-cinza">Vale quando:</span>
              {MOTIVOS.map((m) => (
                <label key={m.valor} className="flex items-center gap-1.5">
                  <input type="checkbox" className="h-4 w-4 accent-[#b4020e]" checked={su.motivos.includes(m.valor)}
                    onChange={(e) => set(k, { motivos: e.target.checked ? [...su.motivos, m.valor] : su.motivos.filter((x) => x !== m.valor) })} />
                  {m.rotulo}
                </label>
              ))}
            </div>
            <input aria-label={`Orientação da substituição ${k + 1}`} value={su.orientacao} onChange={(e) => set(k, { orientacao: e.target.value })} placeholder="Orientação para esta troca (ex.: use 70% da carga do original)" className="campo-admin h-9" />
          </div>
        ))}
        <button type="button" className="botao-secundario self-start h-9 text-sm" onClick={() => onMudar([...lista, { exercicio_id: "", motivos: ["indisponivel", "ocupado", "quebrado"], orientacao: "" }])}>
          + Adicionar alternativa
        </button>
      </div>
    </details>
  );
}

function SeletorExercicio({
  valor,
  biblioteca,
  onEscolher,
  onCriado,
}: {
  valor: string;
  biblioteca: ExercicioBiblioteca[];
  onEscolher: (id: string) => void;
  onCriado: (e: ExercicioBiblioteca) => void;
}) {
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState("");
  const [grupo, setGrupo] = useState("");
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  const visiveis = biblioteca.filter((b) => !b.arquivado || b.id === valor);

  if (criando) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] text-cinza">Novo exercício na biblioteca. A imagem e o vídeo podem ser colocados logo abaixo, em &quot;Imagem e vídeo nesta ficha&quot;.</span>
        <div className="flex flex-wrap gap-2">
          <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do exercício" aria-label="Nome do novo exercício" className="campo-admin flex-1" />
          <input value={grupo} onChange={(e) => setGrupo(e.target.value)} list="grupos-musculares-editor" placeholder="Grupo muscular" aria-label="Grupo muscular do novo exercício" className="campo-admin w-44" />
          <button
            type="button"
            disabled={pendente || !nome.trim()}
            className="botao-primario"
            onClick={() =>
              iniciar(async () => {
                const r = await salvarExercicio({ nome, descricao: null, imagem_path: null, video_path: null, video_url: null, grupo_muscular: grupo });
                if (r.ok && r.id) {
                  onCriado({ id: r.id, nome: nome.trim(), imagem_path: null, video_path: null, video_url: null, grupo_muscular: grupo.trim() || null, padrao_movimento: null, arquivado: false });
                  setCriando(false);
                  setNome("");
                  setGrupo("");
                } else setErro(r.erro ?? "Erro");
              })
            }
          >
            Criar
          </button>
          <button type="button" className="botao-secundario" onClick={() => setCriando(false)}>Cancelar</button>
        </div>
        {erro && <p className="text-sm text-vermelho-texto">{erro}</p>}
      </div>
    );
  }

  return (
    <label className="rotulo">
      Exercício (da biblioteca)
      <div className="flex flex-wrap gap-2">
        <select value={valor} onChange={(e) => onEscolher(e.target.value)} className="campo-admin flex-1">
          <option value="">Selecione…</option>
          {visiveis.map((b) => (
            <option key={b.id} value={b.id}>{b.nome}{b.grupo_muscular ? ` · ${b.grupo_muscular}` : ""}</option>
          ))}
        </select>
        <button type="button" className="botao-secundario" onClick={() => setCriando(true)}>+ Novo</button>
      </div>
    </label>
  );
}

