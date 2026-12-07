"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { listarDias } from "@/lib/datas";
import { urlMidia } from "@/lib/midia";
import {
  ativarFicha,
  criarTreino,
  duplicarFicha,
  duplicarTreino,
  excluirFicha,
  excluirTreino,
  moverTreino,
  renomearFicha,
} from "../../actions";

type Ficha = { id: string; nome: string; ativa: boolean; aluno_id: string };

export function ControlesFicha({ ficha, alunos }: { ficha: Ficha; alunos: { id: string; nome: string }[] }) {
  const [nome, setNome] = useState(ficha.nome);
  const [destino, setDestino] = useState(ficha.aluno_id);
  const [msg, setMsg] = useState("");
  const [pendente, iniciar] = useTransition();
  const router = useRouter();

  return (
    <section className="cartao-admin mb-6 grid gap-5 lg:grid-cols-3">
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          iniciar(async () => {
            const r = await renomearFicha(ficha.id, nome);
            setMsg(r.ok ? "Nome salvo." : r.erro ?? "Erro");
          });
        }}
      >
        <label className="rotulo">
          Nome da ficha
          <div className="flex gap-2">
            <input value={nome} onChange={(e) => setNome(e.target.value)} className="campo-admin" />
            <button type="submit" disabled={pendente || nome === ficha.nome} className="botao-secundario">Salvar</button>
          </div>
        </label>
      </form>

      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-cinza">Duplicar ficha (com todos os treinos)</span>
        <div className="flex gap-2">
          <select value={destino} onChange={(e) => setDestino(e.target.value)} aria-label="Duplicar para o aluno" className="campo-admin">
            {alunos.map((a) => (
              <option key={a.id} value={a.id}>
                {a.id === ficha.aluno_id ? `${a.nome} (mesmo aluno)` : a.nome}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={pendente}
            className="botao-secundario"
            onClick={() =>
              iniciar(async () => {
                const r = await duplicarFicha(ficha.id, destino, "");
                if (r.ok && r.id) router.push(`/admin/fichas/${r.id}`);
                else setMsg(r.erro ?? "Erro");
              })
            }
          >
            Duplicar ficha
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        {!ficha.ativa && (
          <button
            type="button"
            disabled={pendente}
            className="botao-primario"
            onClick={() => iniciar(async () => void (await ativarFicha(ficha.id, ficha.aluno_id)))}
          >
            Tornar ficha ativa
          </button>
        )}
        <button
          type="button"
          disabled={pendente}
          className="botao-perigo"
          onClick={() => {
            if (!confirm(`Excluir a ficha "${ficha.nome}" e todos os seus treinos? O histórico de treinos já realizados é preservado.`)) return;
            iniciar(async () => void (await excluirFicha(ficha.id, ficha.aluno_id)));
          }}
        >
          Excluir ficha
        </button>
      </div>
      {msg && <p role="status" className="text-sm text-cinza lg:col-span-3">{msg}</p>}
    </section>
  );
}

type Treino = { id: string; nome: string; capa_path: string | null; dias_semana: number[]; n: number };

export function ListaTreinos({ fichaId, treinos }: { fichaId: string; treinos: Treino[] }) {
  const [pendente, iniciar] = useTransition();
  const [novo, setNovo] = useState("");
  const [erro, setErro] = useState("");

  return (
    <section className="flex flex-col gap-4">
      <h2 className="titulo text-3xl">Treinos</h2>
      {!treinos.length && <p className="cartao-admin text-cinza">Nenhum treino nesta ficha ainda.</p>}
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {treinos.map((t, i) => (
          <li key={t.id} className="overflow-hidden rounded-xl border-2 border-vermelho bg-cartao">
            <Link href={`/admin/treinos/${t.id}`} className="block">
              <div className="flex h-32 items-center justify-center bg-[#111]">
                {t.capa_path ? (
                  <img src={urlMidia(t.capa_path)!} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <span className="text-sm text-cinza-escuro">Sem capa</span>
                )}
              </div>
              <div className="bg-vermelho px-4 py-2.5">
                <span className="titulo block text-2xl">{t.nome}</span>
                <span className="text-[13px]">
                  {t.n} exercício{t.n === 1 ? "" : "s"}
                  {t.dias_semana.length ? ` · ${listarDias(t.dias_semana)}` : ""}
                </span>
              </div>
            </Link>
            <div className="flex flex-wrap gap-1 p-2">
              <button type="button" disabled={pendente || i === 0} aria-label={`Mover ${t.nome} para cima`} className="botao-secundario h-9 px-3"
                onClick={() => iniciar(async () => void (await moverTreino(t.id, -1, fichaId)))}>↑</button>
              <button type="button" disabled={pendente || i === treinos.length - 1} aria-label={`Mover ${t.nome} para baixo`} className="botao-secundario h-9 px-3"
                onClick={() => iniciar(async () => void (await moverTreino(t.id, 1, fichaId)))}>↓</button>
              <Link href={`/admin/treinos/${t.id}`} className="botao-secundario h-9 px-3">Editar</Link>
              <button type="button" disabled={pendente} className="botao-secundario h-9 px-3"
                onClick={() => iniciar(async () => void (await duplicarTreino(t.id, fichaId)))}>Duplicar</button>
              <button type="button" disabled={pendente} className="botao-perigo h-9 px-3"
                onClick={() => {
                  if (!confirm(`Excluir o treino ${t.nome}? Treinos já realizados continuam no histórico.`)) return;
                  iniciar(async () => {
                    const r = await excluirTreino(t.id, fichaId);
                    if (!r.ok) setErro(r.erro ?? "Erro");
                  });
                }}>Excluir</button>
            </div>
          </li>
        ))}
      </ol>
      <form
        className="cartao-admin flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          iniciar(async () => {
            const r = await criarTreino(fichaId, novo);
            if (r && !r.ok) setErro(r.erro ?? "Erro");
          });
        }}
      >
        <label className="rotulo flex-1">
          Novo treino
          <input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Ex.: LOWER 1, UPPER 1, PUSH, PULL" className="campo-admin" />
        </label>
        <button type="submit" disabled={pendente} className="botao-primario">+ Adicionar treino</button>
      </form>
      {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
    </section>
  );
}
