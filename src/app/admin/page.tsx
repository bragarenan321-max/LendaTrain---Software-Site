import Link from "next/link";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin } from "@/lib/admin";
import { diasAtras, formatarDataHora } from "@/lib/datas";

function noventaDiasAtras() {
  return new Date(Date.now() - 90 * 86400000).toISOString();
}

export default async function InicioAdmin() {
  const supabase = await exigirAdmin();
  const [{ data: recentes }, { data: alunos }, { data: ultimas }, { count: emAndamento }] = await Promise.all([
    supabase
      .from("sessoes")
      .select("id, aluno_id, aluno_nome, treino_nome, finalizada_em")
      .eq("status", "finalizada")
      .order("finalizada_em", { ascending: false })
      .limit(10),
    supabase.from("alunos").select("id, nome, criado_em").eq("status", "ativo").order("nome"),
    supabase
      .from("sessoes")
      .select("aluno_id, finalizada_em")
      .eq("status", "finalizada")
      .gte("finalizada_em", noventaDiasAtras())
      .order("finalizada_em", { ascending: false }),
    supabase.from("sessoes").select("id", { count: "exact", head: true }).eq("status", "em_andamento"),
  ]);

  const ultimoTreino = new Map<string, string>();
  for (const s of ultimas ?? []) if (!ultimoTreino.has(s.aluno_id)) ultimoTreino.set(s.aluno_id, s.finalizada_em!);
  const semTreinar = (alunos ?? [])
    .map((a) => ({ ...a, ultimo: ultimoTreino.get(a.id) ?? null }))
    .filter((a) => {
      const d = diasAtras(a.ultimo);
      return d === null ? (diasAtras(a.criado_em) ?? 0) >= 7 : d >= 7;
    });
  const semana = (ultimas ?? []).filter((s) => (diasAtras(s.finalizada_em) ?? 99) < 7).length;

  return (
    <>
      <Cabecalho titulo="Início" acoes={<Link href="/admin/alunos/novo" className="botao-primario">+ Novo aluno</Link>} />
      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Indicador valor={alunos?.length ?? 0} rotulo="alunos ativos" />
        <Indicador valor={semana} rotulo="treinos finalizados nos últimos 7 dias" />
        <Indicador valor={emAndamento ?? 0} rotulo="treinos em andamento agora" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="cartao-admin">
          <h2 className="titulo mb-4 text-2xl text-vermelho-texto">Treinos finalizados recentemente</h2>
          {!recentes?.length ? (
            <p className="text-cinza">Nenhum treino finalizado ainda.</p>
          ) : (
            <ul className="divide-y divide-linha">
              {recentes.map((s) => (
                <li key={s.id}>
                  <Link href={`/admin/sessoes/${s.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-vermelho-texto">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{s.aluno_nome}</span>
                      <span className="text-sm text-cinza">{s.treino_nome}</span>
                    </span>
                    <span className="shrink-0 text-sm text-cinza">{formatarDataHora(s.finalizada_em)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="cartao-admin">
          <h2 className="titulo mb-4 text-2xl text-vermelho-texto">Sem treinar há 7 dias ou mais</h2>
          {!semTreinar.length ? (
            <p className="text-cinza">Todos os alunos ativos treinaram na última semana.</p>
          ) : (
            <ul className="divide-y divide-linha">
              {semTreinar.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/alunos/${a.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-vermelho-texto">
                    <span className="truncate font-semibold">{a.nome}</span>
                    <span className="shrink-0 text-sm text-cinza">
                      {a.ultimo ? `há ${diasAtras(a.ultimo)} dias` : "nunca treinou"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function Indicador({ valor, rotulo }: { valor: number; rotulo: string }) {
  return (
    <div className="cartao-admin">
      <p className="titulo text-4xl">{valor}</p>
      <p className="text-sm text-cinza">{rotulo}</p>
    </div>
  );
}
