import Link from "next/link";
import { notFound } from "next/navigation";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin, papelAtual } from "@/lib/admin";
import { formatarDataHora } from "@/lib/datas";
import { FormAluno } from "../FormAluno";
import { AcessoAluno, StatusAluno } from "./ControlesAluno";
import { NovaFicha } from "./NovaFicha";
import { TrocasEquipamento } from "./TrocasEquipamento";

/** Instante de N dias atrás (fora do componente: o lint exige render puro). */
function diasAtras(dias: number) {
  return Date.now() - dias * 86400000;
}

export default async function DetalheAluno({ params }: PageProps<"/admin/alunos/[id]">) {
  const { id } = await params;
  const supabase = await exigirAdmin();
  const [{ data: aluno }, { data: fichas }, { data: sessoes }, { data: trocas }] = await Promise.all([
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
    supabase
      .from("trocas_padrao")
      .select("id, treino_id, treino_nome, treino_exercicio_id, de_exercicio_id, de_nome, para_nome, anterior, criado_em, visto_em")
      .eq("aluno_id", id)
      .is("desfeita_em", null)
      .order("criado_em", { ascending: false })
      .limit(30),
  ]);
  if (!aluno) notFound();
  // Volume efetivo (só séries válidas) por sessão e nos últimos 7 / 30 dias
  const { data: volumes } = await supabase
    .from("sessoes_volume")
    .select("sessao_id, validas_feitas, validas_prescritas")
    .in("sessao_id", (sessoes ?? []).map((s) => s.id));
  const volume = new Map((volumes ?? []).map((v) => [v.sessao_id, v]));
  const somaValidas = (dias: number) =>
    (sessoes ?? [])
      .filter((s) => s.status === "finalizada" && s.finalizada_em && new Date(s.finalizada_em).getTime() >= diasAtras(dias))
      .reduce((n, s) => n + (volume.get(s.id)?.validas_feitas ?? 0), 0);
  const papel = await papelAtual();

  return (
    <>
      <Cabecalho
        titulo={aluno.nome}
        trilha={[{ href: "/admin/alunos", rotulo: "Alunos" }]}
        subtitulo={[aluno.identificacao, aluno.email].filter(Boolean).join(" · ") || undefined}
      />
      <TrocasEquipamento
        alunoId={aluno.id}
        trocas={(trocas ?? []).map((t) => ({
          id: t.id,
          treinoId: t.treino_id,
          treino: t.treino_nome,
          de: t.de_nome,
          para: t.para_nome,
          quando: formatarDataHora(t.criado_em),
          vista: !!t.visto_em,
          podeDesfazer: !!t.treino_exercicio_id && !!t.de_exercicio_id,
          tinhaCarga: Object.keys((t.anterior as { cargas?: object } | null)?.cargas ?? {}).length > 0,
        }))}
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
            <div className="grid grid-cols-2 gap-2" aria-label="Volume de séries válidas">
              <p className="rounded-lg bg-preto/50 px-3 py-2"><span className="block text-[12px] text-cinza">Séries válidas · 7 dias</span><strong className="text-xl">{somaValidas(7)}</strong></p>
              <p className="rounded-lg bg-preto/50 px-3 py-2"><span className="block text-[12px] text-cinza">Séries válidas · 30 dias</span><strong className="text-xl">{somaValidas(30)}</strong></p>
            </div>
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
                        {volume.get(s.id) ? <span className="block text-[12px]">{volume.get(s.id)!.validas_feitas} séries válidas</span> : null}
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
