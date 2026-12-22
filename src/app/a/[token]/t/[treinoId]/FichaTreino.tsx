"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CampoPse, Folha } from "@/components/CampoPse";
import { MidiaExercicio } from "@/components/Midia";
import {
  MOTIVOS,
  descansoDaSerie,
  duracaoProtocolo,
  relogio,
  rotuloMotivo,
  textoTempo,
  type ConfigDropset,
  type ConfigMyo,
  type Motivo,
} from "@/lib/prescricao";
import { ultimaVez } from "@/lib/relatorio";
import type { Alternativa, CardioRegistro, ExercicioSessao, Sessao, SerieAnterior, SerieSessao } from "@/lib/tipos";
import { ehValida, textoSeriesExercicio } from "@/lib/volume";
import { FaixaReps } from "./Repeticoes";
import { DescricaoTecnica, MetasSerie, OrientacaoSerie, OrientacoesExercicio, ResumoCardio, SeloTipo, TextoAuto, montarBlocos } from "./partes";
import { EspacoTemporizador, ProvedorTemporizador, avisar, useAgora, useTemporizador } from "./Temporizador";

type Etapa = { carga: string; repeticoes: string };
type Valores = { carga: string; repeticoes: string; pse: string; duracao: string; etapas: Etapa[] };
type Substituicao = { exercicio_id: string; motivo: Motivo } | null;
type CardioCampos = { duracao_min: string; distancia_km: string; fc_media: string; rodadas: string };
type ExPendente = { observacoes?: string; substituicao?: Substituicao; cardio_registro?: CardioRegistro | null };
type Pendentes = { series: Record<string, Valores>; exercicios: Record<string, ExPendente>; geral?: string };
type EstadoRede = "salvo" | "salvando" | "offline" | "erro";

const chaveLocal = (sessaoId: string) => `lendatrain:pendente:${sessaoId}`;
const vazio = (): Pendentes => ({ series: {}, exercicios: {} });

const paraTexto = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));
const paraNumero = (t: string) => (t.trim() === "" ? null : Number(t.replace(",", ".")));
const etapaPreenchida = (e: Etapa) => e.carga !== "" || e.repeticoes !== "";
const preenchida = (v: Valores) => v.carga !== "" || v.repeticoes !== "" || v.pse !== "" || v.duracao !== "" || v.etapas.some(etapaPreenchida);

function cargaValida(t: string) {
  if (t === "") return true;
  const n = Number(t.replace(",", "."));
  return /^\d{1,4}([.,]\d{1,2})?$/.test(t) && n <= 2000;
}
const repsValida = (t: string) => t === "" || (/^\d{1,4}$/.test(t) && Number(t) <= 1000);
const duracaoValida = (t: string) => t === "" || (/^\d{1,4}$/.test(t) && Number(t) <= 7200);
const valoresValidos = (v: Valores) =>
  cargaValida(v.carga) && repsValida(v.repeticoes) && duracaoValida(v.duracao) && v.etapas.every((e) => cargaValida(e.carga) && repsValida(e.repeticoes));

/** Quantas etapas extras a série tem (reduções do dropset ou blocos do myo-reps). */
function nEtapas(s: SerieSessao) {
  if (s.tecnica === "dropset") return (s.tecnica_config as ConfigDropset)?.etapas?.length ?? 0;
  if (s.tecnica === "myoreps") return Number((s.tecnica_config as ConfigMyo)?.blocos) || 0;
  return 0;
}

function valoresIniciais(s: SerieSessao): Valores {
  const n = nEtapas(s);
  return {
    carga: paraTexto(s.carga),
    repeticoes: paraTexto(s.repeticoes),
    pse: s.pse === null ? "" : String(s.pse),
    duracao: paraTexto(s.duracao_seg),
    etapas: Array.from({ length: n }, (_, k) => ({ carga: paraTexto(s.etapas?.[k]?.carga), repeticoes: paraTexto(s.etapas?.[k]?.repeticoes) })),
  };
}

function cardioInicial(r: CardioRegistro | null): CardioCampos {
  return {
    duracao_min: r?.duracao_seg !== undefined ? paraTexto(Math.round((r.duracao_seg / 60) * 10) / 10) : "",
    distancia_km: paraTexto(r?.distancia_km),
    fc_media: paraTexto(r?.fc_media),
    rodadas: paraTexto(r?.rodadas),
  };
}

function cardioParaRegistro(c: CardioCampos): CardioRegistro | null {
  const r: CardioRegistro = {};
  const min = paraNumero(c.duracao_min);
  if (min !== null && Number.isFinite(min)) r.duracao_seg = Math.round(min * 60);
  const km = paraNumero(c.distancia_km);
  if (km !== null && Number.isFinite(km)) r.distancia_km = km;
  const fc = paraNumero(c.fc_media);
  if (fc !== null && Number.isFinite(fc)) r.fc_media = Math.round(fc);
  const rod = paraNumero(c.rodadas);
  if (rod !== null && Number.isFinite(rod)) r.rodadas = Math.round(rod);
  return Object.keys(r).length ? r : null;
}

const cardioCamposValidos = (c: CardioCampos) => {
  const r = cardioParaRegistro(c);
  return !r || ((r.duracao_seg ?? 0) <= 36000 && (r.distancia_km ?? 0) <= 200 && (r.fc_media === undefined || (r.fc_media >= 30 && r.fc_media <= 240)));
};

function lerLocal(sessaoId: string): Pendentes {
  try {
    const bruto = localStorage.getItem(chaveLocal(sessaoId));
    if (bruto) {
      const f = { ...vazio(), ...JSON.parse(bruto) } as Pendentes;
      // Formato antigo: observação do exercício era só um texto; série não tinha duração/etapas
      for (const [id, v] of Object.entries(f.exercicios)) if (typeof v === "string") f.exercicios[id] = { observacoes: v };
      for (const v of Object.values(f.series)) {
        v.duracao ??= "";
        v.etapas ??= [];
      }
      return f;
    }
  } catch {}
  return vazio();
}

/** Fila de envio: guarda no celular o que ainda não chegou ao servidor e envia em lotes. */
class FilaEnvio {
  fila: Pendentes = vazio();
  private enviando = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private tentativas = 0;
  readonly ref = () => this.fila;
  restaurar(f: Pendentes) {
    this.fila = f;
  }

  constructor(
    private token: string,
    private sessaoId: string,
    private aoMudar: (estado: EstadoRede, pendentes: Set<string>) => void,
  ) {}

  private temAlgo(f = this.fila) {
    return Object.keys(f.series).length > 0 || Object.keys(f.exercicios).length > 0 || f.geral !== undefined;
  }

  private ids() {
    const f = this.fila;
    return new Set([...Object.keys(f.series), ...Object.keys(f.exercicios), ...(f.geral !== undefined ? ["geral"] : [])]);
  }

  private guardarLocal() {
    try {
      if (this.temAlgo()) localStorage.setItem(chaveLocal(this.sessaoId), JSON.stringify(this.fila));
      else localStorage.removeItem(chaveLocal(this.sessaoId));
    } catch {}
  }

  agendar(ms = 700) {
    this.guardarLocal();
    this.aoMudar(this.enviando ? "salvando" : "salvo", this.ids());
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.enviar(), ms);
  }

  async enviar(manterAtivo = false): Promise<boolean> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (!this.temAlgo()) {
      if (!this.enviando) this.aoMudar("salvo", this.ids());
      return true;
    }
    if (this.enviando) {
      // Já há um envio em andamento: espera ele terminar e envia o restante
      await new Promise((ok) => setTimeout(ok, 250));
      return this.enviar(manterAtivo);
    }
    this.enviando = true;
    this.aoMudar("salvando", this.ids());
    const lote = JSON.parse(JSON.stringify(this.fila)) as Pendentes;
    const dados: Record<string, unknown> = {
      series: Object.entries(lote.series).map(([id, v]) => ({
        id,
        carga: v.carga.replace(",", "."),
        repeticoes: v.repeticoes,
        pse: v.pse,
        duracao_seg: v.duracao,
        etapas: v.etapas.some(etapaPreenchida) ? v.etapas.map((e) => ({ carga: paraNumero(e.carga), repeticoes: paraNumero(e.repeticoes) })) : null,
      })),
      exercicios: Object.entries(lote.exercicios).map(([id, v]) => ({ id, ...v })),
    };
    if (lote.geral !== undefined) dados.observacoes_gerais = lote.geral;
    try {
      const r = await fetch("/api/aluno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "salvar", token: this.token, sessaoId: this.sessaoId, dados }),
        keepalive: manterAtivo,
      });
      if (!r.ok) {
        const corpo = await r.json().catch(() => ({}));
        throw Object.assign(new Error(corpo.erro ?? "falha"), { status: r.status });
      }
      // Remove da fila apenas o que não mudou durante o envio
      const atual = this.fila;
      for (const [id, v] of Object.entries(lote.series)) if (JSON.stringify(atual.series[id]) === JSON.stringify(v)) delete atual.series[id];
      for (const [id, v] of Object.entries(lote.exercicios)) if (JSON.stringify(atual.exercicios[id]) === JSON.stringify(v)) delete atual.exercicios[id];
      if (lote.geral !== undefined && atual.geral === lote.geral) delete atual.geral;
      this.guardarLocal();
      this.tentativas = 0;
      this.enviando = false;
      if (this.temAlgo()) return this.enviar(manterAtivo);
      this.aoMudar("salvo", this.ids());
      return true;
    } catch (e) {
      this.enviando = false;
      const status = (e as { status?: number }).status;
      if (status === 409 || status === 403 || status === 422) {
        this.aoMudar("erro", this.ids());
        return false;
      }
      this.aoMudar(navigator.onLine ? "erro" : "offline", this.ids());
      // Nova tentativa automática, cada vez mais espaçada
      this.tentativas += 1;
      const espera = Math.min(30000, 1500 * 2 ** Math.min(this.tentativas, 5));
      this.timer = setTimeout(() => void this.enviar(), espera);
      return false;
    }
  }
}

type Acoes = {
  onSerie: (id: string, parcial: Partial<Valores>) => void;
  onObs: (id: string, texto: string) => void;
  onTroca: (id: string, troca: Substituicao) => void;
  onCardio: (id: string, campos: CardioCampos) => void;
  onSair: () => void;
};

export function FichaTreino({ token, sessao }: { token: string; sessao: Sessao }) {
  return (
    <ProvedorTemporizador>
      <Ficha token={token} sessao={sessao} />
    </ProvedorTemporizador>
  );
}

function Ficha({ token, sessao }: { token: string; sessao: Sessao }) {
  const router = useRouter();

  // ---------- Estado dos campos (servidor + o que ficou guardado no celular) ----------
  const [valores, setValores] = useState<Record<string, Valores>>(() => {
    const v: Record<string, Valores> = {};
    for (const ex of sessao.exercicios) for (const s of ex.series) v[s.id] = valoresIniciais(s);
    return v;
  });
  const valoresRef = useRef(valores);
  const [obsEx, setObsEx] = useState<Record<string, string>>(() =>
    Object.fromEntries(sessao.exercicios.map((e) => [e.id, e.observacoes_aluno ?? ""])),
  );
  const [trocas, setTrocas] = useState<Record<string, Substituicao>>(() =>
    Object.fromEntries(sessao.exercicios.map((e) => [e.id, e.substituicao ? { exercicio_id: e.substituicao.exercicio_id, motivo: e.substituicao.motivo } : null])),
  );
  const [cardio, setCardio] = useState<Record<string, CardioCampos>>(() =>
    Object.fromEntries(sessao.exercicios.filter((e) => e.tipo === "cardio").map((e) => [e.id, cardioInicial(e.cardio_registro)])),
  );
  const [obsGeral, setObsGeral] = useState(sessao.observacoes_gerais ?? "");
  const [rede, setRede] = useState<EstadoRede>("salvo");
  const [pendentesIds, setPendentesIds] = useState<Set<string>>(new Set());
  const [confirmando, setConfirmando] = useState<number | null>(null);
  // Acabou de tocar em "Iniciar treino": a ficha entra com uma animação suave (só uma vez)
  const [entrada] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      const sim = sessionStorage.getItem("lendatrain:entrada-animada") === "1";
      sessionStorage.removeItem("lendatrain:entrada-animada");
      return sim;
    } catch {
      return false;
    }
  });

  // ---------- Fila de envio (salvamento automático) ----------
  const [envio] = useState(
    () =>
      new FilaEnvio(token, sessao.id, (estado, ids) => {
        setRede(estado);
        setPendentesIds(ids);
      }),
  );
  const enviar = useCallback((manterAtivo = false) => envio.enviar(manterAtivo), [envio]);
  const agendar = useCallback((ms = 700) => envio.agendar(ms), [envio]);
  const fila = envio.ref;

  // Ao abrir: recupera o que ficou guardado no celular (ex.: internet caiu e a página foi fechada)
  useEffect(() => {
    const local = lerLocal(sessao.id);
    const ids = new Set(sessao.exercicios.flatMap((e) => e.series.map((s) => s.id)));
    const exIds = new Set(sessao.exercicios.map((e) => e.id));
    const f = vazio();
    for (const [id, v] of Object.entries(local.series)) if (ids.has(id)) f.series[id] = v;
    for (const [id, v] of Object.entries(local.exercicios)) if (exIds.has(id)) f.exercicios[id] = v;
    if (local.geral !== undefined) f.geral = local.geral;
    if (Object.keys(f.series).length || Object.keys(f.exercicios).length || f.geral !== undefined) {
      envio.restaurar(f);
      valoresRef.current = { ...valoresRef.current, ...f.series };
      setValores(valoresRef.current);
      for (const [id, v] of Object.entries(f.exercicios)) {
        if (v.observacoes !== undefined) setObsEx((o) => ({ ...o, [id]: v.observacoes! }));
        if (v.substituicao !== undefined) setTrocas((o) => ({ ...o, [id]: v.substituicao! }));
        if (v.cardio_registro !== undefined) setCardio((o) => ({ ...o, [id]: cardioInicial(v.cardio_registro ?? null) }));
      }
      if (f.geral !== undefined) setObsGeral(f.geral);
      agendar(50);
    }
    const online = () => void enviar();
    const oculto = () => {
      if (document.visibilityState === "hidden") void enviar(true);
    };
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", oculto);
    window.addEventListener("pagehide", oculto);
    return () => {
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", oculto);
      window.removeEventListener("pagehide", oculto);
    };
  }, [envio, enviar, agendar, sessao]);

  const onSerie = useCallback(
    (id: string, parcial: Partial<Valores>) => {
      const novo = { ...valoresRef.current[id], ...parcial };
      valoresRef.current = { ...valoresRef.current, [id]: novo };
      setValores(valoresRef.current);
      if (valoresValidos(novo)) {
        fila().series[id] = novo;
        // PSE e cronômetro: salva quase na hora
        agendar("pse" in parcial || "duracao" in parcial ? 150 : 700);
      }
    },
    [agendar, fila],
  );

  const mudarEx = useCallback(
    (id: string, p: ExPendente, ms: number) => {
      fila().exercicios[id] = { ...(fila().exercicios[id] ?? {}), ...p };
      agendar(ms);
    },
    [agendar, fila],
  );

  const acoes = useMemo<Acoes>(
    () => ({
      onSerie,
      onObs: (id, texto) => {
        setObsEx((o) => ({ ...o, [id]: texto }));
        mudarEx(id, { observacoes: texto }, 1200);
      },
      onTroca: (id, troca) => {
        setTrocas((o) => ({ ...o, [id]: troca }));
        mudarEx(id, { substituicao: troca }, 50);
      },
      onCardio: (id, campos) => {
        setCardio((o) => ({ ...o, [id]: campos }));
        if (cardioCamposValidos(campos)) mudarEx(id, { cardio_registro: cardioParaRegistro(campos) }, 700);
      },
      onSair: () => void enviar(),
    }),
    [onSerie, mudarEx, enviar],
  );

  // ---------- Progresso: só séries válidas (e cardios) contam ----------
  const itens = useMemo(
    () =>
      sessao.exercicios.flatMap((e): ({ serie: string } | { cardio: string })[] =>
        e.tipo === "cardio" ? [{ cardio: e.id }] : e.series.filter(ehValida).map((s) => ({ serie: s.id })),
      ),
    [sessao],
  );
  const feitos = itens.filter((it) => ("serie" in it ? preenchida(valores[it.serie]) : !!cardioParaRegistro(cardio[it.cardio]))).length;
  const total = itens.length;
  const pct = total ? Math.round((feitos / total) * 100) : 0;
  const blocos = useMemo(() => montarBlocos(sessao.exercicios), [sessao]);
  const comum = { valores, obsEx, trocas, cardio, pendentes: pendentesIds, acoes, ultimos: sessao.ultimos };

  return (
    <main className="pb-[max(2rem,env(safe-area-inset-bottom))]">
      <header className={`sticky top-0 z-20 flex flex-col gap-2.5 ${entrada ? "lt-entrando-cabecalho" : ""} border-b border-linha bg-preto/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur`}>
        <div className="flex items-center gap-3">
          <Link
            href={`/a/${token}`}
            aria-label="Voltar aos treinos"
            onClick={() => void enviar(true)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-borda"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </Link>
          <h1 className="titulo min-w-0 flex-1 truncate text-[28px] leading-none">{sessao.treino_nome}</h1>
          <div className="flex shrink-0 flex-col items-end">
            <Cronometro inicio={sessao.iniciada_em} />
            <span className="text-[13px] font-semibold text-cinza" aria-label={`${feitos} de ${total} séries válidas`}>{feitos} de {total} válidas</span>
            <IndicadorRede estado={rede} pendentes={pendentesIds.size} />
          </div>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-linha" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso do treino">
          <div className="h-2 rounded-full bg-vermelho transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
      </header>

      <div className={`flex flex-col gap-8 px-4 pt-5 ${entrada ? "lt-entrando" : ""}`}>
        {sessao.exercicios.length === 0 && (
          <p className="rounded-2xl border border-linha bg-superficie p-6 text-center text-cinza">Este treino ainda não tem exercícios.</p>
        )}
        {blocos.map((b) =>
          b.tipo === "biset" ? (
            <CartaoBiset key={b.a.id} a={b.a} b={b.b} indice={b.indice} letra={b.letra} {...comum} />
          ) : b.ex.tipo === "cardio" ? (
            <CartaoCardio key={b.ex.id} ex={b.ex} indice={b.indice} campos={cardio[b.ex.id]} obs={obsEx[b.ex.id] ?? ""} acoes={acoes} />
          ) : (
            <CartaoExercicio key={b.ex.id} ex={b.ex} indice={b.indice} {...comum} />
          ),
        )}

        <label className="flex flex-col gap-2 text-[15px] font-semibold">
          Observações gerais do treino
          <TextoAuto
            value={obsGeral}
            onChange={(e) => {
              setObsGeral(e.target.value);
              fila().geral = e.target.value;
              agendar(1200);
            }}
            onBlur={() => void enviar()}
            placeholder="Como foi a sessão hoje?"
            className="campo min-h-[84px] bg-superficie py-3 text-[16px] font-normal"
          />
        </label>

        <button
          type="button"
          onClick={() => {
            void enviar();
            setConfirmando(Date.now());
          }}
          className="titulo flex h-20 items-center justify-center gap-3 rounded-2xl bg-verde text-[30px] tracking-wide shadow-[0_0_0_3px_rgba(21,163,74,0.25)] active:bg-verde-escuro"
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
          Finalizar treino
        </button>

        <Recomecar token={token} sessaoId={sessao.id} />
        <EspacoTemporizador />
      </div>

      {confirmando !== null && (
        <ConfirmarFinalizacao
          agora={confirmando}
          sessao={sessao}
          valores={valores}
          cardio={cardio}
          enviarPendentes={() => enviar()}
          onVoltar={() => setConfirmando(null)}
          onFinalizado={() => {
            try {
              localStorage.removeItem(chaveLocal(sessao.id));
            } catch {}
            router.replace(`/a/${token}/s/${sessao.id}?novo=1`);
          }}
          token={token}
        />
      )}
    </main>
  );
}

/** Tempo desde "Iniciar treino", atualizado a cada segundo. */
function Cronometro({ inicio }: { inicio: string }) {
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setAgora(Date.now());
    const primeiro = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(primeiro);
      clearInterval(t);
    };
  }, []);
  if (agora === null) return <span className="h-[18px]" />;
  const seg = Math.max(0, Math.floor((agora - new Date(inicio).getTime()) / 1000));
  return (
    <span className="font-mono text-[15px] font-bold tabular-nums text-white" aria-label="Tempo de treino">
      ⏱ {relogio(seg)}
    </span>
  );
}

function IndicadorRede({ estado, pendentes }: { estado: EstadoRede; pendentes: number }) {
  const mapa: Record<EstadoRede, { cor: string; texto: string }> = {
    salvo: { cor: "text-sucesso", texto: "✓ Tudo salvo" },
    salvando: { cor: "text-cinza", texto: "Salvando…" },
    offline: { cor: "text-amber-300", texto: `Sem internet · ${pendentes} guardado${pendentes === 1 ? "" : "s"} no celular` },
    erro: { cor: "text-vermelho-texto", texto: "Falha ao salvar · tentando de novo" },
  };
  const m = estado === "salvo" && pendentes > 0 ? { cor: "text-cinza", texto: "Salvando…" } : mapa[estado];
  return (
    <span role="status" aria-live="polite" className={`text-[11px] font-semibold ${m.cor}`}>
      {m.texto}
    </span>
  );
}

type PropsComuns = {
  valores: Record<string, Valores>;
  obsEx: Record<string, string>;
  trocas: Record<string, Substituicao>;
  cardio: Record<string, CardioCampos>;
  pendentes: Set<string>;
  acoes: Acoes;
  ultimos: Sessao["ultimos"];
};

/** Exercício efetivamente feito: o original ou a alternativa escolhida. */
function exibido(ex: ExercicioSessao, troca: Substituicao): { alt: Alternativa | null; motivo: Motivo | null } {
  if (!troca) return { alt: null, motivo: null };
  return { alt: ex.substitutos.find((s) => s.exercicio_id === troca.exercicio_id) ?? null, motivo: troca.motivo };
}

/** Última vez do exercício que está sendo feito (original ou substituto) e se houve troca. */
const contexto = (ex: ExercicioSessao, s: SerieSessao, troca: Substituicao, ultimos: Sessao["ultimos"]) => ({
  trocado: !!troca,
  ultima: ultimaVez({ ultimos }, ex, s, troca?.exercicio_id ?? ex.exercicio_id),
});

const CartaoExercicio = memo(function CartaoExercicio({ ex, indice, valores, obsEx, trocas, pendentes, acoes, ultimos }: PropsComuns & { ex: ExercicioSessao; indice: number }) {
  return (
    <article className="flex flex-col gap-3.5" aria-labelledby={`ex-${ex.id}`}>
      <TopoExercicio ex={ex} indice={indice} troca={trocas[ex.id] ?? null} onTroca={(t) => acoes.onTroca(ex.id, t)} />
      <section className="flex flex-col gap-4 rounded-[18px] border-2 border-vermelho p-4">
        <h2 className="titulo text-[22px] leading-tight text-vermelho-texto">{ex.tipo === "isometrico" ? "Anotação de tempo e carga" : "Anotação de cargas e repetições"}</h2>
        {ex.series.map((s, j) => (
          <LinhaSerie key={s.id} serie={s} ex={ex} n={j + 1} v={valores[s.id]} pendente={pendentes.has(s.id)} acoes={acoes} {...contexto(ex, s, trocas[ex.id], ultimos)}
            descanso={{ seg: descansoDaSerie(s, ex), rotulo: "Descanso" }} />
        ))}
        <ObsExercicio ex={ex} obs={obsEx[ex.id] ?? ""} acoes={acoes} />
      </section>
    </article>
  );
});

/** Bi-set: os 2 exercícios juntos, com as séries intercaladas por rodada. */
const CartaoBiset = memo(function CartaoBiset({ a, b, indice, letra, valores, obsEx, trocas, pendentes, acoes, ultimos }: PropsComuns & { a: ExercicioSessao; b: ExercicioSessao; indice: number; letra: string }) {
  const rodadas = Math.max(a.series.length, b.series.length);
  const intervalo = a.grupo_intervalo_seg ?? 0;
  const descansoFinal = a.grupo_descanso_seg;
  const nomeA = trocas[a.id] ? exibido(a, trocas[a.id]).alt?.nome ?? a.nome : a.nome;
  const nomeB = trocas[b.id] ? exibido(b, trocas[b.id]).alt?.nome ?? b.nome : b.nome;
  return (
    <article className="flex flex-col gap-3.5 rounded-[22px] border-l-4 border-vermelho pl-3" aria-label={`Bi-set ${letra}`}>
      <div className="flex flex-col gap-1">
        <p className="titulo text-[26px] leading-none text-vermelho-texto">Bi-set {letra}</p>
        <p className="text-[14px] text-[#c8c8c8]">
          Faça 1 série de <strong className="text-white">{letra}1</strong>
          {intervalo > 0 ? <>, descanse <strong className="text-white">{textoTempo(intervalo)}</strong> e faça</> : <> e, sem descanso, </>} 1 série de{" "}
          <strong className="text-white">{letra}2</strong>
          {descansoFinal ? <>. Descanse <strong className="text-white">{textoTempo(descansoFinal)}</strong> e repita.</> : ". Repita."}
        </p>
      </div>
      <TopoExercicio ex={a} indice={indice} rotulo={`${letra}1`} troca={trocas[a.id] ?? null} onTroca={(t) => acoes.onTroca(a.id, t)} />
      <TopoExercicio ex={b} indice={indice + 1} rotulo={`${letra}2`} troca={trocas[b.id] ?? null} onTroca={(t) => acoes.onTroca(b.id, t)} />
      <section className="flex flex-col gap-4 rounded-[18px] border-2 border-vermelho p-4">
        <h2 className="titulo text-[22px] leading-tight text-vermelho-texto">Sequência do bi-set</h2>
        {Array.from({ length: rodadas }, (_, r) => (
          <div key={r} className="flex flex-col gap-3 rounded-2xl bg-superficie/60 p-3" aria-label={`Rodada ${r + 1}`}>
            <p className="text-[12px] font-bold tracking-wide text-cinza uppercase">Rodada {r + 1} de {rodadas}</p>
            {a.series[r] && (
              <LinhaSerie serie={a.series[r]} ex={a} n={r + 1} v={valores[a.series[r].id]} pendente={pendentes.has(a.series[r].id)} acoes={acoes} {...contexto(a, a.series[r], trocas[a.id], ultimos)} prefixo={`${letra}1 · ${nomeA}`}
                descanso={b.series[r] ? { seg: intervalo || null, rotulo: "Intervalo", detalhe: `Próximo: ${letra}2 · ${nomeB}` } : { seg: descansoFinal ?? descansoDaSerie(a.series[r], a), rotulo: "Descanso" }} />
            )}
            {b.series[r] && (
              <LinhaSerie serie={b.series[r]} ex={b} n={r + 1} v={valores[b.series[r].id]} pendente={pendentes.has(b.series[r].id)} acoes={acoes} {...contexto(b, b.series[r], trocas[b.id], ultimos)} prefixo={`${letra}2 · ${nomeB}`}
                descanso={{ seg: descansoFinal ?? descansoDaSerie(b.series[r], b), rotulo: "Descanso", detalhe: r + 1 < rodadas ? `Próximo: rodada ${r + 2}` : undefined }} />
            )}
          </div>
        ))}
        <ObsExercicio ex={a} obs={obsEx[a.id] ?? ""} acoes={acoes} rotulo={`Observações de ${letra}1`} />
        <ObsExercicio ex={b} obs={obsEx[b.id] ?? ""} acoes={acoes} rotulo={`Observações de ${letra}2`} />
      </section>
    </article>
  );
});

function ObsExercicio({ ex, obs, acoes, rotulo = "Observações deste exercício" }: { ex: ExercicioSessao; obs: string; acoes: Acoes; rotulo?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] text-cinza">
      {rotulo}
      <TextoAuto
        value={obs}
        onChange={(e) => acoes.onObs(ex.id, e.target.value)}
        onBlur={acoes.onSair}
        placeholder="Ex.: senti o joelho na última série"
        className="campo min-h-[52px] py-3 text-[16px]"
      />
    </label>
  );
}

/** Mídia, nome, séries e faixa de repetições do exercício, e a troca por uma alternativa. */
export function TopoExercicio({
  ex,
  indice,
  rotulo,
  troca = null,
  onTroca,
}: {
  ex: ExercicioSessao;
  indice: number;
  rotulo?: string;
  troca?: Substituicao;
  onTroca?: (t: Substituicao) => void;
}) {
  const [trocando, setTrocando] = useState(false);
  const { alt, motivo } = exibido(ex, troca);
  const midia = alt ?? ex;
  return (
    <>
      <div className="relative overflow-hidden rounded-[18px] border-[3px] border-vermelho bg-cartao">
        <div className="h-[260px]">
          <MidiaExercicio key={alt?.exercicio_id ?? "original"} imagem_path={midia.imagem_path} video_path={midia.video_path} video_url={midia.video_url} nome={alt?.nome ?? ex.nome} prioridade={indice === 0} />
        </div>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-[14px] bg-vermelho px-3.5 py-2.5 text-center shadow-lg">
          <p id={`ex-${ex.id}`} className="titulo text-[21px] leading-tight">
            {rotulo ?? indice + 1} - {alt?.nome ?? ex.nome}
          </p>
          <div className="mt-1 flex items-baseline justify-center gap-3">
            <span className="text-sm font-semibold">{textoSeriesExercicio(ex)}</span>
            {ex.repeticoes && (
              <>
                <span aria-hidden="true" className="h-5 w-px self-center bg-white/50" />
                <FaixaReps valor={ex.repeticoes} tamanho="exercicio" />
              </>
            )}
          </div>
        </div>
      </div>
      {alt && (
        <div className="flex flex-col gap-1.5 rounded-xl border border-sky-400/40 bg-sky-400/10 px-3.5 py-3 text-[14px]">
          <p>
            <strong>Substituição:</strong> fazendo <strong>{alt.nome}</strong> no lugar de <strong>{ex.nome}</strong> ({rotuloMotivo(motivo).toLowerCase()}).
          </p>
          {alt.grupo_muscular && <p className="text-cinza">Grupo muscular: {alt.grupo_muscular}</p>}
          {motivo === "indisponivel" && (
            <p>Ao finalizar o treino, <strong>{alt.nome}</strong> passa a ser o exercício padrão deste treino e seu profissional é avisado.</p>
          )}
          {alt.orientacao && <p><strong>Orientação do profissional: </strong>{alt.orientacao}</p>}
          {alt.descricao && <p className="text-[#c8c8c8]">{alt.descricao}</p>}
          {onTroca && (
            <button type="button" onClick={() => onTroca(null)} className="self-start py-1 text-[13px] text-cinza underline">Voltar ao exercício original</button>
          )}
        </div>
      )}
      <OrientacoesExercicio ex={ex} />
      {onTroca && !alt && ex.substitutos.length > 0 && (
        <button type="button" onClick={() => setTrocando(true)} className="flex h-12 items-center justify-center gap-2 rounded-xl border border-borda text-[15px] font-semibold">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" /></svg>
          Máquina ocupada ou indisponível? Trocar
        </button>
      )}
      {trocando && onTroca && (
        <EscolherSubstituto ex={ex} onFechar={() => setTrocando(false)} onEscolher={(t) => { onTroca(t); setTrocando(false); }} />
      )}
    </>
  );
}

function EscolherSubstituto({ ex, onFechar, onEscolher }: { ex: ExercicioSessao; onFechar: () => void; onEscolher: (t: Substituicao) => void }) {
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const lista = motivo ? ex.substitutos.filter((s) => s.motivos.includes(motivo)) : [];
  return (
    <Folha titulo="Trocar exercício" onFechar={onFechar}>
      <p className="text-[14px] text-cinza">No lugar de <strong className="text-white">{ex.nome}</strong>. O que aconteceu?</p>
      <div className="grid gap-2" role="group" aria-label="Motivo da troca">
        {MOTIVOS.map((m) => (
          <button key={m.valor} type="button" aria-pressed={motivo === m.valor} onClick={() => setMotivo(m.valor)}
            className={`h-12 rounded-xl border px-4 text-left font-semibold ${motivo === m.valor ? "border-white bg-white/10" : "border-borda"}`}>
            {m.pergunta}
          </button>
        ))}
      </div>
      {motivo && (
        <div className="flex flex-col gap-3">
          <p className="text-[13px] font-bold tracking-wide text-cinza uppercase">Opções de troca</p>
          {!lista.length && <p className="rounded-xl bg-superficie p-3 text-[14px] text-cinza">Não há alternativa cadastrada para este caso. Fale com seu profissional.</p>}
          {lista.map((alt, k) => (
            <article key={alt.exercicio_id} className="overflow-hidden rounded-2xl border border-linha bg-superficie">
              <div className="h-[180px] bg-cartao">
                <MidiaExercicio imagem_path={alt.imagem_path} video_path={alt.video_path} video_url={alt.video_url} nome={alt.nome} />
              </div>
              <div className="flex flex-col gap-1.5 p-3.5 text-[14px]">
                <p className="titulo text-[20px] leading-tight">{k + 1}ª opção · {alt.nome}</p>
                {alt.grupo_muscular && <p className="text-cinza">Grupo muscular: {alt.grupo_muscular}</p>}
                {alt.orientacao && <p><strong>Orientação: </strong>{alt.orientacao}</p>}
                {alt.descricao && <p className="text-[#c8c8c8]">{alt.descricao}</p>}
                <button type="button" onClick={() => onEscolher({ exercicio_id: alt.exercicio_id, motivo })} className="mt-1 h-12 rounded-xl bg-verde font-semibold">
                  Fazer {alt.nome}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </Folha>
  );
}

function BotaoTempo({ seg, rotulo, detalhe, id, cor = "sky" }: { seg: number; rotulo: string; detalhe?: string; id: string; cor?: "sky" | "vermelho" }) {
  const t = useTemporizador();
  const ativo = t.atual?.id === id;
  return (
    <button
      type="button"
      onClick={() => t.iniciar({ id, tipo: "descanso", rotulo, detalhe, total: seg })}
      className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-[14px] font-semibold ${cor === "sky" ? "border-sky-400/50 text-sky-200" : "border-vermelho/60 text-vermelho-texto"} ${ativo ? "bg-sky-400/15" : ""}`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9 2h6" /></svg>
      {rotulo} {textoTempo(seg)}
    </button>
  );
}

/** O que foi feito na última vez, discreto, embaixo do campo. */
function Ultima({ valor, unidade }: { valor: number | null | undefined; unidade: string }) {
  if (valor === null || valor === undefined) return null;
  return <span className="text-[12px] text-cinza">Última: {paraTexto(valor)} {unidade}</span>;
}

function LinhaSerie({
  serie,
  ex,
  n,
  v,
  pendente,
  acoes,
  descanso,
  prefixo,
  trocado,
  ultima,
}: {
  serie: SerieSessao;
  ex: ExercicioSessao;
  n: number;
  v: Valores;
  pendente: boolean;
  acoes: Acoes;
  descanso: { seg: number | null; rotulo: string; detalhe?: string };
  prefixo?: string;
  trocado: boolean;
  ultima: SerieAnterior | null;
}) {
  const t = useTemporizador();
  const ident = serie.identificacao || String(n);
  const titulo = `${prefixo ? `${prefixo} — ` : ""}Série ${ident}${serie.nome ? ` — ${serie.nome}` : ""}`;
  const valida = ehValida(serie);
  const iso = ex.tipo === "isometrico";
  const base = "campo h-[52px] text-[20px] font-bold";
  const ok = valoresValidos(v);
  const set = (p: Partial<Valores>) => acoes.onSerie(serie.id, p);
  const setEtapa = (k: number, p: Partial<Etapa>) => set({ etapas: v.etapas.map((e, z) => (z === k ? { ...e, ...p } : e)) });
  const idIso = `iso-${serie.id}`;
  // Carga sugerida de cada redução do dropset: a % vale sobre a etapa anterior (anotada ou sugerida)
  const cargasDrop: (number | null)[] = [];
  if (serie.tecnica === "dropset") {
    let anterior = paraNumero(v.carga);
    (serie.tecnica_config as ConfigDropset).etapas.forEach((d, k) => {
      const sug = d.carga ?? (d.reducao_pct && anterior !== null && Number.isFinite(anterior) ? Math.round(anterior * (1 - d.reducao_pct / 100) * 2) / 2 : null);
      cargasDrop.push(sug);
      const anotada = paraNumero(v.etapas[k]?.carga ?? "");
      anterior = anotada !== null && Number.isFinite(anotada) ? anotada : sug;
    });
  }

  return (
    <fieldset className={`flex min-w-0 flex-col gap-2.5 border-b border-linha pb-4 last:border-b-0 last:pb-0 ${valida ? "" : "opacity-90"}`}>
      <legend className="sr-only">{titulo}</legend>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          {prefixo && <p className="truncate text-[12px] font-bold text-vermelho-texto uppercase">{prefixo}</p>}
          <p className="text-base font-bold" aria-hidden="true">Série {ident}{serie.nome ? ` — ${serie.nome}` : ""}</p>
          <SeloTipo serie={serie} />
        </div>
        <MetasSerie serie={serie} ex={ex} />
      </div>
      <OrientacaoSerie serie={serie} trocado={trocado} />
      <DescricaoTecnica serie={serie} />
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1">
          <label className="flex flex-col gap-1 text-xs text-cinza">
          {serie.tecnica === "myoreps" ? "Carga (kg) · ativação" : "Carga (kg)"}
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="next"
            placeholder="Ex.: 20"
            value={v.carga}
            onChange={(e) => set({ carga: e.target.value.replace(/[^\d.,]/g, "") })}
            onBlur={acoes.onSair}
            aria-invalid={!cargaValida(v.carga)}
            className={`${base} ${cargaValida(v.carga) ? "" : "border-vermelho-texto"}`}
          />
        </label>
          <Ultima valor={ultima?.carga} unidade="kg" />
        </div>
        {iso ? (
          <div className="flex flex-col gap-1">
          <label className="flex flex-col gap-1 text-xs text-cinza">
            Tempo feito (s)
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              placeholder={serie.tempo_seg ? String(serie.tempo_seg) : "Ex.: 30"}
              value={v.duracao}
              onChange={(e) => set({ duracao: e.target.value.replace(/\D/g, "") })}
              onBlur={acoes.onSair}
              aria-invalid={!duracaoValida(v.duracao)}
              className={`${base} ${duracaoValida(v.duracao) ? "" : "border-vermelho-texto"}`}
            />
          </label>
          <Ultima valor={ultima?.duracao_seg} unidade="s" />
        </div>
        ) : (
          <div className="flex flex-col gap-1">
          <label className="flex flex-col gap-1 text-xs text-cinza">
            {serie.tecnica === "myoreps" ? "Reps · ativação" : serie.tecnica === "dropset" ? "Reps · série principal" : "Repetições"}
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              enterKeyHint="next"
              placeholder="Ex.: 10"
              value={v.repeticoes}
              onChange={(e) => set({ repeticoes: e.target.value.replace(/\D/g, "") })}
              onBlur={acoes.onSair}
              aria-invalid={!repsValida(v.repeticoes)}
              className={`${base} ${repsValida(v.repeticoes) ? "" : "border-vermelho-texto"}`}
            />
          </label>
          <Ultima valor={ultima?.repeticoes} unidade="reps" />
        </div>
        )}
      </div>

      {serie.tecnica && v.etapas.length > 0 && (
        <ol className="flex flex-col gap-2 border-l-2 border-vermelho/60 pl-3" aria-label={serie.tecnica === "dropset" ? "Reduções do dropset" : "Blocos do myo-reps"}>
          {v.etapas.map((e, k) => {
            const drop = serie.tecnica === "dropset" ? (serie.tecnica_config as ConfigDropset).etapas[k] : null;
            const myo = serie.tecnica === "myoreps" ? (serie.tecnica_config as ConfigMyo) : null;
            const ref = drop ? cargasDrop[k] : null;
            const sugestao = drop?.carga ? `${paraTexto(drop.carga)} kg` : ref !== null && ref !== undefined ? `≈ ${paraTexto(ref)} kg` : drop?.reducao_pct ? `-${drop.reducao_pct}%` : "";
            const nome = drop ? `Redução ${k + 1}${drop.reducao_pct ? ` (-${drop.reducao_pct}%)` : ""}` : `Bloco ${k + 1}`;
            const metaReps = drop?.repeticoes || myo?.bloco_reps || "";
            return (
              <li key={k} className="grid grid-cols-[1fr_1fr] gap-2" aria-label={nome}>
                <p className="col-span-2 flex justify-between text-[13px] font-semibold">
                  <span>{nome}</span>
                  <span className="text-cinza">{[sugestao, metaReps && `${metaReps} reps`].filter(Boolean).join(" · ")}</span>
                </p>
                {drop ? (
                  <input aria-label={`${nome}: carga (kg)`} inputMode="decimal" placeholder={sugestao.replace(/[^\d,]/g, "") || "kg"} value={e.carga}
                    onChange={(ev) => setEtapa(k, { carga: ev.target.value.replace(/[^\d.,]/g, "") })} onBlur={acoes.onSair}
                    className={`campo h-11 text-[17px] font-bold ${cargaValida(e.carga) ? "" : "border-vermelho-texto"}`} />
                ) : (
                  <span className="flex items-center text-[13px] text-cinza">Mesma carga</span>
                )}
                <input aria-label={`${nome}: repetições`} inputMode="numeric" placeholder="reps" value={e.repeticoes}
                  onChange={(ev) => setEtapa(k, { repeticoes: ev.target.value.replace(/\D/g, "") })} onBlur={acoes.onSair}
                  className={`campo h-11 text-[17px] font-bold ${repsValida(e.repeticoes) ? "" : "border-vermelho-texto"}`} />
              </li>
            );
          })}
        </ol>
      )}

      <CampoPse valor={v.pse} ultima={ultima?.pse ?? null} onMudar={(p) => set({ pse: p })} />

      <div className="flex flex-wrap items-center gap-2">
        {iso && serie.tempo_seg && (
          <button
            type="button"
            onClick={() =>
              t.iniciar({
                id: idIso,
                tipo: "isometrico",
                rotulo: `Isometria · série ${ident}`,
                detalhe: ex.nome,
                total: serie.tempo_seg!,
                aoTerminar: (seg) => {
                  if (seg > 0) set({ duracao: String(seg) });
                },
              })
            }
            className="flex h-10 items-center gap-1.5 rounded-xl bg-vermelho px-3 text-[14px] font-bold"
          >
            ▶ Cronometrar {serie.tempo_seg} s
          </button>
        )}
        {serie.tecnica === "myoreps" && (
          <BotaoTempo id={`pausa-${serie.id}`} seg={(serie.tecnica_config as ConfigMyo).descanso_seg} rotulo="Pausa" detalhe="Myo-reps: próximo bloco" cor="vermelho" />
        )}
        {serie.tecnica === "dropset" && !!(serie.tecnica_config as ConfigDropset).descanso_seg && (
          <BotaoTempo id={`pausa-${serie.id}`} seg={(serie.tecnica_config as ConfigDropset).descanso_seg!} rotulo="Entre etapas" detalhe="Dropset: próxima redução" cor="vermelho" />
        )}
        {descanso.seg ? <BotaoTempo id={`desc-${serie.id}`} seg={descanso.seg} rotulo={descanso.rotulo} detalhe={descanso.detalhe ?? `${ex.nome} · após a série ${ident}`} /> : null}
      </div>

      {!ok && <p className="text-xs text-vermelho-texto">Confira o número digitado.</p>}
      {preenchida(v) && ok && (
        <p className={`flex items-center gap-1.5 text-xs font-semibold ${pendente ? "text-cinza" : "text-sucesso"}`}>
          {pendente ? (
            "Salvando…"
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
              {valida ? "Série válida salva" : "Série salva (não conta como válida)"}
            </>
          )}
        </p>
      )}
    </fieldset>
  );
}

/** Cardio: prescrição, cronômetro com a etapa atual e o registro do que foi feito. */
function CartaoCardio({ ex, indice, campos, obs, acoes }: { ex: ExercicioSessao; indice: number; campos: CardioCampos; obs: string; acoes: Acoes }) {
  const set = (p: Partial<CardioCampos>) => acoes.onCardio(ex.id, { ...campos, ...p });
  const valido = cardioCamposValidos(campos);
  return (
    <article className="flex flex-col gap-3.5" aria-labelledby={`ex-${ex.id}`}>
      <div className="flex items-center gap-3 rounded-[18px] border-[3px] border-vermelho bg-cartao px-4 py-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-vermelho" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>
        </span>
        <p id={`ex-${ex.id}`} className="titulo text-[22px] leading-tight">{indice + 1} - {ex.nome}</p>
      </div>
      <OrientacoesExercicio ex={ex} />
      <section className="flex flex-col gap-4 rounded-[18px] border-2 border-vermelho p-4">
        <ResumoCardio ex={ex} />
        <ProtocoloCardio ex={ex} onFim={(seg, rodadas) => set({ duracao_min: paraTexto(Math.round((seg / 60) * 10) / 10), rodadas: rodadas === null ? campos.rodadas : String(rodadas) })} />
        <h2 className="titulo text-[20px] leading-tight text-vermelho-texto">O que você fez</h2>
        <div className="grid grid-cols-3 gap-2">
          <label className="flex flex-col gap-1 text-xs text-cinza">
            Tempo (min)
            <input inputMode="decimal" value={campos.duracao_min} onChange={(e) => set({ duracao_min: e.target.value.replace(/[^\d.,]/g, "") })} onBlur={acoes.onSair} className="campo h-[52px] text-[18px] font-bold" placeholder={ex.cardio?.duracao_min ? String(ex.cardio.duracao_min) : "min"} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-cinza">
            Distância (km)
            <input inputMode="decimal" value={campos.distancia_km} onChange={(e) => set({ distancia_km: e.target.value.replace(/[^\d.,]/g, "") })} onBlur={acoes.onSair} className="campo h-[52px] text-[18px] font-bold" placeholder="km" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-cinza">
            FC média
            <input inputMode="numeric" value={campos.fc_media} onChange={(e) => set({ fc_media: e.target.value.replace(/\D/g, "") })} onBlur={acoes.onSair} className="campo h-[52px] text-[18px] font-bold" placeholder="bpm" />
          </label>
        </div>
        {ex.cardio?.modo === "intervalado" && (
          <label className="flex flex-col gap-1 text-xs text-cinza">
            Rodadas completas (de {ex.cardio.rodadas})
            <input inputMode="numeric" value={campos.rodadas} onChange={(e) => set({ rodadas: e.target.value.replace(/\D/g, "") })} onBlur={acoes.onSair} className="campo h-[52px] text-[18px] font-bold" />
          </label>
        )}
        {!valido && <p className="text-xs text-vermelho-texto">Confira os números (FC entre 30 e 240).</p>}
        <ObsExercicio ex={ex} obs={obs} acoes={acoes} />
      </section>
    </article>
  );
}

/** Cronômetro do cardio: contínuo (regressivo) ou intervalado (etapa atual, rodada e tempo restante). */
function ProtocoloCardio({ ex, onFim }: { ex: ExercicioSessao; onFim: (segundos: number, rodadas: number | null) => void }) {
  const c = ex.cardio!;
  const intervalado = c.modo === "intervalado" && (c.intervalos?.length ?? 0) > 0;
  const total = intervalado ? duracaoProtocolo(c) : c.duracao_min ? Math.round(c.duracao_min * 60) : 0;
  const [rel, setRel] = useState<{ inicio: number | null; acumulado: number; ativo: boolean }>({ inicio: null, acumulado: 0, ativo: false });
  const rodando = rel.inicio !== null;
  const agora = useAgora(rodando);
  // "agora" pode estar um instante atrasado logo após iniciar: nunca deixa o tempo ficar negativo
  const decorrido = Math.max(0, rel.acumulado + (rel.inicio !== null ? (agora - rel.inicio) / 1000 : 0));
  const fim = total > 0 && decorrido >= total;

  // Etapa atual do protocolo
  let etapa: { nome: string; restante: number; rodada: number; info: string; proxima?: string } | null = null;
  let rodadasCompletas = 0;
  if (intervalado) {
    const ciclo = duracaoProtocolo({ ...c, rodadas: 1 });
    const r = Math.min(c.rodadas ?? 1, Math.floor(decorrido / ciclo));
    rodadasCompletas = r;
    let t = decorrido - r * ciclo;
    const lista = c.intervalos!;
    for (let k = 0; k < lista.length; k++) {
      if (t < lista[k].duracao_seg || k === lista.length - 1) {
        const prox = lista[k + 1] ?? (r + 1 < (c.rodadas ?? 1) ? lista[0] : undefined);
        etapa = {
          nome: lista[k].nome,
          restante: Math.max(0, lista[k].duracao_seg - t),
          rodada: Math.min(r + 1, c.rodadas ?? 1),
          info: [lista[k].intensidade, lista[k].velocidade, lista[k].inclinacao].filter(Boolean).join(" · "),
          proxima: prox ? `${prox.nome} (${textoTempo(prox.duracao_seg)})` : undefined,
        };
        break;
      }
      t -= lista[k].duracao_seg;
    }
  }

  // Aviso a cada troca de etapa e ao terminar
  const chave = fim ? "fim" : etapa ? `${etapa.rodada}-${etapa.nome}` : "";
  const ultima = useRef("");
  useEffect(() => {
    if (!rodando || !chave || ultima.current === chave) return;
    if (ultima.current) avisar(chave === "fim");
    ultima.current = chave;
    if (chave === "fim") {
      // Para o relógio e registra o protocolo completo
      setTimeout(() => {
        setRel({ inicio: null, acumulado: total, ativo: true });
        onFim(total, intervalado ? (c.rodadas ?? null) : null);
      }, 0);
    }
  }, [chave, rodando, total, intervalado, c.rodadas, onFim]);

  const iniciar = () => {
    ultima.current = "";
    setRel({ inicio: Date.now(), acumulado: 0, ativo: true });
  };
  const pausar = () => setRel((r) => ({ ...r, inicio: null, acumulado: decorrido }));
  const continuar = () => setRel((r) => ({ ...r, inicio: Date.now() }));
  const encerrar = () => {
    setRel({ inicio: null, acumulado: 0, ativo: false });
    onFim(Math.round(decorrido), intervalado ? rodadasCompletas : null);
  };

  if (!rel.ativo)
    return (
      <button type="button" onClick={iniciar} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-vermelho text-[18px] font-bold">
        ▶ {intervalado ? "Iniciar protocolo" : total ? `Iniciar ${textoTempo(total)}` : "Iniciar cronômetro"}
      </button>
    );

  return (
    <div role="timer" aria-label="Cronômetro do cardio" className="flex flex-col gap-3 rounded-2xl border-2 border-vermelho bg-black p-4">
      {fim ? (
        <p className="titulo text-center text-[28px] text-sucesso">Cardio concluído!</p>
      ) : intervalado && etapa ? (
        <>
          <div className="flex items-baseline justify-between">
            <p className="text-[12px] font-bold tracking-wide text-cinza uppercase">Rodada {etapa.rodada} de {c.rodadas}</p>
            <p className="text-[12px] text-cinza">Restante total {relogio(total - decorrido)}</p>
          </div>
          <p className="titulo text-center text-[34px] leading-none text-vermelho-texto" aria-live="polite">{etapa.nome}</p>
          {etapa.info && <p className="text-center text-[15px] font-semibold">{etapa.info}</p>}
          <p className="text-center font-mono text-[64px] leading-none font-bold tabular-nums">{relogio(Math.ceil(etapa.restante))}</p>
          {etapa.proxima && <p className="text-center text-[13px] text-cinza">Depois: {etapa.proxima}</p>}
        </>
      ) : (
        <>
          <p className="text-center text-[12px] font-bold tracking-wide text-cinza uppercase">{total ? "Tempo restante" : "Tempo decorrido"}</p>
          <p className="text-center font-mono text-[64px] leading-none font-bold tabular-nums">{relogio(total ? Math.ceil(total - decorrido) : decorrido)}</p>
        </>
      )}
      {total > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-linha">
          <div className="h-1.5 bg-vermelho" style={{ width: `${Math.min(100, (decorrido / total) * 100)}%` }} />
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {rodando ? (
          <button type="button" onClick={pausar} className="h-12 rounded-xl border border-borda font-semibold">Pausar</button>
        ) : (
          <button type="button" onClick={continuar} disabled={fim} className="h-12 rounded-xl bg-verde font-semibold disabled:opacity-40">Continuar</button>
        )}
        <button type="button" onClick={iniciar} className="h-12 rounded-xl border border-borda font-semibold">Reiniciar</button>
        <button type="button" onClick={encerrar} className="h-12 rounded-xl border border-vermelho/60 font-semibold text-vermelho-texto">Encerrar</button>
      </div>
    </div>
  );
}

function ConfirmarFinalizacao({
  agora,
  sessao,
  valores,
  cardio,
  token,
  enviarPendentes,
  onVoltar,
  onFinalizado,
}: {
  agora: number;
  sessao: Sessao;
  valores: Record<string, Valores>;
  cardio: Record<string, CardioCampos>;
  token: string;
  enviarPendentes: () => Promise<boolean>;
  onVoltar: () => void;
  onFinalizado: () => void;
}) {
  const [estado, setEstado] = useState<"" | "enviando" | "erro">("");
  const semPse: string[] = [];
  const vazias: string[] = [];
  let exFeitos = 0;
  let validasFeitas = 0;
  let validasTotal = 0;
  let outrasFeitas = 0;
  for (const ex of sessao.exercicios) {
    if (ex.tipo === "cardio") {
      if (cardioParaRegistro(cardio[ex.id])) exFeitos++;
      else vazias.push(ex.nome);
      continue;
    }
    let algum = false;
    ex.series.forEach((s, j) => {
      const v = valores[s.id];
      const rotulo = `${ex.nome}, série ${s.identificacao || j + 1}`;
      const valida = ehValida(s);
      if (valida) validasTotal++;
      if (preenchida(v)) {
        algum = true;
        if (valida) validasFeitas++;
        else outrasFeitas++;
        if (v.pse === "" && valida) semPse.push(rotulo);
      } else if (valida) vazias.push(rotulo);
    });
    if (algum) exFeitos++;
  }
  const minutos = Math.max(0, Math.round((agora - new Date(sessao.iniciada_em).getTime()) / 60000));

  async function confirmar() {
    setEstado("enviando");
    const ok = await enviarPendentes();
    if (!ok) {
      setEstado("erro");
      return;
    }
    try {
      const r = await fetch("/api/aluno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "finalizar", token, sessaoId: sessao.id }),
      });
      if (!r.ok) throw new Error();
      onFinalizado();
    } catch {
      setEstado("erro");
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="titulo-finalizar">
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-t-3xl border-t-4 border-vermelho bg-[#0d0d0d] px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-3xl">
        <h2 id="titulo-finalizar" className="titulo text-[34px] leading-none">Finalizar {sessao.treino_nome}?</h2>
        <div className="flex flex-col divide-y divide-linha rounded-2xl bg-superficie">
          <p className="flex justify-between px-4 py-3"><span className="text-cinza">Exercícios</span><strong>{exFeitos} de {sessao.exercicios.length}</strong></p>
          <p className="flex justify-between px-4 py-3"><span className="text-cinza">Séries válidas</span><strong>{validasFeitas} de {validasTotal}</strong></p>
          {outrasFeitas > 0 && (
            <p className="flex justify-between px-4 py-3"><span className="text-cinza">Aquecimento / preparo / extra</span><strong>{outrasFeitas}</strong></p>
          )}
          <p className="flex justify-between px-4 py-3"><span className="text-cinza">Duração</span><strong>{minutos} min</strong></p>
        </div>
        {(semPse.length > 0 || vazias.length > 0) && (
          <div className="flex flex-col gap-2 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-100">
            {semPse.length > 0 && (
              <p>
                {semPse.length === 1 ? "1 série está" : `${semPse.length} séries estão`} sem PSE: <strong>{semPse.slice(0, 4).join("; ")}</strong>
                {semPse.length > 4 ? "…" : ""}
              </p>
            )}
            {vazias.length > 0 && <p>{vazias.length === 1 ? "1 item ficou" : `${vazias.length} itens ficaram`} em branco.</p>}
            <p>Você pode voltar e completar ou finalizar assim mesmo.</p>
          </div>
        )}
        {estado === "erro" && (
          <p role="alert" className="text-sm text-vermelho-texto">Sem conexão para finalizar. Seus dados estão guardados; tente de novo quando a internet voltar.</p>
        )}
        <button type="button" disabled={estado === "enviando"} onClick={confirmar} className="titulo flex h-16 items-center justify-center rounded-2xl bg-verde text-[24px] active:bg-verde-escuro disabled:opacity-60">
          {estado === "enviando" ? "Salvando…" : "Confirmar e gerar PDF"}
        </button>
        <button type="button" onClick={onVoltar} className="h-14 rounded-2xl border border-borda text-base font-semibold">
          Voltar e completar
        </button>
      </div>
    </div>
  );
}

function Recomecar({ token, sessaoId }: { token: string; sessaoId: string }) {
  const [pendente, setPendente] = useState(false);
  return (
    <button
      type="button"
      disabled={pendente}
      className="self-center py-2 text-sm text-cinza underline"
      onClick={async () => {
        if (!confirm("Apagar tudo o que foi anotado neste treino e começar do zero?")) return;
        setPendente(true);
        try {
          localStorage.removeItem(chaveLocal(sessaoId));
        } catch {}
        await fetch("/api/aluno", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ acao: "descartar", token, sessaoId }),
        }).catch(() => null);
        window.location.reload();
      }}
    >
      Recomeçar este treino do zero
    </button>
  );
}
