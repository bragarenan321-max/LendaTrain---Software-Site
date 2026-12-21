import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirTecnico } from "@/lib/admin";
import { formatarDataHora } from "@/lib/datas";
import { AbasDev } from "../AbasDev";

export const metadata: Metadata = { title: "Dev · Alunos" };

type AlunoDev = {
  id: string;
  nome: string;
  email: string | null;
  status: "ativo" | "suspenso" | "arquivado";
  token: string;
  senha: boolean;
  ficha: string | null;
  n_treinos: number;
  n_sessoes: number;
  ultima_sessao: string | null;
  em_andamento: boolean;
  criado_em: string;
  criado_por: string | null;
  criado_por_papel: string | null;
  ultima_alteracao: { quando: string; quem: string | null; campos: string[] | null } | null;
};

const PAPEIS: Record<string, string> = { tecnico: "Dev", admin: "Admin", professor: "Professor" };
const CAMPOS: Record<string, string> = {
  nome: "nome", email: "e-mail", status: "situação", observacoes: "observações", identificacao: "identificação", senha_definida_em: "senha",
};

export default async function DevAlunos() {
  const supabase = await exigirTecnico();
  const { data } = await supabase.rpc("dev_alunos");
  const alunos = (data ?? []) as unknown as AlunoDev[];
  return (
    <>
      <Cabecalho
        titulo="Dev"
        subtitulo="Todos os alunos: quem cadastrou, quando, e a situação de cada um"
        acoes={<Link href="/admin/alunos/novo" className="botao-primario">+ Novo aluno</Link>}
      />
      <AbasDev atual="/admin/dev/alunos" />
      <p className="mb-4 max-w-3xl text-[13px] text-cinza">
        <strong className="text-white">Ver como aluno</strong> abre a área do aluno exatamente como ele vê, sem precisar do e-mail ou da senha dele.
        Só olhe: se tocar em “Iniciar treino” lá, um treino entra no histórico do aluno.
        Em <strong className="text-white">Cadastro</strong>, “autor não registrado” aparece só para alunos criados antes de 15/12, quando o registro começou.
      </p>
      <div className="overflow-x-auto rounded-xl border border-linha bg-superficie">
        <table className="w-full min-w-[1080px] text-left text-sm">
          <thead className="border-b border-linha text-[13px] text-cinza">
            <tr>
              <th className="px-4 py-3 font-semibold">Aluno</th>
              <th className="px-4 py-3 font-semibold">Cadastro</th>
              <th className="px-4 py-3 font-semibold">Situação</th>
              <th className="px-4 py-3 font-semibold">Ficha ativa</th>
              <th className="px-4 py-3 font-semibold">Treinos feitos</th>
              <th className="px-4 py-3 font-semibold">Último treino</th>
              <th className="px-4 py-3 font-semibold"><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linha">
            {alunos.map((a) => (
              <tr key={a.id} className={a.status === "ativo" ? "" : "opacity-60"}>
                <td className="px-4 py-3">
                  <p className="font-semibold">{a.nome}</p>
                  <p className="text-[13px] break-all text-cinza">{a.email ?? "sem e-mail"}</p>
                </td>
                <td className="px-4 py-3 text-[13px]">
                  <p>{formatarDataHora(a.criado_em)}</p>
                  <p className="break-all text-cinza">
                    {a.criado_por ? (
                      <>por {a.criado_por}{a.criado_por_papel && PAPEIS[a.criado_por_papel] ? ` (${PAPEIS[a.criado_por_papel]})` : ""}</>
                    ) : (
                      "autor não registrado"
                    )}
                  </p>
                  {a.ultima_alteracao && (
                    <p className="mt-1 text-cinza">
                      Alterado {formatarDataHora(a.ultima_alteracao.quando)} por <span className="break-all">{a.ultima_alteracao.quem ?? "—"}</span>
                      {a.ultima_alteracao.campos?.length ? ` · ${a.ultima_alteracao.campos.map((c) => CAMPOS[c] ?? c).join(", ")}` : ""}
                    </p>
                  )}
                  <Link href={`/admin/dev/historico?registro=${a.id}`} className="mt-1 inline-block font-semibold text-white hover:underline">Ver histórico</Link>
                </td>
                <td className="px-4 py-3 text-[13px]">
                  <p>{a.status === "ativo" ? "Ativo" : a.status === "suspenso" ? "Suspenso" : "Arquivado"}</p>
                  <p className="text-cinza">{a.senha ? "Criou senha" : "Ainda usa o código"}</p>
                  {a.em_andamento && <p className="text-amber-300">Treinando agora</p>}
                </td>
                <td className="px-4 py-3 text-[13px]">
                  {a.ficha ? `${a.ficha} · ${a.n_treinos} treino${a.n_treinos === 1 ? "" : "s"}` : <span className="text-vermelho-texto">Nenhuma</span>}
                </td>
                <td className="px-4 py-3">{a.n_sessoes}</td>
                <td className="px-4 py-3 text-[13px] text-cinza">{a.ultima_sessao ? formatarDataHora(a.ultima_sessao) : "nunca"}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <Link href={`/admin/alunos/${a.id}`} className="botao-secundario h-9 px-3 text-[13px]">Painel</Link>
                    {a.status === "ativo" && (
                      <a href={`/a/${a.token}`} target="_blank" rel="noreferrer" className="botao-secundario h-9 px-3 text-[13px]">Ver como aluno ↗</a>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {alunos.length === 0 && <p className="p-6 text-center text-cinza">Nenhum aluno cadastrado.</p>}
      </div>
    </>
  );
}
