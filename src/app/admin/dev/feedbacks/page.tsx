import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirTecnico } from "@/lib/admin";
import { formatarDataHora } from "@/lib/datas";
import { AbasDev } from "../AbasDev";
import { StatusFeedback } from "./StatusFeedback";

export const metadata: Metadata = { title: "Dev · Feedbacks" };

const FILTROS = [
  { valor: "abertos", rotulo: "Abertos" },
  { valor: "resolvido", rotulo: "Resolvidos" },
  { valor: "todos", rotulo: "Todos" },
] as const;
const TIPO = { problema: "Problema", sugestao: "Sugestão", elogio: "Elogio" } as Record<string, string>;
const COR_TIPO = { problema: "bg-vermelho", sugestao: "bg-amber-500 text-black", elogio: "bg-verde" } as Record<string, string>;
const ORIGEM = { aluno: "Aluno", professor: "Professor", dev: "Dev" } as Record<string, string>;

export default async function DevFeedbacks({ searchParams }: PageProps<"/admin/dev/feedbacks">) {
  const supabase = await exigirTecnico();
  const { filtro: f } = await searchParams;
  const filtro = FILTROS.some((x) => x.valor === f) ? (f as string) : "abertos";
  let consulta = supabase
    .from("feedbacks")
    .select("id, criado_em, origem, tipo, mensagem, autor_nome, autor_email, aluno_id, caminho, aparelho, status")
    .order("criado_em", { ascending: false })
    .limit(200);
  if (filtro === "abertos") consulta = consulta.in("status", ["novo", "visto"]);
  if (filtro === "resolvido") consulta = consulta.eq("status", "resolvido");
  const { data } = await consulta;
  const lista = data ?? [];
  return (
    <>
      <Cabecalho titulo="Dev" subtitulo="Feedbacks enviados por alunos e professores" />
      <AbasDev atual="/admin/dev/feedbacks" />
      <nav aria-label="Filtro" className="mb-4 flex gap-2">
        {FILTROS.map((x) => (
          <Link
            key={x.valor}
            href={`/admin/dev/feedbacks?filtro=${x.valor}`}
            aria-current={filtro === x.valor ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${filtro === x.valor ? "bg-white text-black" : "border border-borda text-cinza"}`}
          >
            {x.rotulo}
          </Link>
        ))}
      </nav>
      {lista.length === 0 ? (
        <p className="cartao-admin max-w-3xl text-cinza">Nenhum feedback aqui.</p>
      ) : (
        <ul className="flex max-w-4xl flex-col gap-3">
          {lista.map((x) => (
            <li key={x.id} className={`cartao-admin flex flex-col gap-2 ${x.status === "novo" ? "border-vermelho" : ""}`}>
              <p className="flex flex-wrap items-center gap-2 text-[13px] text-cinza">
                <span className={`rounded px-2 py-0.5 font-bold ${COR_TIPO[x.tipo] ?? "bg-linha"}`}>{TIPO[x.tipo] ?? x.tipo}</span>
                {x.status === "novo" && <span className="rounded bg-white px-2 py-0.5 font-bold text-black">Novo</span>}
                {x.status === "visto" && <span className="rounded border border-borda px-2 py-0.5">Visto</span>}
                {x.status === "resolvido" && <span className="rounded border border-sucesso px-2 py-0.5 text-sucesso">Resolvido</span>}
                <span>{formatarDataHora(x.criado_em)}</span>
              </p>
              <p className="text-[15px] whitespace-pre-wrap">{x.mensagem}</p>
              <p className="text-[13px] text-cinza">
                {ORIGEM[x.origem] ?? x.origem}:{" "}
                {x.aluno_id ? (
                  <Link href={`/admin/alunos/${x.aluno_id}`} className="text-white hover:underline">{x.autor_nome ?? "aluno"}</Link>
                ) : (
                  <span className="text-white">{x.autor_nome ?? x.autor_email ?? "—"}</span>
                )}
                {x.autor_email && x.autor_nome ? ` · ${x.autor_email}` : ""}
                {x.caminho ? <> · tela <span className="font-mono">{x.caminho}</span></> : null}
              </p>
              {x.aparelho && (
                <details>
                  <summary className="cursor-pointer text-[12px] text-cinza">Aparelho</summary>
                  <p className="mt-1 font-mono text-[12px] break-all text-cinza">{x.aparelho}</p>
                </details>
              )}
              <StatusFeedback id={x.id} status={x.status} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
