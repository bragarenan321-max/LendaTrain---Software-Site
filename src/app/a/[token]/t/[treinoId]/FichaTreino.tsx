"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MidiaExercicio } from "@/components/Midia";
import { ESCALA_PSE } from "@/lib/pse";
import { FaixaReps } from "./Repeticoes";
import type { ExercicioSessao, Sessao, SerieSessao } from "@/lib/tipos";

type Valores = { carga: string; repeticoes: string; pse: string };
type Pendentes = { series: Record<string, Valores>; exercicios: Record<string, string>; geral?: string };
type EstadoRede = "salvo" | "salvando" | "offline" | "erro";

const chaveLocal = (sessaoId: string) => `lendatrain:pendente:${sessaoId}`;
const vazio = (): Pendentes => ({ series: {}, exercicios: {} });

const paraTexto = (n: number | null) => (n === null || n === undefined ? "" : String(n).replace(".", ","));
const preenchida = (v: Valores) => v.carga !== "" || v.repeticoes !== "" || v.pse !== "";

function cargaValida(t: string) {
  if (t === "") return true;
  const n = Number(t.replace(",", "."));
  return /^\d{1,4}([.,]\d{1,2})?$/.test(t) && n <= 2000;
}
const repsValida = (t: string) => t === "" || (/^\d{1,4}$/.test(t) && Number(t) <= 1000);

function lerLocal(sessaoId: string): Pendentes {
  try {
    const bruto = localStorage.getItem(chaveLocal(sessaoId));
    if (bruto) return { ...vazio(), ...JSON.parse(bruto) };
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
      series: Object.entries(lote.series).map(([id, v]) => ({ id, carga: v.carga.replace(",", "."), repeticoes: v.repeticoes, pse: v.pse })),
      exercicios: Object.entries(lote.exercicios).map(([id, observacoes]) => ({ id, observacoes })),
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
      for (const [id, v] of Object.entries(lote.exercicios)) if (atual.exercicios[id] === v) delete atual.exercicios[id];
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
      if (status === 409 || status === 403) {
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

export function FichaTreino({ token, sessao }: { token: string; sessao: Sessao }) {
  const router = useRouter();

  // ---------- Estado dos campos (servidor + o que ficou guardado no celular) ----------
  const [valores, setValores] = useState<Record<string, Valores>>(() => {
    const v: Record<string, Valores> = {};
    for (const ex of sessao.exercicios)
      for (const s of ex.series) v[s.id] = { carga: paraTexto(s.carga), repeticoes: paraTexto(s.repeticoes), pse: s.pse === null ? "" : String(s.pse) };
    return v;
  });
  const valoresRef = useRef(valores);
  const [obsEx, setObsEx] = useState<Record<string, string>>(() =>
    Object.fromEntries(sessao.exercicios.map((e) => [e.id, e.observacoes_aluno ?? ""])),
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
      setObsEx((o) => ({ ...o, ...f.exercicios }));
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

  const mudarSerie = useCallback(
    (id: string, campo: keyof Valores, valor: string) => {
      const novo = { ...valoresRef.current[id], [campo]: valor };
      valoresRef.current = { ...valoresRef.current, [id]: novo };
      setValores(valoresRef.current);
      if (cargaValida(novo.carga) && repsValida(novo.repeticoes)) {
        fila().series[id] = novo;
        // PSE é escolha única: salva quase na hora
        agendar(campo === "pse" ? 150 : 700);
      }
    },
    [agendar, fila],
  );

  const mudarObsEx = useCallback(
    (id: string, texto: string) => {
      setObsEx((o) => ({ ...o, [id]: texto }));
      fila().exercicios[id] = texto;
      agendar(1200);
    },
    [agendar, fila],
  );

  // ---------- Progresso ----------
  const todasSeries = useMemo(() => sessao.exercicios.flatMap((e) => e.series.map((s) => ({ ex: e, s }))), [sessao]);
  const feitas = todasSeries.filter(({ s }) => preenchida(valores[s.id])).length;
  const total = todasSeries.length;
  const pct = total ? Math.round((feitas / total) * 100) : 0;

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
            <span className="text-[13px] font-semibold text-cinza">{feitas} de {total} séries</span>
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
        {sessao.exercicios.map((ex, i) => (
          <CartaoExercicio
            key={ex.id}
            ex={ex}
            indice={i}
            valores={valores}
            obs={obsEx[ex.id] ?? ""}
            pendentes={pendentesIds}
            onSerie={mudarSerie}
            onObs={mudarObsEx}
            onSair={() => void enviar()}
          />
        ))}

        <label className="flex flex-col gap-2 text-[15px] font-semibold">
          Observações gerais do treino
          <textarea
            rows={3}
            value={obsGeral}
            onChange={(e) => {
              setObsGeral(e.target.value);
              fila().geral = e.target.value;
              agendar(1200);
            }}
            onBlur={() => void enviar()}
            placeholder="Como foi a sessão hoje?"
            className="campo bg-superficie py-3 text-[16px] font-normal"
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
      </div>

      {confirmando !== null && (
        <ConfirmarFinalizacao
          agora={confirmando}
          sessao={sessao}
          valores={valores}
          feitas={feitas}
          total={total}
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
  const h = Math.floor(seg / 3600);
  const mm = String(Math.floor((seg % 3600) / 60)).padStart(2, "0");
  const ss = String(seg % 60).padStart(2, "0");
  return (
    <span className="font-mono text-[15px] font-bold tabular-nums text-white" aria-label="Tempo de treino">
      ⏱ {h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`}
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

const CartaoExercicio = memo(function CartaoExercicio({
  ex,
  indice,
  valores,
  obs,
  pendentes,
  onSerie,
  onObs,
  onSair,
}: {
  ex: ExercicioSessao;
  indice: number;
  valores: Record<string, Valores>;
  obs: string;
  pendentes: Set<string>;
  onSerie: (id: string, campo: keyof Valores, valor: string) => void;
  onObs: (id: string, texto: string) => void;
  onSair: () => void;
}) {
  return (
    <article className="flex flex-col gap-3.5" aria-labelledby={`ex-${ex.id}`}>
      <TopoExercicio ex={ex} indice={indice} />

      <section className="flex flex-col gap-4 rounded-[18px] border-2 border-vermelho p-4">
        <h2 className="titulo text-[22px] leading-tight text-vermelho-texto">Anotação de cargas e repetições</h2>
        {ex.series.map((s, j) => (
          <LinhaSerie key={s.id} serie={s} n={j + 1} v={valores[s.id]} pendente={pendentes.has(s.id)} onSerie={onSerie} onSair={onSair} />
        ))}
        <label className="flex flex-col gap-1.5 text-[13px] text-cinza">
          Observações deste exercício
          <textarea
            rows={2}
            value={obs}
            onChange={(e) => onObs(ex.id, e.target.value)}
            onBlur={onSair}
            placeholder="Ex.: senti o joelho na última série"
            className="campo py-3 text-[16px]"
          />
        </label>
      </section>
    </article>
  );
});

/** Mídia, nome, séries e faixa de repetições do exercício (usado na prévia e no treino). */
export function TopoExercicio({ ex, indice }: { ex: ExercicioSessao; indice: number }) {
  const orientacoes = [ex.instrucoes, ex.descricao].filter(Boolean);
  const nSeries = `${ex.series.length} série${ex.series.length === 1 ? "" : "s"}`;
  return (
    <>
      <div className="relative overflow-hidden rounded-[18px] border-[3px] border-vermelho bg-cartao">
        <div className="h-[260px]">
          <MidiaExercicio imagem_path={ex.imagem_path} video_path={ex.video_path} video_url={ex.video_url} nome={ex.nome} prioridade={indice === 0} />
        </div>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-[14px] bg-vermelho px-3.5 py-2.5 text-center shadow-lg">
          <p id={`ex-${ex.id}`} className="titulo text-[21px] leading-tight">
            {indice + 1} - {ex.nome}
          </p>
          <div className="mt-1 flex items-baseline justify-center gap-3">
            <span className="text-sm font-semibold">{nSeries}</span>
            {ex.repeticoes && (
              <>
                <span aria-hidden="true" className="h-5 w-px self-center bg-white/50" />
                <FaixaReps valor={ex.repeticoes} tamanho="exercicio" />
              </>
            )}
          </div>
        </div>
      </div>
      {(orientacoes.length > 0 || ex.observacoes_profissional) && (
        <div className="flex flex-col gap-1.5 rounded-xl bg-superficie px-3.5 py-3 text-[14px] leading-relaxed text-[#c8c8c8]">
          {orientacoes.map((o, k) => (
            <p key={k} className="whitespace-pre-wrap">
              {k === 0 && <strong className="text-white">Orientação: </strong>}
              {o}
            </p>
          ))}
          {ex.observacoes_profissional && (
            <p className="whitespace-pre-wrap">
              <strong className="text-white">Observação do treinador: </strong>
              {ex.observacoes_profissional}
            </p>
          )}
        </div>
      )}
    </>
  );
}

function LinhaSerie({
  serie,
  n,
  v,
  pendente,
  onSerie,
  onSair,
}: {
  serie: SerieSessao;
  n: number;
  v: Valores;
  pendente: boolean;
  onSerie: (id: string, campo: keyof Valores, valor: string) => void;
  onSair: () => void;
}) {
  const ident = serie.identificacao || String(n);
  const titulo = serie.nome ? `Série ${ident} — ${serie.nome}` : `Série ${ident}`;
  const cargaOk = cargaValida(v.carga);
  const repsOk = repsValida(v.repeticoes);
  const base = "campo h-[52px] text-[20px] font-bold";
  return (
    <fieldset className="flex flex-col gap-2.5 border-b border-linha pb-4 last:border-b-0 last:pb-0">
      <legend className="sr-only">{titulo}</legend>
      <div className="flex items-center justify-between gap-2">
        <p className="text-base font-bold" aria-hidden="true">{titulo}</p>
        <FaixaReps valor={serie.repeticoes_planejadas} />
      </div>
      {serie.observacoes_planejadas && <p className="-mt-1 text-[13px] text-cinza">{serie.observacoes_planejadas}</p>}
      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-1 text-xs text-cinza">
          Carga (kg)
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="next"
            placeholder="Ex.: 20"
            value={v.carga}
            onChange={(e) => onSerie(serie.id, "carga", e.target.value.replace(/[^\d.,]/g, ""))}
            onBlur={onSair}
            aria-invalid={!cargaOk}
            className={`${base} ${cargaOk ? "" : "border-vermelho-texto"}`}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-cinza">
          Repetições
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            enterKeyHint="next"
            placeholder="Ex.: 10"
            value={v.repeticoes}
            onChange={(e) => onSerie(serie.id, "repeticoes", e.target.value.replace(/\D/g, ""))}
            onBlur={onSair}
            aria-invalid={!repsOk}
            className={`${base} ${repsOk ? "" : "border-vermelho-texto"}`}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-xs text-cinza">
        PSE
        <select
          value={v.pse}
          onChange={(e) => onSerie(serie.id, "pse", e.target.value)}
          className={`campo h-[52px] text-[16px] ${v.pse === "" ? "text-cinza" : "font-semibold"}`}
        >
          <option value="">Selecione a PSE</option>
          {ESCALA_PSE.map((p) => (
            <option key={p.valor} value={p.valor}>
              {p.rotulo ? `${p.valor} — ${p.rotulo}` : p.valor}
            </option>
          ))}
        </select>
      </label>
      {(!cargaOk || !repsOk) && <p className="text-xs text-vermelho-texto">Confira o número digitado.</p>}
      {preenchida(v) && cargaOk && repsOk && (
        <p className={`flex items-center gap-1.5 text-xs font-semibold ${pendente ? "text-cinza" : "text-sucesso"}`}>
          {pendente ? (
            "Salvando…"
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
              Série salva
            </>
          )}
        </p>
      )}
    </fieldset>
  );
}

function ConfirmarFinalizacao({
  agora,
  sessao,
  valores,
  feitas,
  total,
  token,
  enviarPendentes,
  onVoltar,
  onFinalizado,
}: {
  agora: number;
  sessao: Sessao;
  valores: Record<string, Valores>;
  feitas: number;
  total: number;
  token: string;
  enviarPendentes: () => Promise<boolean>;
  onVoltar: () => void;
  onFinalizado: () => void;
}) {
  const [estado, setEstado] = useState<"" | "enviando" | "erro">("");
  const semPse: string[] = [];
  const vazias: string[] = [];
  let exFeitos = 0;
  for (const ex of sessao.exercicios) {
    let algum = false;
    ex.series.forEach((s, j) => {
      const v = valores[s.id];
      const rotulo = `${ex.nome}, série ${s.identificacao || j + 1}`;
      if (preenchida(v)) {
        algum = true;
        if (v.pse === "") semPse.push(rotulo);
      } else vazias.push(rotulo);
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
          <p className="flex justify-between px-4 py-3"><span className="text-cinza">Séries preenchidas</span><strong>{feitas} de {total}</strong></p>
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
            {vazias.length > 0 && <p>{vazias.length === 1 ? "1 série ficou" : `${vazias.length} séries ficaram`} em branco.</p>}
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
