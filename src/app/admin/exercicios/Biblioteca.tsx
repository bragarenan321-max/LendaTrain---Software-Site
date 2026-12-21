"use client";

import { useMemo, useState, useTransition } from "react";
import { MidiaExercicio } from "@/components/Midia";
import { CamposMidia, linkDeVideoInvalido } from "@/components/CamposMidia";
import { GRUPOS_MUSCULARES, PADROES_MOVIMENTO } from "@/lib/prescricao";
import { arquivarExercicio, excluirExercicio, salvarExercicio, type DadosExercicio } from "../actions";

type Exercicio = DadosExercicio & { id: string; arquivado: boolean };

const VAZIO: DadosExercicio = { nome: "", descricao: "", imagem_path: null, video_path: null, video_url: "", grupo_muscular: "", padrao_movimento: "" };

export function Biblioteca({ exercicios, usos }: { exercicios: Exercicio[]; usos: Record<string, number> }) {
  const [busca, setBusca] = useState("");
  const [verArquivados, setVerArquivados] = useState(false);
  const [editando, setEditando] = useState<DadosExercicio | null>(null);
  const lista = useMemo(() => {
    const t = busca.trim().toLocaleLowerCase("pt-BR");
    return exercicios.filter((e) => (verArquivados ? e.arquivado : !e.arquivado) && (!t || e.nome.toLocaleLowerCase("pt-BR").includes(t)));
  }, [busca, exercicios, verArquivados]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar exercício" aria-label="Buscar exercício" className="campo-admin max-w-sm flex-1" />
        <label className="flex items-center gap-2 px-2 text-sm text-cinza">
          <input type="checkbox" checked={verArquivados} onChange={(e) => setVerArquivados(e.target.checked)} className="accent-[#b4020e]" />
          Ver arquivados
        </label>
        <button type="button" className="botao-primario ml-auto" onClick={() => setEditando({ ...VAZIO })}>+ Novo exercício</button>
      </div>

      {editando && <FormExercicio key={editando.id ?? "novo"} inicial={editando} onFechar={() => setEditando(null)} />}

      {!lista.length ? (
        <p className="cartao-admin text-cinza">{exercicios.length ? "Nenhum exercício encontrado." : "A biblioteca está vazia. Cadastre o primeiro exercício."}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {lista.map((e) => (
            <li key={e.id} className="flex flex-col overflow-hidden rounded-xl border border-linha bg-superficie">
              <div className="aspect-video bg-[#111]">
                <MidiaExercicio imagem_path={e.imagem_path} video_path={e.video_path} video_url={e.video_url} nome={e.nome} />
              </div>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <p className="font-semibold">{e.nome}</p>
                {(e.grupo_muscular || e.padrao_movimento) && (
                  <p className="text-[13px] text-cinza">{[e.grupo_muscular, e.padrao_movimento].filter(Boolean).join(" · ")}</p>
                )}
                <p className="text-[13px] text-cinza">
                  {usos[e.id] ? `Usado em ${usos[e.id]} treino${usos[e.id] > 1 ? "s" : ""}` : "Não usado em treinos"}
                  {e.video_path ? " · vídeo enviado" : e.video_url ? " · vídeo por link" : ""}
                </p>
                <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
                  <button type="button" className="botao-secundario h-9 px-3 text-sm" onClick={() => { setEditando(e); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Editar</button>
                  <AcoesExercicio exercicio={e} usado={!!usos[e.id]} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AcoesExercicio({ exercicio, usado }: { exercicio: Exercicio; usado: boolean }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  return (
    <>
      <button type="button" disabled={pendente} className="botao-secundario h-9 px-3 text-sm"
        onClick={() => iniciar(async () => void (await arquivarExercicio(exercicio.id, !exercicio.arquivado)))}>
        {exercicio.arquivado ? "Restaurar" : "Arquivar"}
      </button>
      {!usado && (
        <button type="button" disabled={pendente} className="botao-perigo h-9 px-3 text-sm"
          onClick={() => {
            if (!confirm(`Excluir "${exercicio.nome}" da biblioteca?`)) return;
            iniciar(async () => {
              const r = await excluirExercicio(exercicio.id);
              if (!r.ok) setErro(r.erro ?? "Erro");
            });
          }}>
          Excluir
        </button>
      )}
      {erro && <p className="w-full text-sm text-vermelho-texto">{erro}</p>}
    </>
  );
}

function FormExercicio({ inicial, onFechar }: { inicial: DadosExercicio; onFechar: () => void }) {
  const [dados, setDados] = useState<DadosExercicio>({
    ...inicial,
    descricao: inicial.descricao ?? "",
    grupo_muscular: inicial.grupo_muscular ?? "",
    padrao_movimento: inicial.padrao_movimento ?? "",
  });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  const set = (p: Partial<DadosExercicio>) => setDados((d) => ({ ...d, ...p }));
  const linkInvalido = linkDeVideoInvalido(dados);

  function salvar() {
    setErro("");
    iniciar(async () => {
      const r = await salvarExercicio(dados);
      if (r.ok) onFechar();
      else setErro(r.erro ?? "Erro ao salvar.");
    });
  }

  return (
    <section className="cartao-admin grid gap-6 border-vermelho lg:grid-cols-[1fr_340px]" aria-label="Formulário do exercício">
      <div className="flex flex-col gap-4">
        <h2 className="titulo text-2xl text-vermelho-texto">{inicial.id ? "Editar exercício" : "Novo exercício"}</h2>
        <label className="rotulo">
          Nome do exercício *
          <input autoFocus value={dados.nome} onChange={(e) => set({ nome: e.target.value })} placeholder="Ex.: Passada no Smith" className="campo-admin" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="rotulo">
            <span>Grupo muscular</span>
            <input list="grupos-musculares" value={dados.grupo_muscular ?? ""} onChange={(e) => set({ grupo_muscular: e.target.value })} placeholder="Ex.: Quadríceps" className="campo-admin" />
          </label>
          <label className="rotulo">
            <span>Padrão de movimento</span>
            <input list="padroes-movimento" value={dados.padrao_movimento ?? ""} onChange={(e) => set({ padrao_movimento: e.target.value })} placeholder="Ex.: Agachar" className="campo-admin" />
          </label>
        </div>
        <datalist id="grupos-musculares">
          {GRUPOS_MUSCULARES.map((g) => <option key={g} value={g} />)}
        </datalist>
        <datalist id="padroes-movimento">
          {PADROES_MOVIMENTO.map((g) => <option key={g} value={g} />)}
        </datalist>
        <p className="-mt-2 text-[13px] text-cinza">Usados para sugerir substituições parecidas e mostrados ao aluno.</p>
        <label className="rotulo">
          <span>Descrição / instruções gerais</span>
          <textarea value={dados.descricao ?? ""} onChange={(e) => set({ descricao: e.target.value })} rows={3} className="campo-admin h-auto resize-none py-2" placeholder="Aparece para o aluno junto do exercício" />
        </label>

        <CamposMidia valor={dados} onMudar={(v) => set(v)} onEnviando={setEnviando} />

        {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
        <div className="flex gap-2">
          <button type="button" disabled={pendente || enviando || !dados.nome.trim() || linkInvalido} onClick={salvar} className="botao-primario">
            {pendente ? "Salvando…" : "Salvar exercício"}
          </button>
          <button type="button" onClick={onFechar} className="botao-secundario">Cancelar</button>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-cinza">Prévia (como o aluno verá)</span>
        <div className="aspect-[4/5] overflow-hidden rounded-xl border-[3px] border-vermelho bg-cartao">
          <MidiaExercicio
            key={`${dados.imagem_path}-${dados.video_path}-${dados.video_url}`}
            imagem_path={dados.imagem_path}
            video_path={dados.video_path}
            video_url={!linkInvalido ? dados.video_url : null}
            nome={dados.nome || "Exercício"}
          />
        </div>
      </div>
    </section>
  );
}
