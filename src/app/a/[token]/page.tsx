/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { BotaoFeedback } from "@/components/BotaoFeedback";
import { TelaErroAluno } from "@/components/ErroAluno";
import { Logo } from "@/components/Logo";
import { carregarInicio } from "@/lib/aluno";
import { sairAluno } from "@/app/aluno/actions";
import { DIAS_LONGOS, diaDaSemanaHoje, formatarData, listarDias } from "@/lib/datas";
import { urlMidia } from "@/lib/midia";
import type { TreinoInicio } from "@/lib/tipos";

export default async function InicioAluno({ params, searchParams }: PageProps<"/a/[token]">) {
  const { token } = await params;
  const senhaSalva = (await searchParams).senha === "ok";
  const { dados, erro } = await carregarInicio(token);
  if (!dados) return <TelaErroAluno erro={erro ?? "falha"} />;

  const hoje = diaDaSemanaHoje();
  const emAndamento = dados.treinos.filter((t) => t.sessao_em_andamento);
  const destaque = emAndamento[0] ?? dados.treinos.find((t) => t.dias_semana.includes(hoje)) ?? null;
  const outros = dados.treinos.filter((t) => t.id !== destaque?.id);
  const primeiroNome = dados.aluno.nome.split(" ").slice(0, 2).join(" ");

  return (
    <main className="flex flex-col gap-5 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-10">
      <header className="flex items-center justify-between">
        <Logo largura={132} prioridade className="-ml-2" />
        <p className="text-right text-[13px] text-cinza">
          Olá,
          <br />
          <strong className="text-base text-white">{primeiroNome}</strong>
        </p>
      </header>
      {senhaSalva && (
        <p role="status" className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-center text-sm">
          Senha salva. Da próxima vez, entre com seu e-mail e a nova senha.
        </p>
      )}
      {!dados.senha_definida && (
        <Link
          href={`/a/${token}/senha`}
          prefetch={false}
          className="flex items-center justify-between gap-3 rounded-2xl border-2 border-vermelho bg-vermelho/10 px-4 py-3.5"
        >
          <span>
            <strong className="block">Proteja seu acesso</strong>
            <span className="text-sm text-cinza">Crie uma senha própria no lugar do código de 6 números.</span>
          </span>
          <span className="shrink-0 rounded-full bg-vermelho px-3 py-1.5 text-sm font-semibold">Criar senha</span>
        </Link>
      )}
      <h1 className="titulo text-center text-[44px] leading-[1.02] text-vermelho">Qual o treino de hoje?</h1>

      {!dados.treinos.length && (
        <p className="rounded-2xl border border-linha bg-superficie p-6 text-center text-cinza">
          Seu treinador ainda não liberou treinos para você. Volte mais tarde.
        </p>
      )}

      {destaque && (
        <CartaoTreino token={token} treino={destaque} grande selo={destaque.sessao_em_andamento ? "Em andamento" : `Hoje · ${DIAS_LONGOS[hoje]}`} />
      )}

      {outros.length > 0 && (
        <div className="grid grid-cols-2 gap-3.5">
          {outros.map((t) => (
            <CartaoTreino key={t.id} token={token} treino={t} selo={t.sessao_em_andamento ? "Em andamento" : undefined} />
          ))}
        </div>
      )}

      {dados.treinos.length > 0 && <p className="text-center text-xs text-cinza">Toque em um treino para abrir a ficha.</p>}

      {dados.ultimas_sessoes.length > 0 && (
        <section className="mt-2 flex flex-col gap-2">
          <h2 className="titulo text-xl text-vermelho-texto">Últimos treinos</h2>
          <ul className="flex flex-col divide-y divide-linha rounded-2xl border border-linha bg-superficie">
            {dados.ultimas_sessoes.map((s) => (
              <li key={s.id}>
                <Link href={`/a/${token}/s/${s.id}`} className="flex items-center justify-between px-4 py-3.5" prefetch={false}>
                  <span className="font-semibold">{s.treino_nome}</span>
                  <span className="text-sm text-cinza">{formatarData(s.finalizada_em)} · ver relatório</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-4 flex flex-col items-center gap-3">
        <BotaoFeedback token={token} />
        {dados.senha_definida && (
          <Link href={`/a/${token}/senha`} prefetch={false} className="text-[13px] text-cinza underline underline-offset-4">
            Trocar senha
          </Link>
        )}
        <form action={sairAluno}>
          <button type="submit" className="text-[13px] text-cinza underline underline-offset-4">Sair deste aparelho</button>
        </form>
      </div>
    </main>
  );
}

function CartaoTreino({ token, treino, grande = false, selo }: { token: string; treino: TreinoInicio; grande?: boolean; selo?: string }) {
  const capa = urlMidia(treino.capa_path);
  const dias = listarDias(treino.dias_semana);
  return (
    <Link
      href={`/a/${token}/t/${treino.id}`}
      prefetch={false}
      className={`relative block overflow-hidden bg-cartao active:scale-[0.99] ${grande ? "rounded-[18px] border-[3px]" : "rounded-2xl border-2"} border-vermelho transition-transform`}
    >
      <div className={`${grande ? "h-[220px]" : "h-[120px]"} flex items-center justify-center bg-[#151515]`}>
        {capa ? (
          <img src={capa} alt="" className="h-full w-full object-cover" loading={grande ? "eager" : "lazy"} fetchPriority={grande ? "high" : "auto"} decoding="async" />
        ) : (
          <svg width={grande ? 40 : 30} height={grande ? 40 : 30} viewBox="0 0 24 24" fill="none" stroke="#4a4a4a" strokeWidth="1.5" aria-hidden="true">
            <path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11" />
          </svg>
        )}
      </div>
      {selo && (
        <span className="absolute top-3 left-3 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold tracking-wider text-black uppercase">{selo}</span>
      )}
      <div className={`flex bg-vermelho ${grande ? "items-center justify-between px-4 py-3.5" : "flex-col px-3 py-2.5"}`}>
        <span className={`titulo ${grande ? "text-[28px]" : "text-xl"} leading-tight`}>{treino.nome}</span>
        <span className={`${grande ? "text-[13px] font-semibold" : "text-xs"}`}>
          {grande ? `${treino.n_exercicios} exercício${treino.n_exercicios === 1 ? "" : "s"}` : dias || `${treino.n_exercicios} exercícios`}
        </span>
      </div>
    </Link>
  );
}
