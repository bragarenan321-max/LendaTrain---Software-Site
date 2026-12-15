import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirTecnico } from "@/lib/admin";
import { formatarDataHora } from "@/lib/datas";
import { AbasDev } from "../AbasDev";

export const metadata: Metadata = { title: "Dev · Segurança" };

type Seg = {
  contas: { email: string; papel: string | null; criado_em: string; ultimo_acesso: string | null }[];
  contas_novas_30d: number;
  mudancas_de_acesso: { quando: string; quem: string; acao: string; papel: string | null; conta: string | null }[];
  alunos_bloqueados_agora: { email: string; falhas: number; ate: string }[];
  alunos_com_erros_de_login: { email: string; falhas: number; bloqueado_ate: string | null }[];
  emails_desconhecidos_tentando: number;
  sessoes_excluidas_30d: number;
  erros_7d: number;
};
const PAPEL: Record<string, string> = { tecnico: "Dev", professor: "Professor" };

export default async function DevSeguranca() {
  const supabase = await exigirTecnico();
  const { data } = await supabase.rpc("dev_seguranca");
  const s = data as unknown as Seg | null;
  if (!s) return <p className="cartao-admin text-vermelho-texto">Não foi possível carregar.</p>;
  const sinais = [
    { n: s.alunos_bloqueados_agora.length, texto: "aluno(s) bloqueado(s) agora por errar a senha/código 5 vezes", grave: true },
    { n: s.emails_desconhecidos_tentando, texto: "e-mail(s) que não são de nenhum aluno tentando entrar no /aluno", grave: true },
    { n: s.contas_novas_30d, texto: "conta(s) do painel criada(s) nos últimos 30 dias", grave: false },
    { n: s.sessoes_excluidas_30d, texto: "registro(s) de treino excluído(s) nos últimos 30 dias", grave: false },
    { n: s.erros_7d, texto: "erro(s) do aplicativo nos últimos 7 dias", grave: false },
  ];
  return (
    <>
      <Cabecalho titulo="Dev" subtitulo="Segurança: quem acessa, tentativas suspeitas e mudanças de acesso" />
      <AbasDev atual="/admin/dev/seguranca" />
      <div className="flex max-w-5xl flex-col gap-6">
        <section className="cartao-admin flex flex-col gap-2">
          <h2 className="titulo text-2xl text-vermelho-texto">Sinais</h2>
          <ul className="flex flex-col gap-1.5 text-[15px]">
            {sinais.map((x) => (
              <li key={x.texto} className={x.n > 0 && x.grave ? "text-amber-300" : x.n > 0 ? "" : "text-cinza"}>
                <strong>{x.n}</strong> {x.texto}
              </li>
            ))}
          </ul>
        </section>

        <section className="cartao-admin flex flex-col gap-3">
          <h2 className="titulo text-2xl text-vermelho-texto">Contas do painel e último acesso</h2>
          <ul className="flex flex-col divide-y divide-linha text-sm">
            {s.contas.map((c) => (
              <li key={c.email} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="break-all"><strong>{c.email}</strong> <span className="text-cinza">· {c.papel ? PAPEL[c.papel] ?? c.papel : "sem acesso"}</span></span>
                <span className="text-cinza">último acesso: {c.ultimo_acesso ? formatarDataHora(c.ultimo_acesso) : "nunca"} · criada {formatarDataHora(c.criado_em)}</span>
              </li>
            ))}
          </ul>
          <Link href="/admin/equipe" className="text-sm text-cinza underline underline-offset-4">Liberar ou remover acesso de professores</Link>
        </section>

        <section className="cartao-admin flex flex-col gap-3">
          <h2 className="titulo text-2xl text-vermelho-texto">Mudanças de acesso ao painel</h2>
          {s.mudancas_de_acesso.length === 0 ? (
            <p className="text-sm text-cinza">Nenhuma mudança registrada desde que o histórico foi ligado.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm text-cinza">
              {s.mudancas_de_acesso.map((m, i) => (
                <li key={i}>
                  {formatarDataHora(m.quando)} · <span className="text-white">{m.quem}</span> {m.acao === "criou" ? "liberou" : m.acao === "excluiu" ? "removeu" : "alterou"}{" "}
                  <span className="text-white">{m.conta ?? "conta excluída"}</span>
                  {m.papel ? ` (${PAPEL[m.papel] ?? m.papel})` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="cartao-admin flex flex-col gap-3">
          <h2 className="titulo text-2xl text-vermelho-texto">Tentativas erradas de login de alunos</h2>
          <p className="text-[13px] text-cinza">5 erros seguidos bloqueiam o e-mail por 15 minutos. Um acerto zera a contagem.</p>
          {s.alunos_com_erros_de_login.length === 0 ? (
            <p className="text-sm text-cinza">Nenhuma tentativa errada pendente.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm text-cinza">
              {s.alunos_com_erros_de_login.map((t) => (
                <li key={t.email}>
                  <span className="text-white">{t.email}</span> · {t.falhas} erro{t.falhas === 1 ? "" : "s"}
                  {t.bloqueado_ate && new Date(t.bloqueado_ate) > new Date() ? ` · bloqueado até ${formatarDataHora(t.bloqueado_ate)}` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
