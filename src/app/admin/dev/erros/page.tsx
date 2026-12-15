import type { Metadata } from "next";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirTecnico } from "@/lib/admin";
import { formatarDataHora } from "@/lib/datas";
import { AbasDev } from "../AbasDev";
import { BotaoLimpar } from "./BotaoLimpar";

export const metadata: Metadata = { title: "Dev · Erros" };

export default async function DevErros() {
  const supabase = await exigirTecnico();
  const { data } = await supabase
    .from("registro_erros")
    .select("id, criado_em, origem, mensagem, detalhe, caminho")
    .order("criado_em", { ascending: false })
    .limit(200);
  const erros = data ?? [];
  return (
    <>
      <Cabecalho titulo="Dev" subtitulo="Erros que aconteceram no aplicativo (os 200 mais recentes)" acoes={erros.length > 0 ? <BotaoLimpar /> : undefined} />
      <AbasDev atual="/admin/dev/erros" />
      {erros.length === 0 ? (
        <p className="cartao-admin max-w-3xl text-sucesso">Nenhum erro registrado.</p>
      ) : (
        <ul className="flex max-w-5xl flex-col gap-2">
          {erros.map((e) => (
            <li key={e.id} className="cartao-admin flex flex-col gap-1 p-4">
              <p className="flex flex-wrap items-center gap-2 text-[13px] text-cinza">
                <span className="rounded bg-linha px-2 py-0.5 font-semibold text-white">{e.origem}</span>
                {formatarDataHora(e.criado_em)}
                {e.caminho && <span className="font-mono">{e.caminho}</span>}
              </p>
              <p className="font-semibold break-words">{e.mensagem}</p>
              {e.detalhe && (
                <details>
                  <summary className="cursor-pointer text-[13px] text-cinza">Detalhes técnicos</summary>
                  <pre className="mt-1 max-h-60 overflow-auto rounded bg-preto p-3 text-[12px] whitespace-pre-wrap text-cinza">{e.detalhe}</pre>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
