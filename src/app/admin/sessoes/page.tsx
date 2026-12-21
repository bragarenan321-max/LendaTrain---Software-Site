import Link from "next/link";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin } from "@/lib/admin";
import { duracaoMin, formatarDataHora, formatarDuracao } from "@/lib/datas";

const POR_PAGINA = 30;

export default async function Sessoes({ searchParams }: PageProps<"/admin/sessoes">) {
  const sp = await searchParams;
  const aluno = typeof sp.aluno === "string" ? sp.aluno : "";
  const pagina = Math.max(1, Number(sp.pagina) || 1);
  const supabase = await exigirAdmin();
  let consulta = supabase
    .from("sessoes")
    .select("id, aluno_id, aluno_nome, treino_nome, status, iniciada_em, finalizada_em", { count: "exact" })
    .order("iniciada_em", { ascending: false })
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  if (aluno) consulta = consulta.eq("aluno_id", aluno);
  const [{ data: sessoes, count }, { data: alunos }] = await Promise.all([
    consulta,
    supabase.from("alunos").select("id, nome").order("nome"),
  ]);
  const ids = (sessoes ?? []).map((x) => x.id);
  const { data: volumes } = ids.length
    ? await supabase.from("sessoes_volume").select("sessao_id, validas_feitas, validas_prescritas").in("sessao_id", ids)
    : { data: [] };
  const volume = new Map((volumes ?? []).map((v) => [v.sessao_id, v]));
  const paginas = Math.max(1, Math.ceil((count ?? 0) / POR_PAGINA));
  const q = (p: number) => `/admin/sessoes?${new URLSearchParams({ ...(aluno ? { aluno } : {}), pagina: String(p) })}`;

  return (
    <>
      <Cabecalho titulo="Histórico de sessões" subtitulo={`${count ?? 0} sessões registradas`} />
      <form className="mb-5 flex flex-wrap gap-2">
        <select name="aluno" defaultValue={aluno} aria-label="Filtrar por aluno" className="campo-admin max-w-sm">
          <option value="">Todos os alunos</option>
          {(alunos ?? []).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>
        <button type="submit" className="botao-secundario">Filtrar</button>
      </form>
      {!sessoes?.length ? (
        <p className="cartao-admin text-cinza">Nenhuma sessão registrada.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-linha bg-superficie">
          <table className="w-full min-w-[760px] text-left text-[15px]">
            <thead className="border-b border-linha text-[12px] tracking-wide text-cinza uppercase">
              <tr>
                <th className="px-5 py-3 font-semibold">Data</th>
                <th className="px-5 py-3 font-semibold">Aluno</th>
                <th className="px-5 py-3 font-semibold">Treino</th>
                <th className="px-5 py-3 font-semibold">Duração</th>
                <th className="px-5 py-3 font-semibold" title="Somente séries do tipo válida (sem aquecimento e preparo)">Séries válidas</th>
                <th className="px-5 py-3 font-semibold">Situação</th>
              </tr>
            </thead>
            <tbody>
              {sessoes.map((s) => {
                const d = duracaoMin(s.iniciada_em, s.finalizada_em);
                return (
                  <tr key={s.id} className="border-b border-linha last:border-b-0 hover:bg-cartao">
                    <td className="px-5 py-3"><Link href={`/admin/sessoes/${s.id}`} className="font-semibold hover:text-vermelho-texto">{formatarDataHora(s.finalizada_em ?? s.iniciada_em)}</Link></td>
                    <td className="px-5 py-3"><Link href={`/admin/alunos/${s.aluno_id}`} className="hover:text-vermelho-texto">{s.aluno_nome}</Link></td>
                    <td className="px-5 py-3">{s.treino_nome}</td>
                    <td className="px-5 py-3 text-cinza">{formatarDuracao(d)}</td>
                    <td className="px-5 py-3">{volume.get(s.id) ? `${volume.get(s.id)!.validas_feitas} de ${volume.get(s.id)!.validas_prescritas}` : "—"}</td>
                    <td className="px-5 py-3">
                      {s.status === "finalizada" ? <span className="text-sucesso">Finalizada</span> : <span className="text-amber-300">Em andamento</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {paginas > 1 && (
        <nav className="mt-4 flex items-center gap-3 text-sm" aria-label="Páginas">
          {pagina > 1 && <Link href={q(pagina - 1)} className="botao-secundario h-9">← Anteriores</Link>}
          <span className="text-cinza">Página {pagina} de {paginas}</span>
          {pagina < paginas && <Link href={q(pagina + 1)} className="botao-secundario h-9">Próximas →</Link>}
        </nav>
      )}
    </>
  );
}
