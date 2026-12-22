"use client";

import { useMemo, useState, useTransition } from "react";
import { excluirGrupo, salvarGrupo } from "../../actions";

type Exercicio = { id: string; nome: string; grupo_muscular: string | null; arquivado: boolean };
type Grupo = { id: string; nome: string; exercicios: string[] };

export function Grupos({ exercicios, grupos }: { exercicios: Exercicio[]; grupos: Grupo[] }) {
  const [editando, setEditando] = useState<Grupo | "novo" | null>(null);
  const porId = useMemo(() => new Map(exercicios.map((e) => [e.id, e])), [exercicios]);
  return (
    <div className="flex flex-col gap-5">
      {editando ? (
        <FormGrupo key={editando === "novo" ? "novo" : editando.id} inicial={editando === "novo" ? null : editando} exercicios={exercicios} onFechar={() => setEditando(null)} />
      ) : (
        <button type="button" className="botao-primario self-start" onClick={() => setEditando("novo")}>+ Novo grupo</button>
      )}
      {!grupos.length ? (
        <p className="cartao-admin text-cinza">Nenhum grupo ainda. Exemplo: &quot;Padrões de agachamento&quot; com leg press 45, agachamento livre, hack, pêndulo e Smith.</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {grupos.map((g) => (
            <li key={g.id} className="cartao-admin flex flex-col gap-3" aria-label={g.nome}>
              <h2 className="titulo text-2xl">{g.nome}</h2>
              <ul className="flex flex-wrap gap-1.5">
                {g.exercicios.map((id) => (
                  <li key={id} className="rounded-lg bg-preto/50 px-2.5 py-1 text-sm">
                    {porId.get(id)?.nome}{porId.get(id)?.arquivado ? <span className="text-cinza"> (arquivado: não aparece ao aluno)</span> : null}
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex gap-2">
                <button type="button" className="botao-secundario h-9 text-sm" onClick={() => { setEditando(g); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Editar</button>
                <BotaoExcluir grupo={g} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BotaoExcluir({ grupo }: { grupo: Grupo }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  return (
    <>
      <button type="button" disabled={pendente} className="botao-perigo h-9 text-sm"
        onClick={() => {
          if (!confirm(`Excluir o grupo "${grupo.nome}"? Os exercícios continuam na biblioteca.`)) return;
          iniciar(async () => {
            const r = await excluirGrupo(grupo.id);
            if (!r.ok) setErro(r.erro ?? "Erro");
          });
        }}>
        Excluir
      </button>
      {erro && <p role="alert" className="self-center text-sm text-vermelho-texto">{erro}</p>}
    </>
  );
}

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function FormGrupo({ inicial, exercicios, onFechar }: { inicial: Grupo | null; exercicios: Exercicio[]; onFechar: () => void }) {
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [escolhidos, setEscolhidos] = useState<string[]>(inicial?.exercicios ?? []);
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  const lista = exercicios.filter((e) => (!e.arquivado || escolhidos.includes(e.id)) && semAcento(`${e.nome} ${e.grupo_muscular ?? ""}`).includes(semAcento(busca.trim())));

  return (
    <section className="cartao-admin flex flex-col gap-4 border-vermelho" aria-label="Formulário do grupo">
      <h2 className="titulo text-2xl text-vermelho-texto">{inicial ? "Editar grupo" : "Novo grupo"}</h2>
      <label className="rotulo">
        Nome do grupo *
        <input autoFocus maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Padrões de agachamento" className="campo-admin max-w-xl" />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-[13px] text-cinza">Exercícios do grupo · {escolhidos.length} escolhido{escolhidos.length === 1 ? "" : "s"}</legend>
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou grupo muscular" aria-label="Buscar exercício para o grupo" className="campo-admin max-w-xl" />
        <ul className="grid max-h-80 gap-1 overflow-y-auto rounded-lg border border-linha p-2 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((e) => (
            <li key={e.id}>
              <label className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-[15px] ${escolhidos.includes(e.id) ? "bg-vermelho/20" : "hover:bg-white/5"}`}>
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-[#b4020e]" checked={escolhidos.includes(e.id)}
                  onChange={(ev) => setEscolhidos((x) => (ev.target.checked ? [...x, e.id] : x.filter((id) => id !== e.id)))} />
                <span>{e.nome}</span>
              </label>
            </li>
          ))}
          {!lista.length && <li className="p-2 text-sm text-cinza">Nenhum exercício encontrado.</li>}
        </ul>
      </fieldset>
      {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={pendente || !nome.trim() || escolhidos.length < 2} className="botao-primario"
          onClick={() =>
            iniciar(async () => {
              setErro("");
              const r = await salvarGrupo(inicial?.id ?? null, nome, escolhidos);
              if (r.ok) onFechar();
              else setErro(r.erro ?? "Erro ao salvar.");
            })
          }>
          {pendente ? "Salvando…" : "Salvar grupo"}
        </button>
        <button type="button" className="botao-secundario" onClick={onFechar}>Cancelar</button>
      </div>
    </section>
  );
}
