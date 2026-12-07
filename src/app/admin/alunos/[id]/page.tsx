import Link from "next/link";
import { notFound } from "next/navigation";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin, papelAtual } from "@/lib/admin";
import { formatarDataHora } from "@/lib/datas";
import { FormAluno } from "../FormAluno";
import { AcessoAluno, StatusAluno } from "./ControlesAluno";
import { NovaFicha } from "./NovaFicha";

export default async function DetalheAluno({ params }: PageProps<"/admin/alunos/[id]">) {
  const { id } = await params;
  const supabase = await exigirAdmin();
  const [{ data: aluno }, { data: fichas }, { data: sessoes }] = await Promise.all([
    supabase.from("alunos").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("fichas")
      .select("id, nome, ativa, criado_em, treinos(id, nome)")
      .eq("aluno_id", id)
      .order("ativa", { ascending: false })
      .order("criado_em", { ascending: false }),
    supabase
      .from("sessoes")
      .select("id, treino_nome, status, iniciada_em, finalizada_em")
      .eq("aluno_id", id)
      .order("iniciada_em", { ascending: false })
      .limit(50),
  ]);
  if (!aluno) notFound();
  const papel = await papelAtual();

  return (
    <>
      <Cabecalho
        titulo={aluno.nome}
        trilha={[{ href: "/admin/alunos", rotulo: "Alunos" }]}
        subtitulo={[aluno.identificacao, aluno.email].filter(Boolean).join(" · ") || undefined}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <section className="cartao-admin flex flex-col gap-4">
            <h2 className="titulo text-2xl text-vermelho-texto">Acesso do aluno</h2>
            <AcessoAluno
              alunoId={aluno.id}
              token={aluno.token}
              email={aluno.email}
              codigo={aluno.codigo}
              ativo={aluno.status === "ativo"}
              senhaDefinidaEm={aluno.senha_definida_em ? formatarDataHora(aluno.senha_definida_em) : null}
              tecnico={papel === "tecnico"}
            />
          </section>

          <section className="cartao-admin flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="titulo text-2xl text-vermelho-texto">Fichas de treino</h2>
              <NovaFicha alunoId={aluno.id} />
            </div>
            {!fichas?.length ? (
              <p className="text-cinza">Nenhuma ficha. Crie a primeira para montar os treinos.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {fichas.map((f) => (
                  <li key={f.id}>
                    <Link
                      href={`/admin/fichas/${f.id}`}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 hover:border-cinza ${
                        f.ativa ? "border-vermelho bg-vermelho/10" : "border-linha"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold">{f.nome}</span>
                        <span className="text-sm text-cinza">
                          {f.treinos.length ? f.treinos.map((t) => t.nome).join(" · ") : "Sem treinos"}
                        </span>
                      </span>
                      {f.ativa && <span className="shrink-0 rounded-full bg-vermelho px-2.5 py-1 text-xs font-bold">ATIVA</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[13px] text-cinza">O aluno vê apenas os treinos da ficha ativa.</p>
          </section>

          <section className="cartao-admin flex flex-col gap-4">
            <h2 className="titulo text-2xl text-vermelho-texto">Histórico de treinos</h2>
            {!sessoes?.length ? (
              <p className="text-cinza">Este aluno ainda não registrou treinos.</p>
            ) : (
              <ul className="divide-y divide-linha">
                {sessoes.map((s) => (
                  <li key={s.id}>
                    <Link href={`/admin/sessoes/${s.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-vermelho-texto">
                      <span className="font-semibold">{s.treino_nome}</span>
                      <span className="text-right text-sm text-cinza">
                        {s.status === "finalizada" ? formatarDataHora(s.finalizada_em) : `Em andamento · ${formatarDataHora(s.iniciada_em)}`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section className="cartao-admin flex flex-col gap-4">
            <h2 className="titulo text-2xl text-vermelho-texto">Dados cadastrais</h2>
            <FormAluno aluno={aluno} />
          </section>
          <section className="cartao-admin flex flex-col gap-4">
            <h2 className="titulo text-2xl text-vermelho-texto">Situação</h2>
            <StatusAluno alunoId={aluno.id} status={aluno.status} />
          </section>
        </div>
      </div>
    </>
  );
}
