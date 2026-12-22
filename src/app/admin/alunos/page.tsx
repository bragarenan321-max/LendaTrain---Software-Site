import Link from "next/link";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin } from "@/lib/admin";

const STATUS: Record<string, { rotulo: string; cor: string }> = {
  ativo: { rotulo: "Ativo", cor: "bg-sucesso/15 text-sucesso" },
  suspenso: { rotulo: "Suspenso", cor: "bg-amber-400/15 text-amber-300" },
  arquivado: { rotulo: "Arquivado", cor: "bg-white/10 text-cinza" },
};

export default async function Alunos({ searchParams }: PageProps<"/admin/alunos">) {
  const { busca, status } = await searchParams;
  const filtroStatus = typeof status === "string" && status in STATUS ? status : status === "todos" ? null : "ativo";
  const termo = typeof busca === "string" ? busca.trim() : "";
  const supabase = await exigirAdmin();
  let consulta = supabase.from("alunos").select("id, nome, email, identificacao, status").order("nome");
  if (filtroStatus) consulta = consulta.eq("status", filtroStatus as "ativo" | "suspenso" | "arquivado");
  if (termo) {
    const t = termo.replace(/[,%()]/g, " ");
    consulta = consulta.or(`nome.ilike.%${t}%,email.ilike.%${t}%,identificacao.ilike.%${t}%`);
  }
  const [{ data: alunos }, { data: trocas }] = await Promise.all([
    consulta,
    supabase.from("trocas_padrao").select("aluno_id").is("visto_em", null).is("desfeita_em", null),
  ]);
  const comTroca = new Set((trocas ?? []).map((t) => t.aluno_id));

  return (
    <>
      <Cabecalho titulo="Alunos" acoes={<Link href="/admin/alunos/novo" className="botao-primario">+ Novo aluno</Link>} />
      <form className="mb-5 flex flex-wrap gap-2" role="search">
        <input
          name="busca"
          defaultValue={termo}
          placeholder="Buscar por nome, e-mail ou identificação"
          aria-label="Buscar aluno"
          className="campo-admin max-w-md flex-1"
        />
        <select name="status" defaultValue={filtroStatus ?? "todos"} aria-label="Filtrar por status" className="campo-admin w-auto">
          <option value="ativo">Ativos</option>
          <option value="suspenso">Suspensos</option>
          <option value="arquivado">Arquivados</option>
          <option value="todos">Todos</option>
        </select>
        <button type="submit" className="botao-secundario">Filtrar</button>
      </form>
      {!alunos?.length ? (
        <p className="cartao-admin text-cinza">Nenhum aluno encontrado.</p>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-linha bg-superficie">
          {alunos.map((a) => (
            <li key={a.id} className="border-b border-linha last:border-b-0">
              <Link href={`/admin/alunos/${a.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-cartao">
                <span className="min-w-0">
                  <span className="block font-semibold">{a.nome}</span>
                  <span className="text-sm text-cinza">{[a.identificacao, a.email].filter(Boolean).join(" · ") || "—"}</span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  {comTroca.has(a.id) && <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-semibold text-amber-300">Exercício trocado</span>}
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[a.status].cor}`}>{STATUS[a.status].rotulo}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
