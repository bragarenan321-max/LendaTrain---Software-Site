"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { MidiaExercicio } from "@/components/Midia";
import { DIAS_CURTOS } from "@/lib/datas";
import { urlMidia } from "@/lib/midia";
import { enviarImagem } from "@/lib/upload";
import { salvarExercicio, salvarTreino, type PayloadTreino } from "../../actions";

export type ExercicioBiblioteca = {
  id: string;
  nome: string;
  imagem_path: string | null;
  video_path: string | null;
  video_url: string | null;
  arquivado: boolean;
};

type Serie = { id: string; nome: string; identificacao: string; repeticoes: string; observacoes: string };
export type ItemTreino = {
  id: string;
  exercicio_id: string;
  repeticoes: string;
  instrucoes: string;
  observacoes: string;
  series: Serie[];
};
type Estado = { id: string; nome: string; capa_path: string | null; dias_semana: number[]; exercicios: ItemTreino[] };

const SUGESTOES_SERIE = ["Preparo", "Aproximação", "Série válida", "Top set", "Back-off", "Drop set", "Série máxima"];

function mover<T>(lista: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= lista.length) return lista;
  const nova = [...lista];
  [nova[i], nova[j]] = [nova[j], nova[i]];
  return nova;
}

const novaSerie = (anterior?: Serie, n = 1): Serie => ({
  id: crypto.randomUUID(),
  nome: anterior?.nome ?? "Série válida",
  identificacao: String(n),
  repeticoes: anterior?.repeticoes ?? "",
  observacoes: "",
});

export function EditorTreino({ inicial, biblioteca: bibliotecaInicial, fichaId }: { inicial: Estado; biblioteca: ExercicioBiblioteca[]; fichaId: string }) {
  const [estado, setEstado] = useState<Estado>(inicial);
  const [salvo, setSalvo] = useState(JSON.stringify(inicial));
  const [biblioteca, setBiblioteca] = useState(bibliotecaInicial);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [enviandoCapa, setEnviandoCapa] = useState(false);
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

  const set = (parcial: Partial<Estado>) => setEstado((e) => ({ ...e, ...parcial }));
  const setItem = (i: number, parcial: Partial<ItemTreino>) =>
    setEstado((e) => ({ ...e, exercicios: e.exercicios.map((x, k) => (k === i ? { ...x, ...parcial } : x)) }));
  const setSerie = (i: number, j: number, parcial: Partial<Serie>) =>
    setItem(i, { series: estado.exercicios[i].series.map((s, k) => (k === j ? { ...s, ...parcial } : s)) });

  function salvar() {
    setMsg(null);
    const payload: PayloadTreino = { ...estado, nome: estado.nome.trim().toUpperCase() };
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
    setEnviandoCapa(true);
    setMsg(null);
    try {
      const path = await enviarImagem("capas", arquivo, 1200);
      set({ capa_path: path });
    } catch (e) {
      setMsg({ tipo: "erro", texto: (e as Error).message });
    } finally {
      setEnviandoCapa(false);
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
          repeticoes: "",
          instrucoes: "",
          observacoes: "",
          series: [novaSerie({ id: "", nome: "Preparo", identificacao: "", repeticoes: "", observacoes: "" }, 1), novaSerie(undefined, 2), novaSerie(undefined, 3)],
        },
      ],
    }));
  }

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
            {enviandoCapa && <span className="absolute inset-0 flex items-center justify-center bg-black/70 text-sm">Enviando…</span>}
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
          const ex = porId.get(item.exercicio_id);
          return (
            <li key={item.id} className="cartao-admin flex flex-col gap-5 border-l-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="titulo text-2xl text-vermelho-texto">
                  {i + 1} · {ex?.nome ?? "Escolha o exercício"}
                </span>
                <div className="flex gap-1">
                  <button type="button" aria-label="Mover exercício para cima" disabled={i === 0} className="botao-secundario h-9 px-3"
                    onClick={() => set({ exercicios: mover(estado.exercicios, i, -1) })}>↑</button>
                  <button type="button" aria-label="Mover exercício para baixo" disabled={i === estado.exercicios.length - 1} className="botao-secundario h-9 px-3"
                    onClick={() => set({ exercicios: mover(estado.exercicios, i, 1) })}>↓</button>
                  <button type="button" className="botao-perigo h-9 px-3"
                    onClick={() => {
                      if (confirm("Remover este exercício do treino?")) set({ exercicios: estado.exercicios.filter((_, k) => k !== i) });
                    }}>Remover</button>
                </div>
              </div>

              <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
                <div className="aspect-square overflow-hidden rounded-xl border border-linha bg-[#111]">
                  {ex ? (
                    <MidiaExercicio imagem_path={ex.imagem_path} video_path={ex.video_path} video_url={ex.video_url} nome={ex.nome} />
                  ) : (
                    <div className="flex h-full items-center justify-center p-4 text-center text-sm text-cinza-escuro">Prévia da imagem ou vídeo</div>
                  )}
                </div>
                <div className="flex flex-col gap-4">
                  <SeletorExercicio
                    valor={item.exercicio_id}
                    biblioteca={biblioteca}
                    onEscolher={(id) => setItem(i, { exercicio_id: id })}
                    onCriado={(novo) => {
                      setBiblioteca((b) => [...b, novo].sort((a, z) => a.nome.localeCompare(z.nome)));
                      setItem(i, { exercicio_id: novo.id });
                    }}
                  />
                  <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
                    <label className="rotulo">
                      Faixa de repetições
                      <input value={item.repeticoes} onChange={(e) => setItem(i, { repeticoes: e.target.value })} placeholder="Ex.: 6–8" className="campo-admin" />
                    </label>
                    <label className="rotulo">
                      Instruções / descrição
                      <input value={item.instrucoes} onChange={(e) => setItem(i, { instrucoes: e.target.value })} placeholder="Ex.: desça até a coxa ficar paralela ao chão" className="campo-admin" />
                    </label>
                  </div>
                  <label className="rotulo">
                    Observações do profissional
                    <input value={item.observacoes} onChange={(e) => setItem(i, { observacoes: e.target.value })} placeholder="Ex.: descanso de 2 min entre as séries válidas" className="campo-admin" />
                  </label>
                </div>
              </div>

              {/* Séries personalizadas */}
              <div className="flex flex-col gap-2">
                <p className="text-[13px] font-semibold tracking-wide text-cinza uppercase">
                  Séries · {item.series.length} · nomes livres
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-separate border-spacing-y-1.5 text-left">
                    <thead>
                      <tr className="text-[12px] text-cinza">
                        <th className="w-20 font-medium">Ordem</th>
                        <th className="w-20 font-medium">Nº / ID</th>
                        <th className="font-medium">Nome da série</th>
                        <th className="w-32 font-medium">Reps planejadas</th>
                        <th className="font-medium">Observação</th>
                        <th className="w-10"><span className="sr-only">Remover</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {item.series.map((s, j) => (
                        <tr key={s.id}>
                          <td>
                            <div className="flex gap-1">
                              <button type="button" aria-label="Subir série" disabled={j === 0} className="botao-secundario h-9 w-9 px-0"
                                onClick={() => setItem(i, { series: mover(item.series, j, -1) })}>↑</button>
                              <button type="button" aria-label="Descer série" disabled={j === item.series.length - 1} className="botao-secundario h-9 w-9 px-0"
                                onClick={() => setItem(i, { series: mover(item.series, j, 1) })}>↓</button>
                            </div>
                          </td>
                          <td className="pr-2">
                            <input aria-label="Número ou identificação da série" value={s.identificacao} onChange={(e) => setSerie(i, j, { identificacao: e.target.value })} className="campo-admin h-9 text-center" />
                          </td>
                          <td className="pr-2">
                            <input aria-label="Nome da série" list="sugestoes-serie" value={s.nome} onChange={(e) => setSerie(i, j, { nome: e.target.value })} placeholder="Ex.: Top set" className="campo-admin h-9 font-semibold" />
                          </td>
                          <td className="pr-2">
                            <input aria-label="Repetições planejadas" value={s.repeticoes} onChange={(e) => setSerie(i, j, { repeticoes: e.target.value })} placeholder="8–10" className="campo-admin h-9" />
                          </td>
                          <td className="pr-2">
                            <input aria-label="Observação da série" value={s.observacoes} onChange={(e) => setSerie(i, j, { observacoes: e.target.value })} placeholder="Opcional" className="campo-admin h-9" />
                          </td>
                          <td>
                            <button type="button" aria-label="Excluir série" className="botao-perigo h-9 w-9 px-0"
                              onClick={() => setItem(i, { series: item.series.filter((_, k) => k !== j) })}>×</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div>
                  <button type="button" className="botao-secundario h-9 text-sm"
                    onClick={() => setItem(i, { series: [...item.series, novaSerie(item.series.at(-1), item.series.length + 1)] })}>
                    + Adicionar série
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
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
            {msg?.texto ?? (alterado ? "Há alterações não salvas." : "Tudo salvo.")}
          </p>
          <div className="flex gap-2">
            <Link href={`/admin/fichas/${fichaId}`} className="botao-secundario">Voltar à ficha</Link>
            <button type="button" onClick={salvar} disabled={pendente || !alterado || enviandoCapa} className="botao-primario min-w-40">
              {pendente ? "Salvando…" : "Salvar alterações"}
            </button>
          </div>
        </div>
      </div>
    </div>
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
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  const visiveis = biblioteca.filter((b) => !b.arquivado || b.id === valor);

  if (criando) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] text-cinza">Novo exercício na biblioteca (imagem e vídeo podem ser adicionados depois, na biblioteca)</span>
        <div className="flex flex-wrap gap-2">
          <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do exercício" aria-label="Nome do novo exercício" className="campo-admin flex-1" />
          <button
            type="button"
            disabled={pendente || !nome.trim()}
            className="botao-primario"
            onClick={() =>
              iniciar(async () => {
                const r = await salvarExercicio({ nome, descricao: null, imagem_path: null, video_path: null, video_url: null });
                if (r.ok && r.id) {
                  onCriado({ id: r.id, nome: nome.trim(), imagem_path: null, video_path: null, video_url: null, arquivado: false });
                  setCriando(false);
                  setNome("");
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
            <option key={b.id} value={b.id}>{b.nome}</option>
          ))}
        </select>
        <button type="button" className="botao-secundario" onClick={() => setCriando(true)}>+ Novo</button>
      </div>
    </label>
  );
}
