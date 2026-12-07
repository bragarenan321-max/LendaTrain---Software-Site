"use client";

import { useMemo, useState, useTransition } from "react";
import { MidiaExercicio } from "@/components/Midia";
import { analisarVideo } from "@/lib/midia";
import { enviarImagem, enviarVideo, LIMITE_VIDEO_MB } from "@/lib/upload";
import { arquivarExercicio, excluirExercicio, salvarExercicio, type DadosExercicio } from "../actions";

type Exercicio = DadosExercicio & { id: string; arquivado: boolean };

const VAZIO: DadosExercicio = { nome: "", descricao: "", imagem_path: null, video_path: null, video_url: "" };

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
  const [dados, setDados] = useState<DadosExercicio>({ ...inicial, descricao: inicial.descricao ?? "", video_url: inicial.video_url ?? "" });
  const [modoVideo, setModoVideo] = useState<"link" | "arquivo">(inicial.video_path ? "arquivo" : "link");
  const [enviando, setEnviando] = useState("");
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  const set = (p: Partial<DadosExercicio>) => setDados((d) => ({ ...d, ...p }));
  const linkInvalido = !!dados.video_url?.trim() && !analisarVideo(dados.video_url);

  async function upload(tipo: "imagem" | "video", arquivo?: File) {
    if (!arquivo) return;
    setErro("");
    setEnviando(tipo === "imagem" ? "Enviando imagem…" : "Enviando vídeo…");
    try {
      if (tipo === "imagem") set({ imagem_path: await enviarImagem("exercicios", arquivo) });
      else set({ video_path: await enviarVideo(arquivo), video_url: "" });
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando("");
    }
  }

  function salvar() {
    setErro("");
    const final: DadosExercicio = {
      ...dados,
      video_path: modoVideo === "arquivo" ? dados.video_path : null,
      video_url: modoVideo === "link" ? dados.video_url : null,
    };
    iniciar(async () => {
      const r = await salvarExercicio(final);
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
        <label className="rotulo">
          Descrição / instruções gerais
          <textarea value={dados.descricao ?? ""} onChange={(e) => set({ descricao: e.target.value })} rows={3} className="campo-admin h-auto py-2" placeholder="Aparece para o aluno junto do exercício" />
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-[13px] text-cinza">Imagem demonstrativa (JPG, PNG, WebP ou GIF; é reduzida automaticamente)</span>
          <div className="flex flex-wrap gap-2">
            <label className="botao-secundario cursor-pointer text-sm">
              {dados.imagem_path ? "Trocar imagem" : "Enviar imagem"}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload("imagem", e.target.files?.[0])} />
            </label>
            {dados.imagem_path && <button type="button" className="botao-perigo text-sm" onClick={() => set({ imagem_path: null })}>Remover imagem</button>}
          </div>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-[13px] text-cinza">Vídeo demonstrativo (opcional)</legend>
          <div className="flex gap-2">
            <button type="button" aria-pressed={modoVideo === "link"} onClick={() => setModoVideo("link")}
              className={`botao h-9 border text-sm ${modoVideo === "link" ? "border-vermelho bg-vermelho" : "border-borda"}`}>Link (YouTube, Vimeo)</button>
            <button type="button" aria-pressed={modoVideo === "arquivo"} onClick={() => setModoVideo("arquivo")}
              className={`botao h-9 border text-sm ${modoVideo === "arquivo" ? "border-vermelho bg-vermelho" : "border-borda"}`}>Enviar arquivo</button>
          </div>
          {modoVideo === "link" ? (
            <>
              <input value={dados.video_url ?? ""} onChange={(e) => set({ video_url: e.target.value })} placeholder="https://youtu.be/…" aria-label="Link do vídeo" className="campo-admin" />
              {linkInvalido && <p className="text-sm text-vermelho-texto">Link inválido.</p>}
              <p className="text-[13px] text-cinza">Recomendado: vídeo &quot;não listado&quot; no YouTube (grátis e sem limite de acesso).</p>
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <label className="botao-secundario cursor-pointer text-sm">
                  {dados.video_path ? "Trocar vídeo" : "Escolher vídeo"}
                  <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" onChange={(e) => upload("video", e.target.files?.[0])} />
                </label>
                {dados.video_path && <button type="button" className="botao-perigo text-sm" onClick={() => set({ video_path: null })}>Remover vídeo</button>}
              </div>
              <p className="text-[13px] text-cinza">Ideal para clipes curtos (até ~10 s, sem som). Máximo {LIMITE_VIDEO_MB} MB.</p>
            </>
          )}
        </fieldset>

        {enviando && <p role="status" className="text-sm text-cinza">{enviando}</p>}
        {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
        <div className="flex gap-2">
          <button type="button" disabled={pendente || !!enviando || !dados.nome.trim() || linkInvalido} onClick={salvar} className="botao-primario">
            {pendente ? "Salvando…" : "Salvar exercício"}
          </button>
          <button type="button" onClick={onFechar} className="botao-secundario">Cancelar</button>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-cinza">Prévia (como o aluno verá)</span>
        <div className="aspect-[4/5] overflow-hidden rounded-xl border-[3px] border-vermelho bg-cartao">
          <MidiaExercicio
            key={`${dados.imagem_path}-${dados.video_path}-${dados.video_url}-${modoVideo}`}
            imagem_path={dados.imagem_path}
            video_path={modoVideo === "arquivo" ? dados.video_path : null}
            video_url={modoVideo === "link" && !linkInvalido ? dados.video_url : null}
            nome={dados.nome || "Exercício"}
          />
        </div>
      </div>
    </section>
  );
}
